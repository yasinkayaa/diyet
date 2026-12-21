import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Dumbbell,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Timer,
  X,
} from 'lucide-react';
import {
  COOLDOWN_STEPS,
  PROGRESSION_PLAN,
  SAFETY_AND_PRACTICAL_NOTES,
  WARMUP_STEPS,
  WORKOUT_SESSIONS,
} from '../data/workouts';
import type { DailyLog, ExerciseItem, WorkoutCode } from '../types';
import { ExerciseAnimation } from './ExerciseAnimation';
import { formatFullDateTr, formatShortDayMonth } from './AgendaDrawer';

interface WorkoutPlanViewProps {
  selectedDay: number;
  todayKey: string;
  activeDateKey: string;
  activeDayLog: DailyLog;
  todayPlanDay: number | null;
  initialSessionCode?: 'A' | 'B' | 'C' | null;
  onJumpToToday: () => void;
  onToggleWorkoutComplete: (code: WorkoutCode) => void;
}

function getDefaultSessionForToday(): 'A' | 'B' | 'C' {
  const day = new Date().getDay();
  if (day === 3 || day === 4) return 'B';
  if (day === 5 || day === 6 || day === 0) return 'C';
  return 'A';
}

function playRestCompleteTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // ignore if browser blocks audio
  }
}

