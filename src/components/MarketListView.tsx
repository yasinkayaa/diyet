import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Search,
  ShoppingBasket,
  X,
} from 'lucide-react';
import { MARKET_KEYS, MARKET_META } from '../data/ingredients';
import { MEAL_PLANS } from '../data/mealPlans';
import type {
  IngredientCategory,
  MarketKey,
  PantryCheck,
  PlanId,
} from '../types';
import {
  computeGroceryAnalysis,
  formatAmount,
  formatTRY,
  type PricingMode,
} from '../utils/groceryEngine';

interface MarketListViewProps {
  activePlan: PlanId;
  selectedDay: number;
  initialScopeDay: number | null;
  pantry: Record<string, PantryCheck>;
  onTogglePantryCheck: (ingredientId: string) => void;
  onUpdateCustomPrices: (
    ingredientId: string,
    prices: { bim: number; a101: number; sok: number; migros: number },
  ) => void;
  onResetCustomPrices: (ingredientId: string) => void;
}

type ScopePreset = 'single' | 'week1' | 'week2' | 'all15' | 'custom';

const CATEGORIES: ('Tümü' | IngredientCategory)[] = [
  'Tümü',
  'Et, Tavuk & Balık',
  'Süt & Yumurta',
  'Sebze & Meyve',
  'Bakliyat & Tahıl',
  'Kuruyemiş, Yağ & Diğer',
];

