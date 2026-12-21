import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as webpushNamespace from 'web-push';

const webpushModule =
  (webpushNamespace as unknown as { default?: typeof webpushNamespace }).default ??
  webpushNamespace;

export const webpush = webpushModule;

export interface ServerReminderSettings {
  enabled: boolean;
  mealsEnabled: boolean;
  sabahTime: string;
  ogleTime: string;
  ikindiTime: string;
  aksamTime: string;
  walkingEnabled: boolean;
  walkingTime: string;
  workoutEnabled: boolean;
  workoutTime: string;
  postWorkoutProteinEnabled: boolean;
  postWorkoutProteinTime: string;
  shoppingEnabled: boolean;
  shoppingTime: string;
  waterMorningEnabled: boolean;
  waterMorningTime: string;
  waterEnabled: boolean;
  waterTime: string;
  mealPrepEnabled: boolean;
  mealPrepTime: string;
  kitchenCloseEnabled: boolean;
  kitchenCloseTime: string;
  sleepEnabled: boolean;
  sleepTime: string;
  weighInEnabled: boolean;
  weighInTime: string;
}

export const SERVER_DEFAULT_SETTINGS: ServerReminderSettings = {
  enabled: true,
  mealsEnabled: true,
  sabahTime: '09:00',
  ogleTime: '13:00',
  ikindiTime: '16:30',
  aksamTime: '19:30',
  waterMorningEnabled: true,
  waterMorningTime: '08:15',
  waterEnabled: true,
  waterTime: '15:00',
  walkingEnabled: true,
  walkingTime: '18:00',
  workoutEnabled: true,
  workoutTime: '17:00',
  postWorkoutProteinEnabled: true,
  postWorkoutProteinTime: '19:00',
  shoppingEnabled: true,
  shoppingTime: '11:00',
  mealPrepEnabled: true,
  mealPrepTime: '20:30',
  kitchenCloseEnabled: true,
  kitchenCloseTime: '21:30',
  sleepEnabled: true,
  sleepTime: '22:45',
  weighInEnabled: true,
  weighInTime: '08:00',
};

export interface ServerDailyLogRow {
  completed_meals?: string[];
  water_liters?: number;
  steps?: number;
  workout_completed?: boolean;
}

export interface ServerProfileRow {
  selected_day?: number;
  daily_step_goal?: number;
}

export interface DuePushItem {
  key: string;
  title: string;
  body: string;
  url: string;
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'push.apple.com',
  'push.services.mozilla.com',
  'notify.windows.com',
];

/**
 * Validates that a Web Push subscription endpoint is HTTPS and belongs to a known
 * browser Push Service host, blocking private/internal SSRF targets.
 */
export function isAllowedPushEndpoint(rawEndpoint: string): boolean {
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) {
      return false;
    }
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

