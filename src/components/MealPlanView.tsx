import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  FileText,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { MEAL_PLANS, PDF_PUBLIC_URL } from '../data/mealPlans';
import { NUTRITION_USAGE_NOTES } from '../data/workouts';
import type { DailyLog, MealSlot, PantryCheck, PlanId } from '../types';
import { computeGroceryAnalysis, formatTRY } from '../utils/groceryEngine';

const QUICK_EXTRA_FOODS = [
  { name: 'Şekerli Türk Kahvesi', kcal: 45 },
  { name: '1 Dilim Tam Buğday Ekmeği', kcal: 70 },
  { name: '1 Orta Meyve', kcal: 85 },
  { name: 'Sütlü Kahve / Latte', kcal: 110 },
  { name: '1 Avuç Karışık Kuruyemiş', kcal: 160 },
  { name: '1 Dilim Börek / Poğaça', kcal: 240 },
];

interface MealPlanViewProps {
  activePlan: PlanId;
  selectedDay: number;
  todayLog: DailyLog;
  pantry: Record<string, PantryCheck>;
  onSelectPlan: (plan: PlanId) => void;
  onSelectDay: (day: number) => void;
  onToggleMeal: (slot: MealSlot) => void;
  onUpdateWater: (liters: number) => void;
  onAddExtraFood: (name: string, kcal: number) => void;
  onRemoveExtraFood: (itemId: string) => void;
  onClearExtraFoods: () => void;
  onJumpToMarketForDay: (day: number) => void;
}

