import { useMemo } from 'react';
import { Calculator, RotateCcw } from 'lucide-react';
import { MEAL_PLANS } from '../data/mealPlans';
import { WORKOUT_SESSIONS } from '../data/workouts';
import type { ActivityLevel, DailyLog, PlanId, UserProfile } from '../types';
import { estimateWalkingMetrics } from '../utils/healthSync';
import { SmartExtraFoodForm } from './SmartExtraFoodForm';
import { formatFullDateTr } from './AgendaDrawer';

interface CalorieCalculatorViewProps {
  profile: UserProfile;
  todayKey: string;
  activeDateKey: string;
  activeDayLog: DailyLog;
  todayPlanDay: number | null;
  onJumpToToday: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onAddExtraFood: (name: string, kcal: number) => void;
  onRemoveExtraFood: (itemId: string) => void;
  onClearExtraFoods: () => void;
  onSelectPlan: (plan: PlanId) => void;
}

const ACTIVITY_FACTORS: Record<ActivityLevel, { label: string; factor: number; desc: string }> = {
  sedentary: { label: 'Masa Başı (Az Hareket)', factor: 1.2, desc: 'Günde <4.000 adım, egzersiz yok' },
  light: { label: 'Hafif Aktif', factor: 1.375, desc: 'Haftada 1-3 hafif yürüyüş / egzersiz' },
  moderate: {
    label: 'Orta Aktif (PDF Programı)',
    factor: 1.55,
    desc: 'Haftada 3 gün direnç + 8.000–10.000 adım',
  },
  active: { label: 'Çok Aktif', factor: 1.725, desc: 'Haftada 5-6 yoğun antrenman + yüksek adım' },
};