export function WorkoutPlanView({
  selectedDay,
  todayKey,
  activeDateKey,
  activeDayLog,
  todayPlanDay,
  initialSessionCode,
  onJumpToToday,
  onToggleWorkoutComplete,
}: WorkoutPlanViewProps) {
  const [selectedCode, setSelectedCode] = useState<'A' | 'B' | 'C'>(
    () => initialSessionCode ?? getDefaultSessionForToday(),
  );
  const [checkedByDate, setCheckedByDate] = useState<Record<string, Record<string, boolean>>>({});
  const checkedExercises = checkedByDate[activeDateKey] ?? {};
  const isViewingToday = activeDateKey === todayKey;
  const activeDateShort = formatShortDayMonth(activeDateKey);
  const activeDateLong = formatFullDateTr(activeDateKey);
  const [allPaused, setAllPaused] = useState(false);
  const [pausedMap, setPausedMap] = useState<Record<string, boolean>>({});
  const [spotlightExercise, setSpotlightExercise] = useState<{
    key: string;
    exercise: ExerciseItem;
    index: number;
  } | null>(null);

  // Rest timer (60s / 90s / 120s)
  const [restPresetSec, setRestPresetSec] = useState<number>(75);
  const [restRemainingSec, setRestRemainingSec] = useState<number>(75);
  const [restRunning, setRestRunning] = useState(false);

  useEffect(() => {
    if (initialSessionCode) {
      setSelectedCode(initialSessionCode);
    }
  }, [initialSessionCode]);

  useEffect(() => {
    if (!restRunning) return;
    const id = window.setInterval(() => {
      setRestRemainingSec((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          playRestCompleteTone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning]);

  const session = useMemo(
    () => WORKOUT_SESSIONS.find((s) => s.code === selectedCode) ?? WORKOUT_SESSIONS[0],
    [selectedCode],
  );

  const completedCount = session.exercises.filter(
    (_, idx) => checkedExercises[`${session.code}_${idx}`],
  ).length;

  const isCompletedForDay =
    activeDayLog.workoutCompleted && activeDayLog.workoutCode === session.code;

  function toggleExercise(key: string) {
    setCheckedByDate((prev) => ({
      ...prev,
      [activeDateKey]: {
        ...(prev[activeDateKey] ?? {}),
        [key]: !prev[activeDateKey]?.[key],
      },
    }));
  }

  function toggleCardPause(key: string) {
    setPausedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function selectRestPreset(sec: number) {
    setRestPresetSec(sec);
    setRestRemainingSec(sec);
    setRestRunning(true);
  }

  function formatMMSS(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  const ringRadius = 17;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringProgress = restPresetSec > 0 ? restRemainingSec / restPresetSec : 0;
  const ringDashOffset = ringCircumference * (1 - ringProgress);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            Haftada 3 Gün · 40–45 Dakika · Canlı Hareket Animasyonları
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Evde Direnç Antrenmanı Planı
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            10.000 adıma ek olarak; yağ kaybederken kas kütlenizi korumak için PDF’te yer alan Pazartesi (A), Çarşamba (B) ve Cuma (C) hareketlerinin 2–3 sn iniş / 1 sn kalkış tempolu animasyonları.
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              Kayıt:{' '}
              <strong className="text-slate-900">
                {selectedDay}. Gün · {activeDateLong}
                {isViewingToday ? ' (Bugün)' : ''}
              </strong>
            </span>
            {!isViewingToday && todayPlanDay && (
              <button
                type="button"
                onClick={onJumpToToday}
                className="font-medium text-teal-700 hover:underline"
              >
                Bugüne Dön
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => onToggleWorkoutComplete(session.code)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              isCompletedForDay
                ? 'bg-emerald-700 border-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-teal-700 border-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            {isCompletedForDay
              ? `Antrenman ${session.code} (${selectedDay}. Gün · ${activeDateShort}) Tamamlandı`
              : `Antrenman ${session.code}'yı ${selectedDay}. Gün İçin Tamamla (+${session.estimatedKcal} kcal)`}
          </button>
        </div>
      </div>

      {/* Session Tabs + Rest Timer Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start overflow-x-auto max-w-full">
          {WORKOUT_SESSIONS.map((w) => (
            <button
              key={w.code}
              type="button"
              onClick={() => setSelectedCode(w.code)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedCode === w.code
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Antrenman {w.code} · {w.dayLabel}
            </button>
          ))}
        </div>

        {/* Interactive Rest Timer Bar */}
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <svg width={40} height={40} viewBox="0 0 40 40" className="shrink-0 -rotate-90">
              <circle
                cx={20}
                cy={20}
                r={ringRadius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={3}
              />
              <circle
                cx={20}
                cy={20}
                r={ringRadius}
                fill="none"
                stroke={restRemainingSec === 0 ? '#059669' : '#0F766E'}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
              />
            </svg>
            <div>
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <Timer className="w-3 h-3" />
                Set Dinlenme Sayacı
              </div>
              <div className="font-mono-num text-sm font-semibold text-slate-900">
                {restRemainingSec === 0 ? 'Hazır · Başla!' : formatMMSS(restRemainingSec)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[60, 75, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => selectRestPreset(sec)}
                className={`px-2 py-1 text-xs font-mono-num rounded-md border transition-colors ${
                  restPresetSec === sec && restRunning
                    ? 'bg-teal-50 border-teal-600 text-teal-800 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (restRemainingSec === 0) setRestRemainingSec(restPresetSec);
                setRestRunning((r) => !r);
              }}
              aria-label={restRunning ? 'Sayacı duraklat' : 'Sayacı başlat'}
              className="p-1.5 rounded-md bg-teal-700 text-white hover:bg-teal-800 transition-colors"
            >
              {restRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setRestRunning(false);
                setRestRemainingSec(restPresetSec);
              }}
              aria-label="Sayacı sıfırla"
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Animated Exercise Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{session.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {session.focus} · Süre: {session.durationMin} dk · Tamamlanan: {completedCount}/
              {session.exercises.length} hareket
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-num text-teal-700 font-medium">
              <Dumbbell className="w-3.5 h-3.5" />
              ≈{session.estimatedKcal} kcal
            </span>
            <button
              type="button"
              onClick={() => setAllPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {allPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {allPaused ? 'Tümünü Oynat' : 'Tümünü Duraklat'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {session.exercises.map((ex, idx) => {
            const key = `${session.code}_${idx}`;
            const done = Boolean(checkedExercises[key]);
            const isPaused = allPaused || Boolean(pausedMap[key]);

            return (
              <article
                key={key}
                className={`bg-white border rounded-xl p-4 flex flex-col gap-3 transition-colors ${
                  done ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200'
                }`}
              >
                {/* Live Biomechanical SVG Animation */}
                <div className="relative">
                  <ExerciseAnimation
                    id={ex.id}
                    isometric={ex.isometric}
                    paused={isPaused}
                  />
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleCardPause(key)}
                      aria-label={isPaused ? 'Animasyonu oynat' : 'Animasyonu duraklat'}
                      className="p-1.5 bg-white/90 hover:bg-white border border-slate-200 rounded-md text-slate-700 transition-colors"
                    >
                      {isPaused ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <Pause className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSpotlightExercise({ key, exercise: ex, index: idx })
                      }
                      aria-label={`${ex.name} büyüt`}
                      className="p-1.5 bg-white/90 hover:bg-white border border-slate-200 rounded-md text-slate-700 transition-colors"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Exercise Metadata & Controls */}
                <div className="flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold leading-snug ${
                          done ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        <span className="font-mono-num text-xs text-teal-700 mr-1.5">
                          0{idx + 1}.
                        </span>
                        {ex.name}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono-num font-semibold text-teal-700">
                        {ex.setsReps}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.targetMuscles}</span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{ex.notes}</p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExercise(key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        done
                          ? 'bg-emerald-700 border-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-teal-600 hover:text-teal-800'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {done ? 'Tamamlandı' : 'Setleri İşaretle'}
                    </button>

                    <button
                      type="button"
                      onClick={() => selectRestPreset(75)}
                      className="text-xs font-medium text-teal-700 hover:text-teal-900 transition-colors whitespace-nowrap"
                    >
                      75 sn Dinlen
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <p className="text-xs text-slate-500">
          Ekipman: Ayarlanabilir dambıl veya 2×5 L su bidonu · dolu sırt çantası · sağlam sandalye · mat.
        </p>
      </section>

      {/* Warmup & Cooldown 2-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Isınma (Her Antrenmanda, 5–7 dk)
          </h3>
          <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-600">
            {WARMUP_STEPS.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Soğuma ve Esnetme (3–5 dk)
          </h3>
          <ul className="space-y-2 text-sm text-slate-600">
            {COOLDOWN_STEPS.map((step, i) => (
              <li key={i} className="leading-relaxed">
                • {step}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            <strong>Tempo:</strong> Hareketin inişi 2–3 sn, kalkış 1 sn. Efor sırasında nefes verin. Yoğunluk: RPE 7–8/10.
          </p>
        </div>
      </div>

      {/* 12-Week Progression Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            12 Haftalık İlerleme Planı
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Temel kural: Her hafta ya 1 tekrar, ya 1–2 kg yük, ya da 1 set ekleyin (üçünü birden değil).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">Hafta</th>
                <th className="py-3 px-3 whitespace-nowrap">Set</th>
                <th className="py-3 pl-3 pr-5">Hedef</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PROGRESSION_PLAN.map((row) => (
                <tr key={row.weeks}>
                  <td className="py-3 pl-5 pr-3 font-mono-num font-medium text-slate-900 whitespace-nowrap">
                    {row.weeks}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-teal-700 whitespace-nowrap">
                    {row.sets}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-slate-600">{row.goal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Safety Notes */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Önemli Güvenlik ve Uygulama Notları
          </h3>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-600">
          {SAFETY_AND_PRACTICAL_NOTES.map((note, idx) => (
            <li key={idx} className="leading-relaxed">
              <span className="font-mono-num text-xs text-amber-700 mr-2">
                0{idx + 1}.
              </span>
              {note}
            </li>
          ))}
        </ul>
      </section>

      {/* Focused Spotlight Animation Modal */}
      {spotlightExercise && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spotlight-exercise-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-teal-700">
                  Antrenman {session.code} · Hareket 0{spotlightExercise.index + 1} ·{' '}
                  {spotlightExercise.exercise.setsReps}
                </p>
                <h2
                  id="spotlight-exercise-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  {spotlightExercise.exercise.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSpotlightExercise(null)}
                aria-label="Kapat"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ExerciseAnimation
              id={spotlightExercise.exercise.id}
              isometric={spotlightExercise.exercise.isometric}
              paused={allPaused || Boolean(pausedMap[spotlightExercise.key])}
              large
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <span className="font-medium text-slate-500">Çalışan Kaslar</span>
                <p className="text-slate-900 font-medium">
                  {spotlightExercise.exercise.targetMuscles}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <span className="font-medium text-slate-500">Form ve Nefes Notu</span>
                <p className="text-slate-900">{spotlightExercise.exercise.notes}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => toggleCardPause(spotlightExercise.key)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                {allPaused || pausedMap[spotlightExercise.key] ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Oynat
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Duraklat
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectRestPreset(75)}
                  className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                >
                  75 sn Dinlenme Başlat
                </button>
                <button
                  type="button"
                  onClick={() => toggleExercise(spotlightExercise.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors ${
                    checkedExercises[spotlightExercise.key]
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'bg-teal-700 text-white hover:bg-teal-800'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {checkedExercises[spotlightExercise.key]
                    ? 'Tamamlandı'
                    : 'Hareketi Tamamla'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
