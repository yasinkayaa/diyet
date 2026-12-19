import { useState } from 'react';
import { Check, Dumbbell, ShieldAlert } from 'lucide-react';
import {
  COOLDOWN_STEPS,
  PROGRESSION_PLAN,
  SAFETY_AND_PRACTICAL_NOTES,
  WARMUP_STEPS,
  WORKOUT_SESSIONS,
} from '../data/workouts';
import type { DailyLog, WorkoutCode } from '../types';

interface WorkoutPlanViewProps {
  todayLog: DailyLog;
  onToggleWorkoutComplete: (code: WorkoutCode) => void;
}

export function WorkoutPlanView({
  todayLog,
  onToggleWorkoutComplete,
}: WorkoutPlanViewProps) {
  const [selectedCode, setSelectedCode] = useState<'A' | 'B' | 'C'>('A');
  const [checkedExercises, setCheckedExercises] = useState<Record<string, boolean>>({});

  const session =
    WORKOUT_SESSIONS.find((s) => s.code === selectedCode) ?? WORKOUT_SESSIONS[0];

  const isCompletedToday =
    todayLog.workoutCompleted && todayLog.workoutCode === session.code;

  function toggleExercise(key: string) {
    setCheckedExercises((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            Haftada 3 Gün · 40–45 Dakika · 12 Haftalık İlerleme
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Evde Direnç Antrenmanı Planı
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            10.000 adıma ek olarak; yağ kaybederken kas kütlenizi korumak ve güçlenmek için PDF’te yer alan Pazartesi (A), Çarşamba (B) ve Cuma (C) programı.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleWorkoutComplete(session.code)}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            isCompletedToday
              ? 'bg-emerald-700 border-emerald-700 text-white hover:bg-emerald-800'
              : 'bg-teal-700 border-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          {isCompletedToday
            ? `Antrenman ${session.code} Bugün Tamamlandı`
            : `Antrenman ${session.code}'yı Bugün Tamamla (+${session.estimatedKcal} kcal)`}
        </button>
      </div>

      {/* Session Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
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

        <div className="text-xs text-slate-500">
          Ekipman: Ayarlanabilir dambıl veya 2×5 L su bidonu · dolu sırt çantası · sandalye · mat
        </div>
      </div>

      {/* Exercise Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{session.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {session.focus} · Süre: {session.durationMin} dk · Set arası 60–90 sn · Hareket arası 2 dk
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono-num text-teal-700 font-medium">
            <Dumbbell className="w-3.5 h-3.5" />
            ≈{session.estimatedKcal} kcal
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-10">Yap</th>
                <th className="py-3 px-3">Hareket</th>
                <th className="py-3 px-3 whitespace-nowrap">Set × Tekrar</th>
                <th className="py-3 pl-3 pr-5">Form ve Uygulama Notu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {session.exercises.map((ex, idx) => {
                const key = `${session.code}_${idx}`;
                const done = Boolean(checkedExercises[key]);
                return (
                  <tr
                    key={key}
                    className={done ? 'bg-slate-50/80 text-slate-400' : 'hover:bg-slate-50/50'}
                  >
                    <td className="py-3.5 pl-5 pr-2">
                      <button
                        type="button"
                        onClick={() => toggleExercise(key)}
                        aria-label={`${ex.name} tamamlandı`}
                        className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                          done
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'bg-white border-slate-300 hover:border-teal-600'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                    <td className={`py-3.5 px-3 font-medium ${done ? 'line-through' : 'text-slate-900'}`}>
                      {ex.name}
                    </td>
                    <td className="py-3.5 px-3 font-mono-num whitespace-nowrap text-slate-700">
                      {ex.setsReps}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-slate-600">{ex.notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
    </div>
  );
}