export function CalorieCalculatorView({
  profile,
  todayKey,
  activeDateKey,
  activeDayLog,
  todayPlanDay,
  onJumpToToday,
  onUpdateProfile,
  onAddExtraFood,
  onRemoveExtraFood,
  onClearExtraFoods,
  onSelectPlan,
}: CalorieCalculatorViewProps) {
  const extraItems = activeDayLog.extraItems ?? [];
  const isViewingToday = activeDateKey === todayKey;
  const activeDateLabel = formatFullDateTr(activeDateKey);

  // Mifflin-St Jeor Equation
  const calc = useMemo(() => {
    const bmrBase =
      10 * profile.weightKg +
      6.25 * profile.heightCm -
      5 * profile.age +
      (profile.gender === 'male' ? 5 : -161);
    const bmr = Math.round(bmrBase);
    const tdee = Math.round(bmr * ACTIVITY_FACTORS[profile.activityLevel].factor);
    const targetKcal = Math.max(1200, tdee - profile.calorieDeficit);
    const weeklyLossKg = Math.round(((profile.calorieDeficit * 7) / 7700) * 100) / 100;

    // Balanced fat-loss macro split aligned with PDF (~28% P / ~44% C / ~28% F)
    const proteinGrams = Math.round((targetKcal * 0.28) / 4);
    const carbsGrams = Math.round((targetKcal * 0.44) / 4);
    const fatGrams = Math.round((targetKcal * 0.28) / 9);

    const bmi =
      Math.round((profile.weightKg / Math.pow(profile.heightCm / 100, 2)) * 10) / 10;

    const recommendedPlan: PlanId = targetKcal >= 1700 ? 'male_2000' : 'standard_1400';

    return {
      bmr,
      tdee,
      targetKcal,
      weeklyLossKg,
      proteinGrams,
      carbsGrams,
      fatGrams,
      bmi,
      recommendedPlan,
    };
  }, [profile]);

  // Live daily energy balance combining Plan Meals + Extras - Walking - Workout for the selected day
  const dailyBalance = useMemo(() => {
    const planDays = MEAL_PLANS[profile.activePlan].days;
    const activeDay = planDays.find((d) => d.day === profile.selectedDay) ?? planDays[0];
    const completedForPlan =
      activeDayLog.planId === profile.activePlan ? activeDayLog.completedMeals : [];
    const mealKcal = activeDay.meals
      .filter((m) => completedForPlan.includes(m.slot))
      .reduce((sum, m) => sum + m.kcal, 0);

    const walkMetrics = estimateWalkingMetrics(
      activeDayLog.steps,
      profile.weightKg,
      profile.heightCm,
    );
    const workoutSession = WORKOUT_SESSIONS.find((w) => w.code === activeDayLog.workoutCode);
    const workoutKcal = activeDayLog.workoutCompleted
      ? workoutSession?.estimatedKcal ?? 240
      : 0;

    const totalIntake = mealKcal + activeDayLog.extraCalories;
    const totalActivityBurn = walkMetrics.caloriesBurned + workoutKcal;
    const remainingBudget = calc.targetKcal - totalIntake;

    return {
      mealKcal,
      walkKcal: walkMetrics.caloriesBurned,
      workoutKcal,
      totalIntake,
      totalActivityBurn,
      remainingBudget,
    };
  }, [
    activeDayLog,
    profile.activePlan,
    profile.selectedDay,
    profile.weightKg,
    profile.heightCm,
    calc.targetKcal,
  ]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            Mifflin-St Jeor Metabolizma &amp; Günlük Enerji Dengesi
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Kalori ve Makro Hesaplama Aracı
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Vücut ölçülerinize ve yürüyüş seviyenize göre günlük bazal metabolizma (BMR), toplam harcama (TDEE) ve sağlıklı kilo verme açığınızı hesaplayın.
          </p>
        </div>
      </div>

      {/* Main 2-Column Split: Inputs vs Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 6 cols: Profile Inputs */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Kişisel Ölçüler ve Hedef
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateProfile({
                  gender: 'male',
                  age: 34,
                  heightCm: 180,
                  weightKg: 97,
                  activityLevel: 'moderate',
                  calorieDeficit: 650,
                })
              }
              className="text-xs text-slate-500 hover:text-teal-700 transition-colors"
            >
              PDF Profiline Sıfırla (180 cm · 97 kg)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Cinsiyet
              </label>
              <div className="grid grid-cols-2 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ gender: 'male' })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    profile.gender === 'male'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Erkek
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ gender: 'female' })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    profile.gender === 'female'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Kadın
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Yaş
              </label>
              <input
                type="number"
                min={15}
                max={100}
                value={profile.age}
                onChange={(e) => onUpdateProfile({ age: Number(e.target.value) || 18 })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Boy (cm)
              </label>
              <input
                type="number"
                min={120}
                max={230}
                value={profile.heightCm}
                onChange={(e) =>
                  onUpdateProfile({ heightCm: Number(e.target.value) || 170 })
                }
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Kilo (kg)
              </label>
              <input
                type="number"
                min={35}
                max={250}
                step={0.5}
                value={profile.weightKg}
                onChange={(e) =>
                  onUpdateProfile({ weightKg: Number(e.target.value) || 70 })
                }
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Günlük Hareket Düzeyi
            </label>
            <select
              value={profile.activityLevel}
              onChange={(e) =>
                onUpdateProfile({ activityLevel: e.target.value as ActivityLevel })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-600"
            >
              {(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((key) => (
                <option key={key} value={key}>
                  {ACTIVITY_FACTORS[key].label} — {ACTIVITY_FACTORS[key].desc}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Hedef Günlük Kalori Açığı</span>
              <span className="font-mono-num font-semibold text-teal-700">
                -{profile.calorieDeficit} kcal/gün
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={900}
              step={50}
              value={profile.calorieDeficit}
              onChange={(e) =>
                onUpdateProfile({ calorieDeficit: Number(e.target.value) })
              }
              className="w-full accent-teal-700"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>0 (Koruma)</span>
              <span>-300 (Hafif)</span>
              <span>-650 (Önerilen)</span>
              <span>-900 (Yüksek)</span>
            </div>
          </div>
        </section>

        {/* Right 6 cols: Calculated Targets & Plan Match */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Önerilen Günlük Kalori Hedefi
                </p>
                <p className="text-4xl font-semibold font-mono-num text-teal-800 mt-1">
                  {calc.targetKcal.toLocaleString('tr-TR')}{' '}
                  <span className="text-base font-normal text-slate-500">kcal</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Tahmini Haftalık Kayıp</p>
                <p className="text-lg font-semibold font-mono-num text-emerald-700 mt-0.5">
                  ≈{calc.weeklyLossKg} kg / hafta
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
                <p className="text-[11px] text-slate-500">Bazal (BMR)</p>
                <p className="text-base font-semibold font-mono-num text-slate-900 mt-0.5">
                  {calc.bmr} kcal
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
                <p className="text-[11px] text-slate-500">Toplam (TDEE)</p>
                <p className="text-base font-semibold font-mono-num text-slate-900 mt-0.5">
                  {calc.tdee} kcal
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
                <p className="text-[11px] text-slate-500">VKİ (BMI)</p>
                <p className="text-base font-semibold font-mono-num text-slate-900 mt-0.5">
                  {calc.bmi}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                Önerilen Günlük Makro Dağılımı
              </p>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="border border-slate-200 rounded-lg p-3">
                  <span className="text-xs text-slate-500">Protein (%28)</span>
                  <p className="text-lg font-semibold font-mono-num text-slate-900 mt-0.5">
                    {calc.proteinGrams} g
                  </p>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <span className="text-xs text-slate-500">Karbonhidrat (%44)</span>
                  <p className="text-lg font-semibold font-mono-num text-slate-900 mt-0.5">
                    {calc.carbsGrams} g
                  </p>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <span className="text-xs text-slate-500">Yağ (%28)</span>
                  <p className="text-lg font-semibold font-mono-num text-slate-900 mt-0.5">
                    {calc.fatGrams} g
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Hesabınıza en uygun PDF menüsü:{' '}
              <strong className="text-slate-900">
                {MEAL_PLANS[calc.recommendedPlan].shortName}
              </strong>
            </div>
            {profile.activePlan !== calc.recommendedPlan ? (
              <button
                type="button"
                onClick={() => onSelectPlan(calc.recommendedPlan)}
                className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Bu Menüyü Aktif Et
              </button>
            ) : (
              <span className="text-xs font-medium text-emerald-700">
                Şu an aktif menünüz
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Live Daily Net Energy Balance & Extra Food Logger */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {profile.selectedDay}. Gün ({activeDateLabel}
              {isViewingToday ? ' · Bugün' : ''}) Kalori Dengesi ve Ek Ürünler
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tamamladığınız öğünler, yalnızca bu güne ait ekstra atıştırmalıklar ve yürüyüş/antrenman harcamanız tek tabloda
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-center">
            {!isViewingToday && todayPlanDay && (
              <button
                type="button"
                onClick={onJumpToToday}
                className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
              >
                Bugüne Dön ({todayPlanDay}. Gün)
              </button>
            )}
            {activeDayLog.extraCalories > 0 && (
              <button
                type="button"
                onClick={onClearExtraFoods}
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Bu Günü Sıfırla
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="border border-slate-200 rounded-lg p-4">
            <span className="text-xs text-slate-500">Tamamlanan Öğünler</span>
            <p className="text-xl font-semibold font-mono-num text-slate-900 mt-1">
              {dailyBalance.mealKcal} kcal
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <span className="text-xs text-slate-500">Ekstra Yiyecekler</span>
            <p className="text-xl font-semibold font-mono-num text-slate-900 mt-1">
              +{activeDayLog.extraCalories} kcal
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <span className="text-xs text-slate-500">Yürüyüş Yakımı</span>
            <p className="text-xl font-semibold font-mono-num text-emerald-700 mt-1">
              -{dailyBalance.walkKcal} kcal
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <span className="text-xs text-slate-500">Antrenman Yakımı</span>
            <p className="text-xl font-semibold font-mono-num text-emerald-700 mt-1">
              -{dailyBalance.workoutKcal} kcal
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white rounded-lg p-4">
            <span className="text-xs text-slate-300">Kalan Günlük Bütçe</span>
            <p
              className={`text-xl font-semibold font-mono-num mt-1 ${
                dailyBalance.remainingBudget < 0 ? 'text-amber-300' : 'text-white'
              }`}
            >
              {dailyBalance.remainingBudget >= 0
                ? `${dailyBalance.remainingBudget} kcal`
                : `${dailyBalance.remainingBudget} kcal (Aşım)`}
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100">
          <SmartExtraFoodForm
            key={activeDateKey}
            extraItems={extraItems}
            onAddExtraFood={onAddExtraFood}
            onRemoveExtraFood={onRemoveExtraFood}
          />
        </div>
      </section>
    </div>
  );
}
