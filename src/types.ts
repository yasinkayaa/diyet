export type PlanId = 'male_2000' | 'standard_1400';

export type MealSlot = 'sabah' | 'ogle' | 'ikindi' | 'aksam';

export type MarketKey = 'bim' | 'a101' | 'sok' | 'migros';

export type IngredientCategory =
  | 'Et, Tavuk & Balık'
  | 'Süt & Yumurta'
  | 'Sebze & Meyve'
  | 'Bakliyat & Tahıl'
  | 'Kuruyemiş, Yağ & Diğer';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type StepSource =
  | 'manual'
  | 'sensor'
  | 'ios_health'
  | 'android_health'
  | 'file_import';

export type WorkoutCode = '' | 'A' | 'B' | 'C' | 'cardio' | 'rest';

export interface IngredientCatalogItem {
  id: string;
  name: string;
  category: IngredientCategory;
  baseUnit: 'g' | 'ml' | 'adet' | 'dilim';
  packLabel: string;
  packBaseAmount: number;
  /** Current estimated shelf price in Turkish Lira (TL) for one standard pack. null if typically not stocked in that chain. */
  prices: Record<MarketKey, number | null>;
  availabilityNote: string;
}

export interface MealIngredientRef {
  ingredientId: string;
  amount: number;
  label: string;
}

export interface MealItem {
  slot: MealSlot;
  slotLabel: string;
  title: string;
  kcal: number;
  ingredientsText: string;
  ingredients: MealIngredientRef[];
  instructions: string;
}

export interface DayPlan {
  day: number;
  totalKcal: number;
  protein: number;
  carbs: number;
  fat: number;
  meals: MealItem[];
}

export type ExerciseAnimationId =
  | 'goblet_squat'
  | 'rdl'
  | 'reverse_lunge'
  | 'glute_bridge'
  | 'calf_raise'
  | 'plank'
  | 'pushup'
  | 'single_arm_row'
  | 'shoulder_press'
  | 'triceps_extension'
  | 'biceps_curl'
  | 'superman'
  | 'dead_bug'
  | 'chair_sit_stand'
  | 'floor_press'
  | 'step_up'
  | 'double_arm_row'
  | 'lateral_raise'
  | 'bird_dog'
  | 'side_plank';

export interface ExerciseItem {
  id: ExerciseAnimationId;
  name: string;
  setsReps: string;
  notes: string;
  targetMuscles: string;
  isometric?: boolean;
}

export interface WorkoutSession {
  code: 'A' | 'B' | 'C';
  dayLabel: string;
  title: string;
  focus: string;
  durationMin: number;
  estimatedKcal: number;
  exercises: ExerciseItem[];
}

export interface UserProfile {
  uid: string;
  activePlan: PlanId;
  selectedDay: number;
  dailyStepGoal: number;
  age: number;
  gender: 'male' | 'female';
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  calorieDeficit: number;
}

export interface ExtraFoodItem {
  id: string;
  name: string;
  kcal: number;
  timeLabel: string;
}

export interface DailyLog {
  dateKey: string;
  planDay: number;
  planId: PlanId;
  completedMeals: MealSlot[];
  waterLiters: number;
  steps: number;
  stepSource: StepSource;
  extraCalories: number;
  extraItems?: ExtraFoodItem[];
  workoutCompleted: boolean;
  workoutCode: WorkoutCode;
}

export interface PantryCheck {
  ingredientId: string;
  checked: boolean;
  customPriceBim: number;
  customPriceA101: number;
  customPriceSok: number;
  customPriceMigros: number;
}
