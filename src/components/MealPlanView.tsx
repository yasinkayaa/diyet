import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  FileText,
  Play,
  RotateCcw,
  ShoppingCart,
} from 'lucide-react';
import { MEAL_PLANS, PDF_PUBLIC_URL } from '../data/mealPlans';
import { NUTRITION_USAGE_NOTES } from '../data/workouts';
import type { DailyLog, MealSlot, PantryCheck, PlanId } from '../types';
import { computeGroceryAnalysis, formatTRY } from '../utils/groceryEngine';
import {
  formatFullDateTr,
  formatShortDayMonth,
  getDateKeyForPlanDay,
} from './AgendaDrawer';
import { SmartExtraFoodForm } from './SmartExtraFoodForm';

interface MealPlanViewProps {
  activePlan: PlanId;
  selectedDay: number;
  selectedDayDateKey: string;
  todayKey: string;
  programStartDate: string | null;
  effectiveStartDate: string;
  todayPlanDay: number | null;
  dayLog: DailyLog;
  allLogs: Record<string, DailyLog>;
  pantry: Record<string, PantryCheck>;
  onSelectPlan: (plan: PlanId) => void;
  onSelectDay: (day: number) => void;
  onStartProgram: (startDateKey: string) => void;
  onResetProgramStart: () => void;
  onJumpToToday: () => void;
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
  selectedDayDateKey,
  todayKey,
  programStartDate,
  effectiveStartDate,
  todayPlanDay,
  dayLog,
  allLogs,
  pantry,
  onSelectPlan,
  onSelectDay,
  onStartProgram,
  onResetProgramStart,
  onJumpToToday,
  onToggleMeal,
  onUpdateWater,
  onAddExtraFood,
  onRemoveExtraFood,
  onClearExtraFoods,
  onJumpToMarketForDay,
}: MealPlanViewProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(programStartDate ?? todayKey);
  const [editingStartDate, setEditingStartDate] = useState(false);

  const planMeta = MEAL_PLANS[activePlan];
  const dayPlan = planMeta.days.find((d) => d.day === selectedDay) ?? planMeta.days[0];

  const completedMeals = dayLog.planId === activePlan ? dayLog.completedMeals : [];
  const extraItems = dayLog.extraItems ?? [];

  const consumedMealKcal = useMemo(() => {
    return dayPlan.meals
      .filter((m) => completedMeals.includes(m.slot))
      .reduce((sum, m) => sum + m.kcal, 0);
  }, [dayPlan, completedMeals]);

  const totalConsumedKcal = consumedMealKcal + dayLog.extraCalories;

  const dailyPortionCost = useMemo(() => {
    return computeGroceryAnalysis(planMeta.days, selectedDay, selectedDay, pantry, 'portion');
  }, [planMeta.days, selectedDay, pantry]);

  const completionRatio =
    dayPlan.totalKcal > 0
      ? Math.min(100, Math.round((totalConsumedKcal / dayPlan.totalKcal) * 100))
      : 0;
  const isOverTarget = totalConsumedKcal > dayPlan.totalKcal;
  const waterGoal = 2.5;
  const waterPct = Math.min(100, Math.round((dayLog.waterLiters / waterGoal) * 100));

  const isSelectedDayToday = selectedDayDateKey === todayKey;
  const selectedDayFullDate = formatFullDateTr(selectedDayDateKey);
  const programEndDateKey = programStartDate
    ? getDateKeyForPlanDay(15, programStartDate)
    : null;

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
            <span className="ml-2.5 text-base font-normal text-slate-500">
              · {selectedDayFullDate}
              {isSelectedDayToday ? ' (Bugün)' : ''}
            </span>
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

      {/* Program Start / Active Status Control */}
      {!programStartDate ? (
        <section className="bg-teal-50/70 border border-teal-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-teal-950 flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-teal-700 shrink-0" />
              15 Günlük Beslenme Planını Başlat
            </h2>
            <p className="text-xs text-teal-900/80 max-w-2xl leading-relaxed">
              Başlangıç tarihini seçip planı başlattığınızda 1. Günden 15. Güne kadar her gün gerçek takvim tarihine bağlanır; tükettiğiniz yemek, su, ekstra ürün, adım ve antrenmanlar yalnızca o güne kaydedilir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              type="date"
              aria-label="Program başlangıç tarihi"
              value={draftStartDate}
              onChange={(e) => {
                if (e.target.value) setDraftStartDate(e.target.value);
              }}
              className="font-mono-num text-xs px-3 py-2 border border-teal-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-teal-700"
            />
            <button
              type="button"
              onClick={() => onStartProgram(draftStartDate)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Planı Başlat
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800">
              <CalendarCheck2 className="w-4 h-4 text-teal-700" />
              Program Aktif
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              Başlangıç:{' '}
              <strong className="text-slate-900">{formatFullDateTr(programStartDate)}</strong>
              {programEndDateKey && (
                <span className="text-slate-400">
                  {' '}
                  – {formatFullDateTr(programEndDateKey)}
                </span>
              )}
            </span>
            {todayPlanDay && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono-num font-medium text-emerald-700">
                  Bugün: {todayPlanDay}. Gün / 15
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {todayPlanDay && todayPlanDay !== selectedDay && (
              <button
                type="button"
                onClick={onJumpToToday}
                className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Bugüne Dön ({todayPlanDay}. Gün)
              </button>
            )}

            {editingStartDate ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  aria-label="Yeni başlangıç tarihi"
                  value={draftStartDate}
                  onChange={(e) => {
                    if (e.target.value) setDraftStartDate(e.target.value);
                  }}
                  className="font-mono-num text-xs px-2.5 py-1 border border-slate-200 rounded-md bg-white text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    onStartProgram(draftStartDate);
                    setEditingStartDate(false);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                >
                  Uygula
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgramStart();
                    setEditingStartDate(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-md"
                >
                  <RotateCcw className="w-3 h-3" />
                  Sıfırla
                </button>
                <button
                  type="button"
                  onClick={() => setEditingStartDate(false)}
                  className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  İptal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftStartDate(programStartDate);
                  setEditingStartDate(true);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Başlangıç Tarihini Değiştir
              </button>
            )}
          </div>
        </section>
      )}

      {/* 15-Day Horizontal Selector */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            Gün Seçimi (1–15. Gün · Her gün kendi tarihine kaydedilir)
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
            const dateKeyForDay = getDateKeyForPlanDay(d.day, effectiveStartDate);
            const isDayToday = Boolean(programStartDate && dateKeyForDay === todayKey);
            const logForDay = allLogs[dateKeyForDay];
            const hasLoggedActivity = Boolean(
              logForDay &&
                (logForDay.completedMeals.length > 0 ||
                  logForDay.extraCalories > 0 ||
                  logForDay.waterLiters > 0 ||
                  logForDay.steps > 0 ||
                  logForDay.workoutCompleted),
            );

            return (
              <button
                key={d.day}
                type="button"
                onClick={() => onSelectDay(d.day)}
                className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-lg border text-center transition-colors ${
                  isSelected
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : isDayToday
                      ? 'bg-teal-50/70 border-teal-500 text-slate-900 hover:bg-teal-50'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {hasLoggedActivity && (
                  <span
                    className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-emerald-200' : 'bg-emerald-600'
                    }`}
                    title="Bu güne kayıt girildi"
                  />
                )}
                <span className="text-xs font-semibold tabular-nums">{d.day}. Gün</span>
                <span
                  className={`text-[10px] font-mono-num mt-0.5 ${
                    isSelected
                      ? 'text-teal-100'
                      : isDayToday
                        ? 'text-teal-700 font-medium'
                        : 'text-slate-400'
                  }`}
                >
                  {programStartDate ? formatShortDayMonth(dateKeyForDay) : d.totalKcal}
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
            <span className="text-xs font-medium text-slate-500">
              {selectedDay}. Gün Kalori
            </span>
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
            {dayLog.extraCalories > 0 && (
              <span className="text-xs font-mono-num text-amber-700">
                (+{dayLog.extraCalories} ek)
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
            <span className="text-xs font-medium text-slate-500">
              {selectedDay}. Gün Su Takibi
            </span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold font-mono-num text-slate-900">
                {dayLog.waterLiters.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400">/ {waterGoal} L</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateWater(Math.max(0, dayLog.waterLiters - 0.25))}
                className="px-2 py-1 text-xs font-mono-num border border-slate-200 rounded hover:bg-slate-50 text-slate-700"
              >
                -0.25
              </button>
              <button
                type="button"
                onClick={() => onUpdateWater(Math.min(6, dayLog.waterLiters + 0.25))}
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

      {/* Smart Extra Food / Snack Entry Section — Strictly Scoped to Selected Day */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {selectedDay}. Gün ({selectedDayFullDate}) — Ek Ürün / Yemek Ekle
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Eklediğiniz yiyecek ve içecekler yalnızca <strong>{selectedDay}. Gün</strong> kaydına işlenir; diğer günlere yansımaz.
            </p>
          </div>
          {dayLog.extraCalories > 0 && (
            <div className="flex items-center gap-3 self-start sm:self-center">
              <span className="text-sm font-semibold font-mono-num text-amber-700">
                Toplam +{dayLog.extraCalories} kcal
              </span>
              <button
                type="button"
                onClick={onClearExtraFoods}
                className="text-xs text-slate-500 hover:text-rose-700 transition-colors"
              >
                Bu Günü Temizle
              </button>
            </div>
          )}
        </div>

        <SmartExtraFoodForm
          key={selectedDayDateKey}
          extraItems={extraItems}
          onAddExtraFood={onAddExtraFood}
          onRemoveExtraFood={onRemoveExtraFood}
        />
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
