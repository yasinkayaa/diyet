import { WEEKLY_WALKING_SCHEDULE } from '../data/workouts';
import type { DailyLog, UserProfile } from '../types';

export interface ReminderSettings {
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

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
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

const LS_REMINDER_SETTINGS = 'fitplan15_reminders_v1';
const LS_SENT_REMINDERS = 'fitplan15_reminders_sent_v1';

export function loadReminderSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(LS_REMINDER_SETTINGS);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    return { ...DEFAULT_REMINDER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function saveReminderSettings(settings: ReminderSettings): void {
  try {
    localStorage.setItem(LS_REMINDER_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

function getSentSet(todayKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(LS_SENT_REMINDERS);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { dateKey?: string; keys?: string[] };
    if (parsed.dateKey !== todayKey) return new Set();
    return new Set(parsed.keys ?? []);
  } catch {
    return new Set();
  }
}

function markSent(todayKey: string, key: string): void {
  try {
    const set = getSentSet(todayKey);
    set.add(key);
    localStorage.setItem(
      LS_SENT_REMINDERS,
      JSON.stringify({ dateKey: todayKey, keys: Array.from(set) }),
    );
  } catch {
    // ignore
  }
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export interface TriggeredReminder {
  key: string;
  title: string;
  body: string;
}

/**
 * Evaluates smart contextual reminders for the current minute:
 * only fires reminders for tasks that are NOT yet completed today.
 */
export function evaluateDueReminders(
  now: Date,
  todayKey: string,
  settings: ReminderSettings,
  todayLog: DailyLog,
  profile: UserProfile,
): TriggeredReminder[] {
  if (!settings.enabled) return [];

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const sent = getSentSet(todayKey);
  const due: TriggeredReminder[] = [];
  const weekday = now.getDay();

  const checkWindow = (key: string, timeStr: string, title: string, body: string) => {
    if (sent.has(key)) return;
    const targetMin = parseMinutes(timeStr);
    if (nowMinutes >= targetMin && nowMinutes <= targetMin + 90) {
      markSent(todayKey, key);
      due.push({ key, title, body });
    }
  };

  // Haftalık sabah tartısı ve bel ölçümü (Pazar 08:00)
  if (settings.weighInEnabled && weekday === 0) {
    checkWindow(
      'weekly_weigh_in',
      settings.weighInTime,
      'Haftalık Sabah Tartısı & Bel Ölçümü',
      'Sabah aç karnına tartılıp güncel kilonu Kalori Hesaplayıcıya kaydet. Bel çevresi takibi yağ kaybının en iyi göstergesidir.',
    );
  }

  // Sabah güne su ile başlangıç (08:15)
  if (settings.waterMorningEnabled && todayLog.waterLiters < 0.5) {
    checkWindow(
      'water_morning',
      settings.waterMorningTime,
      'Güne Suyla Başla',
      'Güne 1-2 bardak su içerek metabolizmanı uyandır. Günlük hedefin 2,5 L.',
    );
  }

  // 4 Öğün Hatırlatıcısı
  if (settings.mealsEnabled) {
    if (!todayLog.completedMeals.includes('sabah')) {
      checkWindow(
        'meal_sabah',
        settings.sabahTime,
        'Sabah Öğününü Kaçırma',
        `${profile.selectedDay}. Gün sabah öğünün henüz işaretlenmedi. Dengeli başlangıç için menüne göz at.`,
      );
    }
    if (!todayLog.completedMeals.includes('ogle')) {
      checkWindow(
        'meal_ogle',
        settings.ogleTime,
        'Öğle Öğünü Zamanı',
        `${profile.selectedDay}. Gün ana öğünün seni bekliyor. Tüketince işaretlemeyi unutma.`,
      );
    }
    if (!todayLog.completedMeals.includes('ikindi')) {
      checkWindow(
        'meal_ikindi',
        settings.ikindiTime,
        'İkindi Ara Öğününü Unutma',
        'Kan şekerini dengede tutmak ve akşam aşırı açlığı önlemek için ikindi ara öğünü zamanı.',
      );
    }
    if (!todayLog.completedMeals.includes('aksam')) {
      checkWindow(
        'meal_aksam',
        settings.aksamTime,
        'Akşam Öğünü Hatırlatması',
        `${profile.selectedDay}. Gün akşam öğünün henüz tamamlanmadı.`,
      );
    }
  }

  // Öğleden sonra su hatırlatması (15:00)
  if (settings.waterEnabled && todayLog.waterLiters < 1.5) {
    checkWindow(
      'water_midday',
      settings.waterTime,
      'Su İçmeyi Unutma',
      `Bugün şu ana kadar ${todayLog.waterLiters.toFixed(2)} L su kaydettin. Hedef: 2,5 L.`,
    );
  }

  // Direnç antrenmanı hazırlığı (Pzt/Çar/Cum 17:00)
  const schedule = WEEKLY_WALKING_SCHEDULE.find((w) => w.dayIndex === weekday);
  const isResistanceDay =
    schedule &&
    (schedule.workoutCode === 'A' ||
      schedule.workoutCode === 'B' ||
      schedule.workoutCode === 'C');

  if (settings.workoutEnabled && !todayLog.workoutCompleted && isResistanceDay) {
    checkWindow(
      `workout_${schedule.workoutCode}`,
      settings.workoutTime,
      `Antrenman ${schedule.workoutCode} İçin Hazırlan`,
      `Bugün ${schedule.day}: ${schedule.plan}. Animasyonlu hareket planı hazır.`,
    );
  }

  // Antrenman sonrası protein penceresi (Pzt/Çar/Cum 19:00)
  if (settings.postWorkoutProteinEnabled && isResistanceDay) {
    checkWindow(
      'post_workout_protein',
      settings.postWorkoutProteinTime,
      'Antrenman Sonrası Protein Zamanı',
      'Kas kütleni korumak için antrenmandan sonraki 2 saat içinde protein kaynağı (yoğurt, tavuk, yumurta, kefir) tüket.',
    );
  }

  // Yürüyüş / adım hedefi (18:00)
  if (settings.walkingEnabled && todayLog.steps < profile.dailyStepGoal) {
    const remaining = profile.dailyStepGoal - todayLog.steps;
    checkWindow(
      'walking_goal',
      settings.walkingTime,
      todayLog.steps === 0 ? 'Bugün Henüz Yürümedin' : 'Günlük Adım Hedefin Yakın',
      todayLog.steps === 0
        ? `Günlük ${profile.dailyStepGoal.toLocaleString('tr-TR')} adım hedefin için kısa bir yürüyüşe çıkabilirsin.`
        : `Şu an ${todayLog.steps.toLocaleString('tr-TR')} adımdasın. Hedefe ${remaining.toLocaleString('tr-TR')} adım kaldı!`,
    );
  }

  // Market alışverişi (Çarşamba ve Cumartesi 11:00)
  if (settings.shoppingEnabled && (weekday === 3 || weekday === 6)) {
    checkWindow(
      'shopping_check',
      settings.shoppingTime,
      'Market Alışverişini Unutma',
      'Önümüzdeki 3 günün malzemelerini BİM, A101, ŞOK ve Migros fiyat karşılaştırmasıyla kontrol et.',
    );
  }

  // Ertesi gün ön hazırlık — baklagil ıslatma / chia (20:30)
  if (settings.mealPrepEnabled) {
    checkWindow(
      'next_day_prep',
      settings.mealPrepTime,
      'Yarınki Menü İçin Ön Hazırlık',
      'Yarının menüsünde baklagil, chia veya bulgur/kinoa varsa şimdiden ıslatıp hazırlayabilirsin.',
    );
  }

  // Gece mutfak kapanışı (21:30)
  if (settings.kitchenCloseEnabled) {
    checkWindow(
      'kitchen_close',
      settings.kitchenCloseTime,
      'Mutfak Kapanışı · Gece Atıştırmasına Dur',
      'Gece atıştırmasından kaçınmak yağ yakımını hızlandırır. Şekersiz bitki çayı veya su serbest.',
    );
  }

  // Uyku & toparlanma (22:45)
  if (settings.sleepEnabled) {
    checkWindow(
      'sleep_recovery',
      settings.sleepTime,
      'Uyku & Kas Toparlanması Zamanı',
      '7–8 saat kaliteli uyku iştah hormonlarını dengeler ve kas korunmasını destekler.',
    );
  }

  return due;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsDateLocal(d: Date, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(h || 9)}${pad2(m || 0)}00`;
}

/**
 * Exports a native .ics calendar file containing all active recurring daily & weekly alarms
 * for iPhone Calendar / Google Calendar so notifications fire even when the browser is closed.
 */
export function downloadRemindersIcs(settings: ReminderSettings): void {
  const today = new Date();
  const events: string[] = [];

  const addEvent = (uid: string, summary: string, desc: string, time: string, rrule: string) => {
    const dtStart = formatIcsDateLocal(today, time);
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:${uid}@fitplan15`,
        `DTSTART:${dtStart}`,
        'DURATION:PT15M',
        `RRULE:${rrule}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${desc}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT0M',
        'ACTION:DISPLAY',
        `DESCRIPTION:${summary}`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n'),
    );
  };

  if (settings.weighInEnabled) {
    addEvent('weighin', 'FitPlan 15: Haftalık Sabah Tartısı & Bel Ölçümü', 'Aç karnına tartıl ve kilonu uygulamada güncelle.', settings.weighInTime, 'FREQ=WEEKLY;BYDAY=SU;COUNT=8');
  }
  if (settings.waterMorningEnabled) {
    addEvent('water-am', 'FitPlan 15: Güne Suyla Başla', 'Sabah 1-2 bardak su içerek güne başla.', settings.waterMorningTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.mealsEnabled) {
    addEvent('sabah', 'FitPlan 15: Sabah Öğünü', 'Günün sabah öğününü kaçırma ve işaretle.', settings.sabahTime, 'FREQ=DAILY;COUNT=15');
    addEvent('ogle', 'FitPlan 15: Öğle Öğünü', 'Günün ana öğün zamanı.', settings.ogleTime, 'FREQ=DAILY;COUNT=15');
    addEvent('ikindi', 'FitPlan 15: İkindi Ara Öğünü', 'Ara öğününü tüket, antrenman öncesi enerji topla.', settings.ikindiTime, 'FREQ=DAILY;COUNT=15');
    addEvent('aksam', 'FitPlan 15: Akşam Öğünü', 'Günün akşam öğününü tamamla.', settings.aksamTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.waterEnabled) {
    addEvent('water-pm', 'FitPlan 15: Su İçme Hatırlatması', 'Günde 2–2,5 litre su hedefin için su iç.', settings.waterTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.workoutEnabled) {
    addEvent('workout', 'FitPlan 15: Evde Direnç Antrenmanına Hazırlan', 'Pazartesi (A), Çarşamba (B), Cuma (C) direnç antrenmanı.', settings.workoutTime, 'FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=12');
  }
  if (settings.postWorkoutProteinEnabled) {
    addEvent('post-protein', 'FitPlan 15: Antrenman Sonrası Protein', 'Kas koruması için antrenman sonrası 2 saat içinde protein al.', settings.postWorkoutProteinTime, 'FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=12');
  }
  if (settings.walkingEnabled) {
    addEvent('walking', 'FitPlan 15: Günlük Yürüyüş Hedefi', 'Bugün 10.000 adım hedefine ulaşmayı unutma.', settings.walkingTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.shoppingEnabled) {
    addEvent('shopping', 'FitPlan 15: Market Alışverişini Unutma', 'En ucuz market karşılaştırmasına göre malzeme listeni kontrol et.', settings.shoppingTime, 'FREQ=WEEKLY;BYDAY=WE,SA;COUNT=6');
  }
  if (settings.mealPrepEnabled) {
    addEvent('mealprep', 'FitPlan 15: Yarınki Menü Ön Hazırlığı', 'Baklagil ıslatma, chia veya bulgur/kinoa hazırlığını kontrol et.', settings.mealPrepTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.kitchenCloseEnabled) {
    addEvent('kitchenclose', 'FitPlan 15: Mutfak Kapanışı', 'Gece atıştırmasına son; şekersiz bitki çayı ve su serbest.', settings.kitchenCloseTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.sleepEnabled) {
    addEvent('sleep', 'FitPlan 15: Uyku & Toparlanma Zamanı', '7–8 saat uyku yağ yakımı ve kas toparlanması için kritik.', settings.sleepTime, 'FREQ=DAILY;COUNT=15');
  }

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FitPlan 15//TR',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'fitplan15-hatirlaticilar.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