export function MealPlanView({
  activePlan,
  selectedDay,
  todayLog,
  pantry,
  onSelectPlan,
  onSelectDay,
  onToggleMeal,
  onUpdateWater,
  onAddExtraFood,
  onRemoveExtraFood,
  onClearExtraFoods,
  onJumpToMarketForDay,
}: MealPlanViewProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [extraName, setExtraName] = useState('');
  const [extraKcal, setExtraKcal] = useState('');

  const planMeta = MEAL_PLANS[activePlan];
  const dayPlan = planMeta.days.find((d) => d.day === selectedDay) ?? planMeta.days[0];

  const isViewingTodayLogDay =
    todayLog.planDay === selectedDay && todayLog.planId === activePlan;

  const completedMeals = isViewingTodayLogDay ? todayLog.completedMeals : [];
  const extraItems = todayLog.extraItems ?? [];

  const consumedMealKcal = useMemo(() => {
    return dayPlan.meals
      .filter((m) => completedMeals.includes(m.slot))
      .reduce((sum, m) => sum + m.kcal, 0);
  }, [dayPlan, completedMeals]);

  const totalConsumedKcal = consumedMealKcal + todayLog.extraCalories;

  const dailyPortionCost = useMemo(() => {
    return computeGroceryAnalysis(planMeta.days, selectedDay, selectedDay, pantry, 'portion');
  }, [planMeta.days, selectedDay, pantry]);

  const completionRatio =
    dayPlan.totalKcal > 0
      ? Math.min(100, Math.round((totalConsumedKcal / dayPlan.totalKcal) * 100))
      : 0;
  const isOverTarget = totalConsumedKcal > dayPlan.totalKcal;
  const waterGoal = 2.5;
  const waterPct = Math.min(100, Math.round((todayLog.waterLiters / waterGoal) * 100));

  function handleSubmitExtra(e: React.FormEvent) {
    e.preventDefault();
    const kcal = Math.round(Number(extraKcal));
    const trimmed = extraName.trim() || 'Ek Yiyecek / İçecek';
    if (!Number.isFinite(kcal) || kcal <= 0 || kcal > 3000) return;
    onAddExtraFood(trimmed, kcal);
    setExtraName('');
    setExtraKcal('');
  }

  return (
    <div className="space-y-8">
      {/* Header & Plan Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            15 Günlük Beslenme Rehberi · {planMeta.calorieRange}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            {selectedDay}. Gün Beslenme Planı
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {planMeta.fullTitle} — {planMeta.targetSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => onSelectPlan('male_2000')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activePlan === 'male_2000'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Güncel (2000 kcal)
            </button>
            <button
              type="button"
              onClick={() => onSelectPlan('standard_1400')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activePlan === 'standard_1400'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Standart (1400 kcal)
            </button>
          </div>

          <a
            href={PDF_PUBLIC_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            Orijinal PDF
          </a>
        </div>
      </div>

      {/* 15-Day Horizontal Selector */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            Gün Seçimi (1–15. Gün)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectDay(Math.max(1, selectedDay - 1))}
              disabled={selectedDay === 1}
              aria-label="Önceki gün"
              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDay(Math.min(15, selectedDay + 1))}
              disabled={selectedDay === 15}
              aria-label="Sonraki gün"
              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-15 gap-1.5">
          {planMeta.days.map((d) => {
            const isSelected = d.day === selectedDay;
            return (
              <button
                key={d.day}
                type="button"
                onClick={() => onSelectDay(d.day)}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border text-center transition-colors ${
                  isSelected
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="text-xs font-semibold tabular-nums">{d.day}. Gün</span>
                <span
                  className={`text-[11px] font-mono-num mt-0.5 ${
                    isSelected ? 'text-teal-100' : 'text-slate-400'
                  }`}
                >
                  {d.totalKcal}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip: Daily Macros, Completion, Water & Cheapest Day Cost */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Günlük Kalori</span>
            <span
              className={`text-xs font-mono-num font-medium ${
                isOverTarget ? 'text-amber-700' : 'text-teal-700'
              }`}
            >
              {isOverTarget
                ? `+${totalConsumedKcal - dayPlan.totalKcal} kcal aşım`
                : `%${completionRatio} tamamlandı`}
            </span>
          </div>
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl font-semibold font-mono-num text-slate-900">
              {totalConsumedKcal}
            </span>
            <span className="text-sm font-mono-num text-slate-400">
              / ≈{dayPlan.totalKcal} kcal
            </span>
            {todayLog.extraCalories > 0 && (
              <span className="text-xs font-mono-num text-amber-700">
                (+{todayLog.extraCalories} ek)
              </span>
            )}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                isOverTarget ? 'bg-amber-600' : 'bg-teal-700'
              }`}
              style={{ width: `${completionRatio}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">Makro Hedefleri</span>
          <div className="grid grid-cols-3 gap-2 pt-0.5">
            <div>
              <p className="text-[11px] text-slate-500">Protein</p>
              <p className="text-base font-semibold font-mono-num text-slate-900">
                {dayPlan.protein} g
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Karb.</p>
              <p className="text-base font-semibold font-mono-num text-slate-900">
                {dayPlan.carbs} g
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Yağ</p>
              <p className="text-base font-semibold font-mono-num text-slate-900">
                {dayPlan.fat} g
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 truncate">{planMeta.macroNote}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Günlük Su Takibi</span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold font-mono-num text-slate-900">
                {todayLog.waterLiters.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400">/ {waterGoal} L</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateWater(Math.max(0, todayLog.waterLiters - 0.25))}
                className="px-2 py-1 text-xs font-mono-num border border-slate-200 rounded hover:bg-slate-50 text-slate-700"
              >
                -0.25
              </button>
              <button
                type="button"
                onClick={() => onUpdateWater(Math.min(6, todayLog.waterLiters + 0.25))}
                className="px-2 py-1 text-xs font-mono-num bg-sky-50 border border-sky-200 rounded hover:bg-sky-100 text-sky-800 font-medium"
              >
                +0.25 L
              </button>
            </div>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-600 transition-all duration-200"
              style={{ width: `${waterPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            {selectedDay}. Gün Porsiyon Maliyeti
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono-num text-emerald-700">
              {formatTRY(dailyPortionCost.mixedOptimalCost)}
            </span>
            <span className="text-xs text-slate-400">en ucuz karma</span>
          </div>
          <button
            type="button"
            onClick={() => onJumpToMarketForDay(selectedDay)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 transition-colors"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Bu günün market listesini aç
          </button>
        </div>
      </div>

      {/* 4 Meals Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {dayPlan.meals.map((meal) => {
          const isDone = completedMeals.includes(meal.slot);
          return (
            <article
              key={meal.slot}
              className={`bg-white border rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors ${
                isDone ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{meal.slotLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">≈{meal.kcal} kcal</span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                      {meal.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleMeal(meal.slot)}
                    aria-pressed={isDone}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isDone
                        ? 'bg-emerald-700 border-emerald-700 text-white hover:bg-emerald-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isDone ? 'Tüketildi' : 'Tamamla'}
                  </button>
                </div>

                <div className="space-y-3 pt-1 border-t border-slate-100">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-1">
                      Malzemeler
                    </h3>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {meal.ingredientsText}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-1">
                      Yapılışı
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {meal.instructions}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>{meal.ingredients.length} market kalemi</span>
                <span className="font-mono-num">
                  Günlük kalorinin %{Math.round((meal.kcal / dayPlan.totalKcal) * 100)}’i
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Manual Extra Food / Snack Entry Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Gün İçi Ek Ürün / Yemek Ekle
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menü dışında tükettiğiniz yiyecek ve içecekleri ekleyin; kalorisi bugünkü toplam hesabınıza ve kalori dengesine otomatik katılır.
            </p>
          </div>
          {todayLog.extraCalories > 0 && (
            <div className="flex items-center gap-3 self-start sm:self-center">
              <span className="text-sm font-semibold font-mono-num text-amber-700">
                Toplam +{todayLog.extraCalories} kcal
              </span>
              <button
                type="button"
                onClick={onClearExtraFoods}
                className="text-xs text-slate-500 hover:text-rose-700 transition-colors"
              >
                Tümünü Temizle
              </button>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmitExtra}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-6">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Yiyecek veya İçecek Adı
            </label>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Örn. 1 dilim börek, 1 fincan latte, 2 kare bitter çikolata"
              value={extraName}
              onChange={(e) => setExtraName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kalori (kcal)
            </label>
            <input
              type="number"
              required
              min={1}
              max={3000}
              placeholder="Örn. 180"
              value={extraKcal}
              onChange={(e) => setExtraKcal(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Bugüne Ekle
            </button>
          </div>
        </form>

        {/* Quick-Add Turkish Presets */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500">Hızlı Ekle</span>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_EXTRA_FOODS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => onAddExtraFood(preset.name, preset.kcal)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 hover:bg-teal-50 hover:border-teal-300 rounded-lg transition-colors"
              >
                <Plus className="w-3 h-3 text-teal-700" />
                {preset.name}
                <span className="font-mono-num text-slate-400">+{preset.kcal}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Itemized List of Today's Extras */}
        {extraItems.length > 0 && (
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <span className="text-xs font-semibold text-slate-600">
              Bugün Eklenenler ({extraItems.length} kayıt)
            </span>
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {extraItems.map((item) => (
                <li
                  key={item.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-slate-50/40"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{item.name}</span>
                    <span className="text-xs text-slate-400 ml-2 font-mono-num">
                      {item.timeLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-xs font-semibold text-amber-700">
                      +{item.kcal} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveExtraFood(item.id)}
                      aria-label={`${item.name} kaydını sil`}
                      className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Collapsible Usage & Practical Notes from PDF */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Uygulama ve Hazırlık Notları (PDF Özeti)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Gramaj kuralları, serbest içecekler ve haftalık ön hazırlık ipuçları
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {showNotes ? 'Gizle' : 'Notları Göster'}
          </button>
        </div>

        {showNotes && (
          <ul className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-600">
            {NUTRITION_USAGE_NOTES.map((note, idx) => (
              <li key={idx} className="leading-relaxed">
                <span className="font-mono-num text-xs text-teal-700 mr-2">
                  0{idx + 1}.
                </span>
                {note}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