export function MarketListView({
  activePlan,
  selectedDay,
  initialScopeDay,
  pantry,
  onTogglePantryCheck,
  onUpdateCustomPrices,
  onResetCustomPrices,
}: MarketListViewProps) {
  const [scope, setScope] = useState<ScopePreset>(initialScopeDay ? 'single' : 'week1');
  const [customStart, setCustomStart] = useState<number>(initialScopeDay ?? selectedDay);
  const [customEnd, setCustomEnd] = useState<number>(initialScopeDay ?? Math.min(15, selectedDay + 2));
  const [pricingMode, setPricingMode] = useState<PricingMode>('pack');
  const [categoryFilter, setCategoryFilter] = useState<'Tümü' | IngredientCategory>('Tümü');
  const [marketFilter, setMarketFilter] = useState<'all' | MarketKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Inline shelf-price editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    bim: string;
    a101: string;
    sok: string;
    migros: string;
  }>({ bim: '', a101: '', sok: '', migros: '' });

  const planMeta = MEAL_PLANS[activePlan];

  const [startDay, endDay] = useMemo(() => {
    switch (scope) {
      case 'single':
        return [selectedDay, selectedDay];
      case 'week1':
        return [1, 7];
      case 'week2':
        return [8, 15];
      case 'all15':
        return [1, 15];
      case 'custom':
        return [Math.min(customStart, customEnd), Math.max(customStart, customEnd)];
    }
  }, [scope, selectedDay, customStart, customEnd]);

  const analysis = useMemo(() => {
    return computeGroceryAnalysis(planMeta.days, startDay, endDay, pantry, pricingMode);
  }, [planMeta.days, startDay, endDay, pantry, pricingMode]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr');
    return analysis.items.filter((line) => {
      if (categoryFilter !== 'Tümü' && line.item.category !== categoryFilter) {
        return false;
      }
      if (marketFilter !== 'all' && line.cheapestMarket !== marketFilter) {
        return false;
      }
      if (q && !line.item.name.toLocaleLowerCase('tr').includes(q)) {
        return false;
      }
      return true;
    });
  }, [analysis.items, categoryFilter, marketFilter, searchQuery]);

  const checkedCount = analysis.items.filter((i) => i.checked).length;

  function openPriceEditor(line: (typeof analysis.items)[number]) {
    setEditingId(line.item.id);
    setEditDraft({
      bim: line.effectivePackPrices.bim !== null ? String(line.effectivePackPrices.bim) : '',
      a101: line.effectivePackPrices.a101 !== null ? String(line.effectivePackPrices.a101) : '',
      sok: line.effectivePackPrices.sok !== null ? String(line.effectivePackPrices.sok) : '',
      migros: line.effectivePackPrices.migros !== null ? String(line.effectivePackPrices.migros) : '',
    });
  }

  function savePriceEditor(ingredientId: string) {
    const parseVal = (raw: string) => {
      const cleaned = raw.replace(',', '.').trim();
      if (!cleaned) return -1;
      const num = Number(cleaned);
      return Number.isFinite(num) && num >= 0 ? num : -1;
    };
    onUpdateCustomPrices(ingredientId, {
      bim: parseVal(editDraft.bim),
      a101: parseVal(editDraft.a101),
      sok: parseVal(editDraft.sok),
      migros: parseVal(editDraft.migros),
    });
    setEditingId(null);
  }

  async function copyUncheckedList() {
    const remaining = filteredItems.filter((i) => !i.checked);
    const lines = remaining.map((l) => {
      const qty =
        pricingMode === 'pack'
          ? `${l.packsNeeded} × ${l.item.packLabel} (gereken: ${formatAmount(l.totalAmount, l.item.baseUnit)})`
          : formatAmount(l.totalAmount, l.item.baseUnit);
      return `• ${l.item.name} — ${qty} | En ucuz: ${MARKET_META[l.cheapestMarket].name} (${formatTRY(l.cheapestCost)})`;
    });
    const header = `FitPlan 15 Market Listesi (${startDay}.–${endDay}. Gün · ${planMeta.shortName})\nEn Ucuz Karma Toplam: ${formatTRY(analysis.mixedOptimalCost)}\n\n`;
    try {
      await navigator.clipboard.writeText(header + lines.join('\n'));
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      // fallback ignored
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            Market Alışverişi ve Fiyat Karşılaştırması · {planMeta.shortName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            {startDay === endDay
              ? `${startDay}. Gün Malzeme Listesi`
              : `${startDay}.–${endDay}. Gün Malzeme Listesi`}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            BİM, A101, ŞOK ve Migros güncel 2026 ortalama raf fiyatları karşılaştırılır. Kendi semtinizdeki güncel raf fiyatını satır üzerinden düzenleyebilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={copyUncheckedList}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copiedNotice ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedNotice ? 'Listeye Kopyalandı' : 'Alınmayanları Kopyala'}
          </button>
        </div>
      </div>

      {/* Scope & Pricing Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 border border-slate-200 rounded-lg gap-0.5">
            {(
              [
                ['single', `Seçili Gün (${selectedDay}. Gün)`],
                ['week1', '1. Hafta (1–7)'],
                ['week2', '2. Hafta (8–15)'],
                ['all15', 'Tüm 15 Gün'],
                ['custom', 'Özel Aralık'],
              ] as [ScopePreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scope === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {scope === 'custom' && (
            <div className="inline-flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
              <label className="flex items-center gap-1.5">
                Başlangıç
                <select
                  value={customStart}
                  onChange={(e) => setCustomStart(Number(e.target.value))}
                  className="font-mono-num text-slate-900 font-medium bg-transparent focus:outline-none"
                >
                  {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}. Gün
                    </option>
                  ))}
                </select>
              </label>
              <span aria-hidden="true">–</span>
              <label className="flex items-center gap-1.5">
                Bitiş
                <select
                  value={customEnd}
                  onChange={(e) => setCustomEnd(Number(e.target.value))}
                  className="font-mono-num text-slate-900 font-medium bg-transparent focus:outline-none"
                >
                  {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}. Gün
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setPricingMode('pack')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              pricingMode === 'pack'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Market Paket Tutarı
          </button>
          <button
            type="button"
            onClick={() => setPricingMode('portion')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              pricingMode === 'portion'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kullanılan Gramaj Maliyeti
          </button>
        </div>
      </div>

      {/* Supermarket Basket Comparison Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* Optimal Mixed Basket */}
        <div className="bg-teal-950 text-white border border-teal-900 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-teal-200">
              En Ucuz Karma Sepet
            </span>
            <ShoppingBasket className="w-4 h-4 text-teal-300" />
          </div>
          <div>
            <p className="text-2xl font-semibold font-mono-num text-white">
              {formatTRY(analysis.mixedOptimalCost)}
            </p>
            <p className="text-xs text-teal-200 mt-1">
              Her ürün en ucuz marketten seçilirse{' '}
              <span className="font-mono-num font-semibold text-white">
                {formatTRY(analysis.savingsVsMostExpensive)} (%{analysis.savingsPercent})
              </span>{' '}
              tasarruf
            </p>
          </div>
        </div>

        {/* Individual Chain Totals */}
        {analysis.baskets.map((basket) => {
          const meta = MARKET_META[basket.market];
          const isCheapestSingle =
            basket.market === analysis.cheapestSingleMarket.market;
          const diffFromOptimal = Math.max(
            0,
            Math.round((basket.adjustedCompleteCost - analysis.mixedOptimalCost) * 100) / 100,
          );

          return (
            <div
              key={basket.market}
              className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-3 ${
                isCheapestSingle ? 'border-emerald-300' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-sm font-semibold ${meta.accentClass}`}>
                  {meta.name}
                </span>
                <span className="text-[11px] text-slate-500">
                  {isCheapestSingle ? 'En Ekonomik Tek Market' : meta.badgeText}
                </span>
              </div>

              <div>
                <p className="text-xl font-semibold font-mono-num text-slate-900">
                  {formatTRY(basket.adjustedCompleteCost)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {diffFromOptimal > 0
                    ? `Karmadan +${formatTRY(diffFromOptimal)} fazla`
                    : 'Karma sepetle aynı tutar'}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>
                  {basket.stockedCount}/{analysis.items.length} ürün stokta
                </span>
                {basket.missingItems.length > 0 && (
                  <span
                    className="text-amber-700 truncate max-w-[120px]"
                    title={`Bu zincirde nadiren bulunur: ${basket.missingItems.join(', ')}`}
                  >
                    {basket.missingItems.length} eksik tamamlandı
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Malzeme ara (tavuk, somon, yulaf...)"
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600 w-64"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'Tümü' | IngredientCategory)
              }
              aria-label="Kategori filtresi"
              className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-teal-600"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value as 'all' | MarketKey)}
              aria-label="En ucuz market filtresi"
              className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-teal-600"
            >
              <option value="all">En Ucuz: Tüm Marketler</option>
              {MARKET_KEYS.map((m) => (
                <option key={m} value={m}>
                  Sadece {MARKET_META[m].name} En Ucuz Olanlar
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-500 font-mono-num">
            {checkedCount}/{analysis.items.length} alındı · {filteredItems.length} kalem listeleniyor
          </div>
        </div>

        {/* High-Density Price Comparison Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-4 pr-2 w-10">Al</th>
                <th className="py-3 px-3 min-w-[220px]">Malzeme ve Nerede Bulunur</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  {pricingMode === 'pack' ? 'Alınacak Paket' : 'Gerekli Miktar'}
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">BİM</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">A101</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">ŞOK</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Migros</th>
                <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">En Ucuz</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.map((line) => {
                const isEditing = editingId === line.item.id;

                return (
                  <tr
                    key={line.item.id}
                    className={`transition-colors ${
                      line.checked ? 'bg-slate-50/80 text-slate-400' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <td className="py-3.5 pl-4 pr-2 align-top">
                      <button
                        type="button"
                        onClick={() => onTogglePantryCheck(line.item.id)}
                        aria-label={`${line.item.name} alındı olarak işaretle`}
                        className={`w-5 h-5 rounded border flex items-center justify-center transition-colors mt-0.5 ${
                          line.checked
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'bg-white border-slate-300 hover:border-teal-600'
                        }`}
                      >
                        {line.checked && <Check className="w-3.5 h-3.5" />}
                      </button>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p
                            className={`font-medium ${
                              line.checked ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            {line.item.name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {line.item.category} · Gün:{' '}
                            <span className="font-mono-num">
                              {line.daysUsed.join(', ')}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1 max-w-md leading-snug">
                            {line.item.availabilityNote}
                          </p>
                        </div>

                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => openPriceEditor(line)}
                            title="Birim paket fiyatlarını düzenle"
                            className="p-1.5 text-slate-400 hover:text-teal-700 rounded-md hover:bg-slate-100 transition-colors shrink-0"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isEditing && (
                        <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-700">
                              1 Paket ({line.item.packLabel}) Raf Fiyatı (TL)
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {MARKET_KEYS.map((mk) => (
                              <label key={mk} className="block text-[11px] text-slate-600">
                                {MARKET_META[mk].name}
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  placeholder="Yok"
                                  value={editDraft[mk]}
                                  onChange={(e) =>
                                    setEditDraft((prev) => ({
                                      ...prev,
                                      [mk]: e.target.value,
                                    }))
                                  }
                                  className="mt-1 w-full px-2 py-1 text-xs font-mono-num bg-white border border-slate-300 rounded focus:outline-none focus:border-teal-600"
                                />
                              </label>
                            ))}
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            {line.hasCustomPrice ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onResetCustomPrices(line.item.id);
                                  setEditingId(null);
                                }}
                                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Varsayılana Dön
                              </button>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => savePriceEditor(line.item.id)}
                              className="px-3 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                            >
                              Fiyatı Kaydet
                            </button>
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 align-top whitespace-nowrap">
                      {pricingMode === 'pack' ? (
                        <div>
                          <p className="font-mono-num font-medium text-slate-900">
                            {line.packsNeeded} × {line.item.packLabel}
                          </p>
                          <p className="text-xs text-slate-500 font-mono-num">
                            Tarif: {formatAmount(line.totalAmount, line.item.baseUnit)}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-mono-num font-medium text-slate-900">
                            {formatAmount(line.totalAmount, line.item.baseUnit)}
                          </p>
                          <p className="text-xs text-slate-500 font-mono-num">
                            Paket: {line.item.packLabel}
                          </p>
                        </div>
                      )}
                    </td>

                    {MARKET_KEYS.map((mk) => {
                      const cost = line.costs[mk];
                      const isCheapest = line.cheapestMarket === mk && cost !== null;
                      return (
                        <td
                          key={mk}
                          className={`py-3.5 px-3 align-top text-right font-mono-num whitespace-nowrap ${
                            isCheapest
                              ? 'text-emerald-700 font-semibold bg-emerald-50/40'
                              : 'text-slate-700'
                          }`}
                        >
                          {cost !== null ? formatTRY(cost) : '—'}
                        </td>
                      );
                    })}

                    <td className="py-3.5 pl-3 pr-4 align-top text-right whitespace-nowrap">
                      <p className="font-semibold text-emerald-700 text-xs">
                        {MARKET_META[line.cheapestMarket].name}
                      </p>
                      <p className="font-mono-num text-xs text-slate-600 mt-0.5">
                        {formatTRY(line.cheapestCost)}
                      </p>
                    </td>
                  </tr>
                );
              })}

              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    Arama kriterinize uygun malzeme bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