export function safeEqualSecret(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function cleanEnv(val: string | undefined): string {
  return (val || '')
    .replace(/[\r\n]+/g, '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

export function getSupabaseUrl(): string {
  return cleanEnv(
    process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL,
  ).replace(/\/+$/, '');
}

function getRawServiceKey(): string {
  return cleanEnv(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY,
  ).replace(/^Bearer\s+/i, '').trim();
}

function getRawPublicKey(): string {
  return cleanEnv(
    process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY,
  );
}

/**
 * Classifies SUPABASE_SERVICE_ROLE_KEY without ever exposing any characters of the key.
 */
export function describeServiceKeyFormat(): string {
  const key = getRawServiceKey();
  if (!key) return 'tanımlı değil';
  if (key.includes('=') && !key.endsWith('=')) {
    return 'hatalı kopyalama (değer içinde "=" veya değişken adı var)';
  }
  if (key.startsWith('sb_publishable_')) {
    return 'yanlış anahtar tipi (sb_publishable_ genel anahtarı girilmiş; sb_secret_ gerekli)';
  }
  if (key.startsWith('sb_secret_')) {
    return 'sb_secret formatı';
  }
  if (key.startsWith('eyJ')) {
    try {
      const parts = key.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(
          Buffer.from(parts[1], 'base64url').toString('utf8'),
        ) as { role?: string; ref?: string };
        const url = getSupabaseUrl();
        const urlHostMatch = url.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
        const urlRef = urlHostMatch?.[1];
        if (payload.role && payload.role !== 'service_role') {
          return `yanlış JWT rolü ("${payload.role}" girilmiş; "service_role" gerekli)`;
        }
        if (urlRef && payload.ref && payload.ref !== urlRef) {
          return 'farklı Supabase projesine ait service_role anahtarı';
        }
        return 'eski (legacy) service_role JWT formatı';
      }
    } catch {
      return 'bozuk/eksik kopyalanmış JWT';
    }
    return 'bozuk/eksik kopyalanmış JWT';
  }
  return 'tanınmayan anahtar formatı (sb_secret_ veya service_role JWT değil)';
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceKey = getRawServiceKey();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function getSupabasePublicClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const anonKey = getRawPublicKey();
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function getSupabaseUserClient(accessToken: string): SupabaseClient | null {
  const url = getSupabaseUrl();
  const anonKey = getRawPublicKey();
  if (!url || !anonKey || !accessToken) return null;
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function configureWebPush(): { ok: true } | { ok: false; reason: string } {
  const publicKey = cleanEnv(
    process.env.VAPID_PUBLIC_KEY ||
      process.env.VITE_VAPID_PUBLIC_KEY ||
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  );
  const privateKey = cleanEnv(process.env.VAPID_PRIVATE_KEY);
  const subject = cleanEnv(process.env.VAPID_SUBJECT) || 'mailto:destek@fitplan15.app';

  if (!publicKey || !privateKey) {
    return {
      ok: false,
      reason: 'VAPID anahtarları (VITE_VAPID_PUBLIC_KEY ve VAPID_PRIVATE_KEY) sunucuda tanımlı değil.',
    };
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    return { ok: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Geçersiz VAPID anahtar formatı';
    return {
      ok: false,
      reason: `VAPID anahtarları geçersiz görünüyor (${msg}). Public ve Private anahtarların doğru kopyalandığından emin olun.`,
    };
  }
}

export function getLocalTimeParts(now: Date, timeZone: string): {
  dateKey: string;
  weekday: number; // 0=Sunday .. 6=Saturday
  minutesOfDay: number;
} {
  let safeTz = 'Europe/Istanbul';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(now);
    safeTz = timeZone;
  } catch {
    safeTz = 'Europe/Istanbul';
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const wdMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = wdMap[get('weekday')] ?? 0;

  return {
    dateKey: `${year}-${month}-${day}`,
    weekday,
    minutesOfDay: hour * 60 + minute,
  };
}

function parseMinutes(hhmm: string): number {
  const [h, m] = String(hhmm || '09:00').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 540;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function computeDueServerReminders(params: {
  now: Date;
  timeZone: string;
  rawSettings: Record<string, unknown> | null | undefined;
  sentTodayKeys: string[];
  dailyLog: ServerDailyLogRow | null;
  profile: ServerProfileRow | null;
}): { dateKey: string; due: DuePushItem[] } {
  const settings: ServerReminderSettings = {
    ...SERVER_DEFAULT_SETTINGS,
    ...(params.rawSettings as Partial<ServerReminderSettings> | undefined),
  };

  const { dateKey, weekday, minutesOfDay } = getLocalTimeParts(params.now, params.timeZone);
  if (!settings.enabled) {
    return { dateKey, due: [] };
  }

  const sentSet = new Set(params.sentTodayKeys);
  const due: DuePushItem[] = [];

  const completedMeals = Array.isArray(params.dailyLog?.completed_meals)
    ? params.dailyLog.completed_meals
    : [];
  const waterLiters = Number(params.dailyLog?.water_liters ?? 0);
  const steps = Number(params.dailyLog?.steps ?? 0);
  const workoutCompleted = Boolean(params.dailyLog?.workout_completed);
  const selectedDay = Number(params.profile?.selected_day ?? 1);
  const dailyStepGoal = Number(params.profile?.daily_step_goal ?? 10000);

  const checkWindow = (
    key: string,
    timeStr: string,
    title: string,
    body: string,
    url = '/',
  ) => {
    if (sentSet.has(key)) return;
    const targetMin = parseMinutes(timeStr);
    // 45-minute delivery window tolerates 15-min cron cadence without late spam
    if (minutesOfDay >= targetMin && minutesOfDay <= targetMin + 45) {
      due.push({ key, title, body, url });
    }
  };

  if (settings.weighInEnabled && weekday === 0) {
    checkWindow(
      'weekly_weigh_in',
      settings.weighInTime,
      'Haftalık Sabah Tartısı & Bel Ölçümü',
      'Sabah aç karnına tartılıp güncel kilonu FitPlan 15 Kalori Hesaplayıcıya kaydet.',
    );
  }

  if (settings.waterMorningEnabled && waterLiters < 0.5) {
    checkWindow(
      'water_morning',
      settings.waterMorningTime,
      'Güne Suyla Başla',
      'Güne 1–2 bardak su içerek metabolizmanı uyandır. Günlük hedefin 2,5 L.',
    );
  }

  if (settings.mealsEnabled) {
    if (!completedMeals.includes('sabah')) {
      checkWindow(
        'meal_sabah',
        settings.sabahTime,
        'Sabah Öğününü Kaçırma',
        `${selectedDay}. Gün sabah öğünün henüz işaretlenmedi. Dengeli başlangıç için menüne göz at.`,
      );
    }
    if (!completedMeals.includes('ogle')) {
      checkWindow(
        'meal_ogle',
        settings.ogleTime,
        'Öğle Öğünü Zamanı',
        `${selectedDay}. Gün ana öğünün seni bekliyor. Tüketince işaretlemeyi unutma.`,
      );
    }
    if (!completedMeals.includes('ikindi')) {
      checkWindow(
        'meal_ikindi',
        settings.ikindiTime,
        'İkindi Ara Öğününü Unutma',
        'Kan şekerini dengede tutmak ve akşam aşırı açlığı önlemek için ikindi ara öğünü zamanı.',
      );
    }
    if (!completedMeals.includes('aksam')) {
      checkWindow(
        'meal_aksam',
        settings.aksamTime,
        'Akşam Öğünü Hatırlatması',
        `${selectedDay}. Gün akşam öğünün henüz tamamlanmadı.`,
      );
    }
  }

  if (settings.waterEnabled && waterLiters < 1.5) {
    checkWindow(
      'water_midday',
      settings.waterTime,
      'Su İçmeyi Unutma',
      `Bugün şu ana kadar ${waterLiters.toFixed(2)} L su kaydettin. Hedef: 2,5 L.`,
    );
  }

  const workoutByWeekday: Record<number, { code: 'A' | 'B' | 'C'; label: string }> = {
    1: { code: 'A', label: 'Pazartesi · Alt Vücut + Core' },
    3: { code: 'B', label: 'Çarşamba · Üst Vücut + Core' },
    5: { code: 'C', label: 'Cuma · Tüm Vücut + Core' },
  };
  const todayWorkout = workoutByWeekday[weekday];

  if (settings.workoutEnabled && !workoutCompleted && todayWorkout) {
    checkWindow(
      `workout_${todayWorkout.code}`,
      settings.workoutTime,
      `Antrenman ${todayWorkout.code} İçin Hazırlan`,
      `Bugün ${todayWorkout.label}. Animasyonlu hareket planı hazır.`,
    );
  }

  if (settings.postWorkoutProteinEnabled && todayWorkout) {
    checkWindow(
      'post_workout_protein',
      settings.postWorkoutProteinTime,
      'Antrenman Sonrası Protein Zamanı',
      'Kas kütleni korumak için antrenmandan sonraki 2 saat içinde protein kaynağı tüket.',
    );
  }

  if (settings.walkingEnabled && steps < dailyStepGoal) {
    const remaining = dailyStepGoal - steps;
    checkWindow(
      'walking_goal',
      settings.walkingTime,
      steps === 0 ? 'Bugün Henüz Yürümedin' : 'Günlük Adım Hedefin Yakın',
      steps === 0
        ? `Günlük ${dailyStepGoal.toLocaleString('tr-TR')} adım hedefin için kısa bir yürüyüşe çıkabilirsin.`
        : `Şu an ${steps.toLocaleString('tr-TR')} adımdasın. Hedefe ${remaining.toLocaleString('tr-TR')} adım kaldı!`,
    );
  }

  if (settings.shoppingEnabled && (weekday === 3 || weekday === 6)) {
    checkWindow(
      'shopping_check',
      settings.shoppingTime,
      'Market Alışverişini Unutma',
      'Önümüzdeki 3 günün malzemelerini BİM, A101, ŞOK ve Migros fiyat karşılaştırmasıyla kontrol et.',
    );
  }

  if (settings.mealPrepEnabled) {
    checkWindow(
      'next_day_prep',
      settings.mealPrepTime,
      'Yarınki Menü İçin Ön Hazırlık',
      'Yarının menüsünde baklagil, chia veya bulgur/kinoa varsa şimdiden ıslatıp hazırlayabilirsin.',
    );
  }

  if (settings.kitchenCloseEnabled) {
    checkWindow(
      'kitchen_close',
      settings.kitchenCloseTime,
      'Mutfak Kapanışı · Gece Atıştırmasına Dur',
      'Gece atıştırmasından kaçınmak yağ yakımını hızlandırır. Şekersiz bitki çayı veya su serbest.',
    );
  }

  if (settings.sleepEnabled) {
    checkWindow(
      'sleep_recovery',
      settings.sleepTime,
      'Uyku & Kas Toparlanması Zamanı',
      '7–8 saat kaliteli uyku iştah hormonlarını dengeler ve kas korunmasını destekler.',
    );
  }

  return { dateKey, due };
}
