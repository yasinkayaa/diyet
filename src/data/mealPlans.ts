import type { DayPlan, PlanId } from '../types';
import { PLAN_MALE_2000 } from './planMale2000';
import { PLAN_STANDARD_1400 } from './planStandard1400';

export interface PlanMetadata {
  id: PlanId;
  shortName: string;
  fullTitle: string;
  calorieRange: string;
  targetSummary: string;
  macroNote: string;
  days: DayPlan[];
}

export const MEAL_PLANS: Record<PlanId, PlanMetadata> = {
  male_2000: {
    id: 'male_2000',
    shortName: 'Güncel Menü (2000 kcal)',
    fullTitle: 'Güncel Menü: 1950–2100 kcal (180 cm · 97 kg · 34 yaş erkek)',
    calorieRange: '1950–2100 kcal',
    targetSummary: 'Günde 4 öğün, yaklaşık 600–750 kcal günlük kalori açığı hedeflenir.',
    macroNote: 'Protein ≈140–155 g · Karbonhidrat ≈205–245 g · Yağ ≈55–70 g',
    days: PLAN_MALE_2000,
  },
  standard_1400: {
    id: 'standard_1400',
    shortName: 'Standart Menü (1400 kcal)',
    fullTitle: 'Standart 15 Günlük Sağlıklı Beslenme Menüsü',
    calorieRange: '1380–1450 kcal',
    targetSummary: '2 ana öğün + 2 ara öğün, dengeli makro dağılımlı kilo verme menüsü.',
    macroNote: 'Protein ≈90–105 g (%27) · Karbonhidrat ≈135–160 g (%42) · Yağ ≈45–50 g (%31)',
    days: PLAN_STANDARD_1400,
  },
};

export const PDF_PUBLIC_URL =
  '/assets/aistudio/15_G_nl_k_Sa_l_kl__Beslenme_Men_s___Kilo_Verme__e54fc54e.pdf';
