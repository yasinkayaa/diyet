import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Footprints,
  Utensils,
  X,
} from 'lucide-react';
import { MEAL_PLANS } from '../data/mealPlans';
import { WEEKLY_WALKING_SCHEDULE } from '../data/workouts';
import type { DailyLog, PlanId } from '../types';

const LS_START_DATE_KEY = 'fitplan15_program_start_v1';

const TR_WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatHeaderDateLong(date: Date): string {
  const weekday = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' }).format(date);
  const datePart = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const capWeekday = weekday.charAt(0).toLocaleUpperCase('tr-TR') + weekday.slice(1);
  return `${capWeekday}, ${datePart}`;
}

export function formatHeaderDateShort(date: Date): string {
  const weekday = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' }).format(date);
  const datePart = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(date);
  const capWeekday = weekday.charAt(0).toLocaleUpperCase('tr-TR') + weekday.slice(1);
  return `${datePart} · ${capWeekday}`;
}

export function formatShortDayMonth(dateKey: string): string {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(parseDateKey(dateKey));
}

export function formatFullDateTr(dateKey: string): string {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parseDateKey(dateKey));
}

export function loadProgramStartDate(): string | null {
  try {
    const saved = localStorage.getItem(LS_START_DATE_KEY);
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveProgramStartDate(dateKey: string | null): void {
  try {
    if (!dateKey) {
      localStorage.removeItem(LS_START_DATE_KEY);
    } else {
      localStorage.setItem(LS_START_DATE_KEY, dateKey);
    }
  } catch {
    // ignore storage errors
  }
}

export function getPlanDayForDate(
  dateKey: string,
  startDateKey: string | null,
): number | null {
  if (!startDateKey) return null;
  const target = parseDateKey(dateKey);
  const start = parseDateKey(startDateKey);
  const diffDays = Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0 || diffDays > 14) return null;
  return diffDays + 1;
}

export function getDateKeyForPlanDay(planDay: number, startDateKey: string): string {
  const start = parseDateKey(startDateKey);
  start.setDate(start.getDate() + (planDay - 1));
  return formatDateKey(start);
}

interface AgendaDrawerProps {
  open: boolean;
  onClose: () => void;
  todayKey: string;
  programStartDate: string | null;
  onStartProgram: (dateKey: string) => void;
  activePlan: PlanId;
  selectedPlanDay: number;
  dailyLogs: Record<string, DailyLog>;
  dailyStepGoal: number;
  onOpenPlanDay: (day: number) => void;
  onOpenWorkout: (code: 'A' | 'B' | 'C') => void;
}

export function AgendaDrawer({
  open,
  onClose,
  todayKey,
  programStartDate,
  onStartProgram,
  activePlan,
  selectedPlanDay,
  dailyLogs,
  dailyStepGoal,
  onOpenPlanDay,
  onOpenWorkout,
}: AgendaDrawerProps) {
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [focusedDateKey, setFocusedDateKey] = useState(todayKey);
  const [draftStartDate, setDraftStartDate] = useState(programStartDate ?? todayKey);

  useEffect(() => {
    if (open) {
      setDraftStartDate(programStartDate ?? todayKey);
    }
  }, [open, programStartDate, todayKey]);

  const plan = MEAL_PLANS[activePlan];

  const monthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat('tr-TR', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewYear, viewMonth, 1));
    return label.charAt(0).toLocaleUpperCase('tr-TR') + label.slice(1);
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const leadingBlanks = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: Array<{ dateKey: string; dayNum: number } | null> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      cells.push({ dateKey: formatDateKey(dt), dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!open) return null;

  const focusedDate = parseDateKey(focusedDateKey);
  const focusedLog = dailyLogs[focusedDateKey];
  const focusedPlanDay = getPlanDayForDate(focusedDateKey, programStartDate);
  const focusedDayMenu = focusedPlanDay
    ? plan.days.find((d) => d.day === focusedPlanDay) ?? null
    : null;
  const focusedSchedule =
    WEEKLY_WALKING_SCHEDULE.find((w) => w.dayIndex === focusedDate.getDay()) ??
    WEEKLY_WALKING_SCHEDULE[0];

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function jumpToToday() {
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setFocusedDateKey(todayKey);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="agenda-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-lg">
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
              <CalendarDays className="w-3.5 h-3.5" />
              15 Günlük Program Ajandası
            </div>
            <h2 id="agenda-modal-title" className="text-lg font-semibold text-slate-900">
              {formatHeaderDateLong(todayDate)}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Ajandayı kapat"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Column Agenda Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Monthly Calendar Grid */}
          <div className="lg:col-span-7 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Önceki ay"
                  className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-semibold text-slate-900 min-w-[132px] text-center">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Sonraki ay"
                  className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={jumpToToday}
                className="px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
              >
                Bugüne Dön
              </button>
            </div>

            {/* Weekday Header Row */}
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {TR_WEEKDAYS_SHORT.map((day) => (
                <div key={day} className="text-[11px] font-semibold text-slate-400 py-1">
                  {day}
                </div>
              ))}

              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`blank-${idx}`} className="h-14" />;
                }

                const isToday = cell.dateKey === todayKey;
                const isFocused = cell.dateKey === focusedDateKey;
                const planDay = getPlanDayForDate(cell.dateKey, programStartDate);
                const log = dailyLogs[cell.dateKey];
                const mealsDone = log?.completedMeals.length ?? 0;
                const stepsHit = (log?.steps ?? 0) >= dailyStepGoal;
                const workoutDone = Boolean(log?.workoutCompleted);

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setFocusedDateKey(cell.dateKey)}
                    className={`h-14 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                      isFocused
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : isToday
                          ? 'bg-teal-50/70 border-teal-500 text-slate-900'
                          : planDay
                            ? 'bg-white border-slate-200 hover:border-teal-400 text-slate-800'
                            : 'bg-slate-50/60 border-slate-100 hover:border-slate-300 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-xs font-semibold">{cell.dayNum}</span>
                      {planDay && (
                        <span
                          className={`font-mono-num text-[10px] font-medium ${
                            isFocused ? 'text-teal-100' : 'text-teal-700'
                          }`}
                        >
                          G{planDay}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {mealsDone > 0 && (
                        <span
                          className={`h-1 flex-1 rounded-full ${
                            isFocused ? 'bg-white/90' : 'bg-teal-600'
                          }`}
                          title={`${mealsDone}/4 öğün`}
                        />
                      )}
                      {stepsHit && (
                        <span
                          className={`h-1 flex-1 rounded-full ${
                            isFocused ? 'bg-emerald-200' : 'bg-emerald-600'
                          }`}
                          title="Adım hedefi tamamlandı"
                        />
                      )}
                      {workoutDone && (
                        <span
                          className={`h-1 flex-1 rounded-full ${
                            isFocused ? 'bg-amber-200' : 'bg-amber-600'
                          }`}
                          title="Antrenman tamamlandı"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Program Start Date Control & Legend */}
            <div className="pt-4 border-t border-slate-200 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-700 whitespace-nowrap">
                    Program Başlangıç Tarihi:
                  </span>
                  <input
                    type="date"
                    value={draftStartDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        setDraftStartDate(e.target.value);
                      }
                    }}
                    className="font-mono-num text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onStartProgram(draftStartDate)}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {programStartDate ? 'Başlangıç Tarihini Güncelle' : 'Bu Tarihten Başlat'}
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded-full bg-teal-600" />
                  Öğün
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded-full bg-emerald-600" />
                  Adım
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-1 rounded-full bg-amber-600" />
                  Antrenman
                </span>
              </div>
            </div>
          </div>

          {/* Right: Selected Day Agenda Detail */}
          <div className="lg:col-span-5 p-6 bg-slate-50/60 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-teal-700">
                {focusedDateKey === todayKey ? 'Bugünün Ajandası' : 'Seçili Gün Özeti'}
                {focusedPlanDay
                  ? ` · ${focusedPlanDay}. Gün / 15`
                  : programStartDate
                    ? ' · 15 Günlük Aralık Dışı'
                    : ' · Plan Henüz Başlatılmadı'}
              </p>
              <h3 className="text-base font-semibold text-slate-900">
                {formatHeaderDateLong(focusedDate)}
              </h3>
            </div>

            {/* Daily Activity Plan */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500">Haftalık Hareket Programı</span>
                <span className="font-mono-num font-semibold text-teal-700">
                  {focusedSchedule.stepTarget.toLocaleString('tr-TR')} adım
                </span>
              </div>
              <p className="text-sm font-medium text-slate-900">{focusedSchedule.plan}</p>

              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">Öğün</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {focusedLog?.completedMeals.length ?? 0}/4
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Ekstra</span>
                  <span className="font-mono-num font-semibold text-amber-700">
                    +{focusedLog?.extraCalories ?? 0}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Adım</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {(focusedLog?.steps ?? 0).toLocaleString('tr-TR')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Su</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {(focusedLog?.waterLiters ?? 0).toFixed(2)} L
                  </span>
                </div>
              </div>
            </div>

            {/* Menu Preview for Selected Day */}
            {focusedDayMenu ? (
              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    {focusedDayMenu.day}. Gün Menüsü
                  </span>
                  <span className="font-mono-num text-xs text-teal-700 font-medium">
                    ≈{focusedDayMenu.totalKcal} kcal
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {focusedDayMenu.meals.map((m) => {
                    const done = focusedLog?.completedMeals.includes(m.slot);
                    return (
                      <li key={m.slot} className="flex items-start justify-between gap-2">
                        <span className={done ? 'line-through text-slate-400' : ''}>
                          <strong className="text-slate-700 font-medium">{m.slotLabel}:</strong>{' '}
                          {m.title}
                        </span>
                        {done && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-500 leading-relaxed">
                {programStartDate
                  ? 'Bu tarih mevcut 15 günlük program aralığının dışında. Program başlangıç tarihini soldan değiştirerek 15 günlük planı istediğiniz tarihe hizalayabilirsiniz.'
                  : 'Beslenme planını henüz başlatmadınız. Soldan başlangıç tarihini seçip "Bu Tarihten Başlat" butonuna basarak 15 günlük takvimi oluşturabilirsiniz.'}
              </div>
            )}

            {/* Quick Navigation Actions */}
            <div className="flex flex-col gap-2">
              {focusedPlanDay && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPlanDay(focusedPlanDay);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                >
                  <Utensils className="w-3.5 h-3.5" />
                  {focusedPlanDay === selectedPlanDay
                    ? `${focusedPlanDay}. Gün Menüsüne Git`
                    : `${focusedPlanDay}. Günü Aktif Yap ve Menüyü Aç`}
                </button>
              )}

              {(focusedSchedule.workoutCode === 'A' ||
                focusedSchedule.workoutCode === 'B' ||
                focusedSchedule.workoutCode === 'C') && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenWorkout(focusedSchedule.workoutCode as 'A' | 'B' | 'C');
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <Dumbbell className="w-3.5 h-3.5 text-teal-700" />
                  Antrenman {focusedSchedule.workoutCode} Animasyonlarını Aç
                </button>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                <span className="inline-flex items-center gap-1">
                  <Footprints className="w-3 h-3 text-slate-400" />
                  Günlük Adım Hedefi: {dailyStepGoal.toLocaleString('tr-TR')}
                </span>
                <span>
                  {focusedLog?.workoutCompleted
                    ? `Antrenman ${focusedLog.workoutCode} yapıldı`
                    : 'Antrenman bekleniyor'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
