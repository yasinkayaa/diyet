import { INGREDIENT_MAP, MARKET_KEYS } from '../data/ingredients';
import type {
  DayPlan,
  IngredientCatalogItem,
  MarketKey,
  PantryCheck,
} from '../types';

export type PricingMode = 'pack' | 'portion';

export interface GroceryLineItem {
  item: IngredientCatalogItem;
  totalAmount: number;
  packsNeeded: number;
  /** Effective price per single retail pack (incorporating any user override). */
  effectivePackPrices: Record<MarketKey, number | null>;
  /** Calculated cost for the requested scope (either full packs or proportional portion cost). */
  costs: Record<MarketKey, number | null>;
  cheapestMarket: MarketKey;
  cheapestCost: number;
  highestCost: number;
  daysUsed: number[];
  checked: boolean;
  hasCustomPrice: boolean;
}

export interface MarketBasketSummary {
  market: MarketKey;
  totalCost: number;
  stockedCount: number;
  missingItems: string[];
  /** Total cost if missing items are purchased from the cheapest available alternative market. */
  adjustedCompleteCost: number;
}

export interface GroceryAnalysis {
  items: GroceryLineItem[];
  baskets: MarketBasketSummary[];
  mixedOptimalCost: number;
  mostExpensiveCompleteCost: number;
  cheapestSingleMarket: MarketBasketSummary;
  savingsVsMostExpensive: number;
  savingsPercent: number;
}

