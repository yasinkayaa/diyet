import { supabase } from '../lib/supabase';
import type { DailyLog, MealSlot, PantryCheck, UserProfile } from '../types';

const LS_PROFILE_KEY = 'fitplan15_profile_v1';
const LS_LOGS_KEY = 'fitplan15_daily_logs_v1';
const LS_PANTRY_KEY = 'fitplan15_pantry_v1';

export const DEFAULT_PROFILE: UserProfile = {
  uid: 'local',
  activePlan: 'male_2000',
  selectedDay: 1,
  dailyStepGoal: 10000,
  age: 34,
  gender: 'male',
  heightCm: 180,
  weightKg: 97,
  activityLevel: 'moderate',
  calorieDeficit: 650,
};

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyDailyLog(
  dateKey: string,
  planDay: number,
  planId: UserProfile['activePlan'],
): DailyLog {
  return {
    dateKey,
    planDay,
    planId,
    completedMeals: [],
    waterLiters: 0,
    steps: 0,
    stepSource: 'manual',
    extraCalories: 0,
    workoutCompleted: false,
    workoutCode: '',
  };
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function toProfileRow(profile: UserProfile, userId: string) {
  return {
    user_id: userId,
    active_plan: profile.activePlan === 'standard_1400' ? 'standard_1400' : 'male_2000',
    selected_day: Math.round(clamp(profile.selectedDay, 1, 15)),
    daily_step_goal: Math.round(clamp(profile.dailyStepGoal, 1000, 50000)),
    age: Math.round(clamp(profile.age, 15, 100)),
    gender: profile.gender === 'female' ? 'female' : 'male',
    height_cm: Math.round(clamp(profile.heightCm, 120, 230)),
    weight_kg: Math.round(clamp(profile.weightKg, 35, 250) * 10) / 10,
    activity_level: (['sedentary', 'light', 'moderate', 'active'].includes(
      profile.activityLevel,
    )
      ? profile.activityLevel
      : 'moderate') as UserProfile['activityLevel'],
    calorie_deficit: Math.round(clamp(profile.calorieDeficit, 0, 1000)),
  };
}

function toDailyLogRow(log: DailyLog, userId: string) {
  const allowedMeals: MealSlot[] = ['sabah', 'ogle', 'ikindi', 'aksam'];
  const uniqueMeals = Array.from(new Set(log.completedMeals))
    .filter((m) => allowedMeals.includes(m))
    .slice(0, 4);

  return {
    user_id: userId,
    date_key: log.dateKey,
    plan_day: Math.round(clamp(log.planDay, 1, 15)),
    plan_id: log.planId === 'standard_1400' ? 'standard_1400' : 'male_2000',
    completed_meals: uniqueMeals,
    water_liters: Math.round(clamp(log.waterLiters, 0, 10) * 100) / 100,
    steps: Math.round(clamp(log.steps, 0, 100000)),
    step_source: (['manual', 'sensor', 'ios_health', 'android_health', 'file_import'].includes(
      log.stepSource,
    )
      ? log.stepSource
      : 'manual') as DailyLog['stepSource'],
    extra_calories: Math.round(clamp(log.extraCalories, 0, 5000)),
    workout_completed: Boolean(log.workoutCompleted),
    workout_code: (['', 'A', 'B', 'C', 'cardio', 'rest'].includes(log.workoutCode)
      ? log.workoutCode
      : '') as DailyLog['workoutCode'],
  };
}

function toPantryRow(item: PantryCheck, userId: string) {
  return {
    user_id: userId,
    ingredient_id: item.ingredientId.slice(0, 64),
    checked: Boolean(item.checked),
    custom_price_bim: Math.round(clamp(item.customPriceBim, -1, 10000) * 100) / 100,
    custom_price_a101: Math.round(clamp(item.customPriceA101, -1, 10000) * 100) / 100,
    custom_price_sok: Math.round(clamp(item.customPriceSok, -1, 10000) * 100) / 100,
    custom_price_migros: Math.round(clamp(item.customPriceMigros, -1, 10000) * 100) / 100,
  };
}

// Local storage helpers
export function loadLocalState(): {
  profile: UserProfile;
  dailyLogs: Record<string, DailyLog>;
  pantry: Record<string, PantryCheck>;
} {
  try {
    const rawProfile = localStorage.getItem(LS_PROFILE_KEY);
    const rawLogs = localStorage.getItem(LS_LOGS_KEY);
    const rawPantry = localStorage.getItem(LS_PANTRY_KEY);
    return {
      profile: rawProfile ? { ...DEFAULT_PROFILE, ...JSON.parse(rawProfile) } : DEFAULT_PROFILE,
      dailyLogs: rawLogs ? JSON.parse(rawLogs) : {},
      pantry: rawPantry ? JSON.parse(rawPantry) : {},
    };
  } catch {
    return { profile: DEFAULT_PROFILE, dailyLogs: {}, pantry: {} };
  }
}

export function saveLocalProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(LS_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function saveLocalLogs(logs: Record<string, DailyLog>): void {
  try {
    localStorage.setItem(LS_LOGS_KEY, JSON.stringify(logs));
  } catch {
    // ignore
  }
}

export function saveLocalPantry(pantry: Record<string, PantryCheck>): void {
  try {
    localStorage.setItem(LS_PANTRY_KEY, JSON.stringify(pantry));
  } catch {
    // ignore
  }
}

// Supabase cloud sync helpers
export async function loadCloudUserData(
  userId: string,
  fallbackProfile: UserProfile,
): Promise<{
  profile: UserProfile;
  dailyLogs: Record<string, DailyLog>;
  pantry: Record<string, PantryCheck>;
}> {
  if (!supabase) {
    return { profile: fallbackProfile, dailyLogs: {}, pantry: {} };
  }

  let profile: UserProfile = { ...fallbackProfile, uid: userId };

  const { data: profileRow, error: profileErr } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (profileErr) {
    throw new Error(`Profil okunamadı: ${profileErr.message}`);
  }

  if (profileRow) {
    profile = {
      ...DEFAULT_PROFILE,
      uid: userId,
      activePlan: profileRow.active_plan ?? DEFAULT_PROFILE.activePlan,
      selectedDay: Number(profileRow.selected_day ?? DEFAULT_PROFILE.selectedDay),
      dailyStepGoal: Number(profileRow.daily_step_goal ?? DEFAULT_PROFILE.dailyStepGoal),
      age: Number(profileRow.age ?? DEFAULT_PROFILE.age),
      gender: profileRow.gender ?? DEFAULT_PROFILE.gender,
      heightCm: Number(profileRow.height_cm ?? DEFAULT_PROFILE.heightCm),
      weightKg: Number(profileRow.weight_kg ?? DEFAULT_PROFILE.weightKg),
      activityLevel: profileRow.activity_level ?? DEFAULT_PROFILE.activityLevel,
      calorieDeficit: Number(profileRow.calorie_deficit ?? DEFAULT_PROFILE.calorieDeficit),
    };
  } else {
    const { error: insertErr } = await supabase
      .from('user_profiles')
      .upsert(toProfileRow(profile, userId), { onConflict: 'user_id' });
    if (insertErr) {
      throw new Error(`Profil oluşturulamadı: ${insertErr.message}`);
    }
  }

  const dailyLogs: Record<string, DailyLog> = {};
  const { data: logRows, error: logsErr } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .order('date_key', { ascending: false })
    .limit(60);

  if (logsErr) {
    throw new Error(`Günlük kayıtlar okunamadı: ${logsErr.message}`);
  }

  for (const row of logRows ?? []) {
    dailyLogs[row.date_key] = {
      dateKey: row.date_key,
      planDay: Number(row.plan_day ?? 1),
      planId: row.plan_id === 'standard_1400' ? 'standard_1400' : 'male_2000',
      completedMeals: Array.isArray(row.completed_meals) ? row.completed_meals : [],
      waterLiters: Number(row.water_liters ?? 0),
      steps: Number(row.steps ?? 0),
      stepSource: row.step_source ?? 'manual',
      extraCalories: Number(row.extra_calories ?? 0),
      workoutCompleted: Boolean(row.workout_completed),
      workoutCode: row.workout_code ?? '',
    };
  }

  const pantry: Record<string, PantryCheck> = {};
  const { data: pantryRows, error: pantryErr } = await supabase
    .from('pantry_checks')
    .select('*')
    .eq('user_id', userId)
    .limit(120);

  if (pantryErr) {
    throw new Error(`Market kayıtları okunamadı: ${pantryErr.message}`);
  }

  for (const row of pantryRows ?? []) {
    pantry[row.ingredient_id] = {
      ingredientId: row.ingredient_id,
      checked: Boolean(row.checked),
      customPriceBim: Number(row.custom_price_bim ?? -1),
      customPriceA101: Number(row.custom_price_a101 ?? -1),
      customPriceSok: Number(row.custom_price_sok ?? -1),
      customPriceMigros: Number(row.custom_price_migros ?? -1),
    };
  }

  return { profile, dailyLogs, pantry };
}

export async function saveCloudProfile(userId: string, profile: UserProfile): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('user_profiles')
    .upsert(toProfileRow(profile, userId), { onConflict: 'user_id' });
  if (error) {
    throw new Error(`Profil kaydedilemedi: ${error.message}`);
  }
}

export async function saveCloudDailyLog(userId: string, log: DailyLog): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('daily_logs')
    .upsert(toDailyLogRow(log, userId), { onConflict: 'user_id,date_key' });
  if (error) {
    throw new Error(`Günlük kayıt kaydedilemedi: ${error.message}`);
  }
}

export async function saveCloudPantryCheck(
  userId: string,
  item: PantryCheck,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('pantry_checks')
    .upsert(toPantryRow(item, userId), { onConflict: 'user_id,ingredient_id' });
  if (error) {
    throw new Error(`Market kaydı kaydedilemedi: ${error.message}`);
  }
}