export function formatAmount(amount: number, unit: IngredientCatalogItem['baseUnit']): string {
  if (unit === 'g') {
    if (amount >= 1000) {
      return `${(amount / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`;
    }
    return `${Math.round(amount)} g`;
  }
  if (unit === 'ml') {
    if (amount >= 1000) {
      return `${(amount / 1000).toFixed(2).replace(/\.?0+$/, '')} L`;
    }
    return `${Math.round(amount)} ml`;
  }
  if (unit === 'dilim') {
    return `${Math.ceil(amount)} dilim`;
  }
  // adet
  const rounded = Math.ceil(amount * 2) / 2;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} adet`;
}

export function formatTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function computeGroceryAnalysis(
  days: DayPlan[],
  startDay: number,
  endDay: number,
  pantry: Record<string, PantryCheck>,
  mode: PricingMode,
): GroceryAnalysis {
  const minDay = Math.min(startDay, endDay);
  const maxDay = Math.max(startDay, endDay);
  const selectedDays = days.filter((d) => d.day >= minDay && d.day <= maxDay);

  const totals = new Map<string, { amount: number; daysUsed: Set<number> }>();

  for (const dayPlan of selectedDays) {
    for (const meal of dayPlan.meals) {
      for (const ref of meal.ingredients) {
        const current = totals.get(ref.ingredientId) ?? {
          amount: 0,
          daysUsed: new Set<number>(),
        };
        current.amount += ref.amount;
        current.daysUsed.add(dayPlan.day);
        totals.set(ref.ingredientId, current);
      }
    }
  }

  const items: GroceryLineItem[] = [];

  for (const [ingredientId, data] of totals.entries()) {
    const catalogItem = INGREDIENT_MAP[ingredientId];
    if (!catalogItem) continue;

    const check = pantry[ingredientId];
    const effectivePackPrices: Record<MarketKey, number | null> = {
      bim:
        check && check.customPriceBim >= 0
          ? check.customPriceBim
          : catalogItem.prices.bim,
      a101:
        check && check.customPriceA101 >= 0
          ? check.customPriceA101
          : catalogItem.prices.a101,
      sok:
        check && check.customPriceSok >= 0
          ? check.customPriceSok
          : catalogItem.prices.sok,
      migros:
        check && check.customPriceMigros >= 0
          ? check.customPriceMigros
          : catalogItem.prices.migros,
    };

    const hasCustomPrice = Boolean(
      check &&
        (check.customPriceBim >= 0 ||
          check.customPriceA101 >= 0 ||
          check.customPriceSok >= 0 ||
          check.customPriceMigros >= 0),
    );

    const packsNeeded = Math.max(1, Math.ceil(data.amount / catalogItem.packBaseAmount));
    const multiplier =
      mode === 'pack' ? packsNeeded : data.amount / catalogItem.packBaseAmount;

    const costs: Record<MarketKey, number | null> = {
      bim:
        effectivePackPrices.bim !== null
          ? Math.round(effectivePackPrices.bim * multiplier * 100) / 100
          : null,
      a101:
        effectivePackPrices.a101 !== null
          ? Math.round(effectivePackPrices.a101 * multiplier * 100) / 100
          : null,
      sok:
        effectivePackPrices.sok !== null
          ? Math.round(effectivePackPrices.sok * multiplier * 100) / 100
          : null,
      migros:
        effectivePackPrices.migros !== null
          ? Math.round(effectivePackPrices.migros * multiplier * 100) / 100
          : null,
    };

    let cheapestMarket: MarketKey = 'migros';
    let cheapestCost = Number.POSITIVE_INFINITY;
    let highestCost = 0;

    for (const m of MARKET_KEYS) {
      const c = costs[m];
      if (c !== null) {
        if (c < cheapestCost) {
          cheapestCost = c;
          cheapestMarket = m;
        }
        if (c > highestCost) {
          highestCost = c;
        }
      }
    }

    if (!Number.isFinite(cheapestCost)) {
      cheapestCost = 0;
    }

    items.push({
      item: catalogItem,
      totalAmount: data.amount,
      packsNeeded,
      effectivePackPrices,
      costs,
      cheapestMarket,
      cheapestCost,
      highestCost,
      daysUsed: Array.from(data.daysUsed).sort((a, b) => a - b),
      checked: Boolean(check?.checked),
      hasCustomPrice,
    });
  }

  // Sort by category then name
  items.sort((a, b) => {
    if (a.item.category !== b.item.category) {
      return a.item.category.localeCompare(b.item.category, 'tr');
    }
    return a.item.name.localeCompare(b.item.name, 'tr');
  });

  const baskets: MarketBasketSummary[] = MARKET_KEYS.map((market) => {
    let totalCost = 0;
    let adjustedCompleteCost = 0;
    let stockedCount = 0;
    const missingItems: string[] = [];

    for (const line of items) {
      const marketCost = line.costs[market];
      if (marketCost !== null) {
        totalCost += marketCost;
        adjustedCompleteCost += marketCost;
        stockedCount += 1;
      } else {
        missingItems.push(line.item.name);
        adjustedCompleteCost += line.cheapestCost;
      }
    }

    return {
      market,
      totalCost: Math.round(totalCost * 100) / 100,
      stockedCount,
      missingItems,
      adjustedCompleteCost: Math.round(adjustedCompleteCost * 100) / 100,
    };
  });

  const mixedOptimalCost =
    Math.round(items.reduce((acc, line) => acc + line.cheapestCost, 0) * 100) / 100;

  const sortedByComplete = [...baskets].sort(
    (a, b) => a.adjustedCompleteCost - b.adjustedCompleteCost,
  );
  const cheapestSingleMarket = sortedByComplete[0];
  const mostExpensiveCompleteCost =
    sortedByComplete[sortedByComplete.length - 1]?.adjustedCompleteCost ?? mixedOptimalCost;

  const savingsVsMostExpensive = Math.max(
    0,
    Math.round((mostExpensiveCompleteCost - mixedOptimalCost) * 100) / 100,
  );
  const savingsPercent =
    mostExpensiveCompleteCost > 0
      ? Math.round((savingsVsMostExpensive / mostExpensiveCompleteCost) * 100)
      : 0;

  return {
    items,
    baskets,
    mixedOptimalCost,
    mostExpensiveCompleteCost,
    cheapestSingleMarket,
    savingsVsMostExpensive,
    savingsPercent,
  };
}
