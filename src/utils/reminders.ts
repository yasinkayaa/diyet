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
  shoppingEnabled: boolean;
  shoppingTime: string;
  waterEnabled: boolean;
  waterTime: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  mealsEnabled: true,
  sabahTime: '09:00',
  ogleTime: '13:00',
  ikindiTime: '16:30',
  aksamTime: '19:30',
  walkingEnabled: true,
  walkingTime: '18:00',
  workoutEnabled: true,
  workoutTime: '17:00',
  shoppingEnabled: true,
  shoppingTime: '11:00',
  waterEnabled: true,
  waterTime: '15:00',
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
 * only fires reminders for tasks that are NOT yet completed today!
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

  const checkWindow = (key: string, timeStr: string, title: string, body: string) => {
    if (sent.has(key)) return;
    const targetMin = parseMinutes(timeStr);
    // Trigger if within [targetMin, targetMin + 90 min] so returning to the app shortly after still catches it
    if (nowMinutes >= targetMin && nowMinutes <= targetMin + 90) {
      markSent(todayKey, key);
      due.push({ key, title, body });
    }
  };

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
        `${profile.selectedDay}. Gün ana öğünün seni bekliyor. Öğününü tüketince işaretlemeyi unutma.`,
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

  if (settings.waterEnabled && todayLog.waterLiters < 1.5) {
    checkWindow(
      'water_midday',
      settings.waterTime,
      'Su İçmeyi Unutma',
      `Bugün şu ana kadar ${todayLog.waterLiters.toFixed(2)} L su kaydettin. Hedef: 2,5 L.`,
    );
  }

  if (settings.workoutEnabled && !todayLog.workoutCompleted) {
    const schedule = WEEKLY_WALKING_SCHEDULE.find((w) => w.dayIndex === now.getDay());
    if (
      schedule &&
      (schedule.workoutCode === 'A' ||
        schedule.workoutCode === 'B' ||
        schedule.workoutCode === 'C')
    ) {
      checkWindow(
        `workout_${schedule.workoutCode}`,
        settings.workoutTime,
        `Antrenman ${schedule.workoutCode} İçin Hazırlan`,
        `Bugün ${schedule.day}: ${schedule.plan}. Animasyonlu hareket planı hazır.`,
      );
    }
  }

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

  // Shopping reminder on Wednesday (3) and Saturday (6)
  if (settings.shoppingEnabled && (now.getDay() === 3 || now.getDay() === 6)) {
    checkWindow(
      'shopping_check',
      settings.shoppingTime,
      'Market Alışverişini Unutma',
      'Önümüzdeki 3 günün malzemelerini BİM, A101, ŞOK ve Migros fiyat karşılaştırmasıyla kontrol et.',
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
 * Exports a native .ics calendar file containing recurring daily & weekly alarms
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

  if (settings.mealsEnabled) {
    addEvent('sabah', 'FitPlan 15: Sabah Öğünü', 'Günün sabah öğününü kaçırma ve işaretle.', settings.sabahTime, 'FREQ=DAILY;COUNT=15');
    addEvent('ogle', 'FitPlan 15: Öğle Öğünü', 'Günün ana öğün zamanı.', settings.ogleTime, 'FREQ=DAILY;COUNT=15');
    addEvent('ikindi', 'FitPlan 15: İkindi Ara Öğünü', 'Ara öğününü tüket, antrenman öncesi enerji topla.', settings.ikindiTime, 'FREQ=DAILY;COUNT=15');
    addEvent('aksam', 'FitPlan 15: Akşam Öğünü', 'Günün akşam öğününü tamamla.', settings.aksamTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.walkingEnabled) {
    addEvent('walking', 'FitPlan 15: Günlük Yürüyüş Hedefi', 'Bugün 10.000 adım hedefine ulaşmayı unutma.', settings.walkingTime, 'FREQ=DAILY;COUNT=15');
  }
  if (settings.workoutEnabled) {
    addEvent('workout', 'FitPlan 15: Evde Direnç Antrenmanına Hazırlan', 'Pazartesi (A), Çarşamba (B), Cuma (C) direnç antrenmanı.', settings.workoutTime, 'FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=12');
  }
  if (settings.shoppingEnabled) {
    addEvent('shopping', 'FitPlan 15: Market Alışverişini Unutma', 'En ucuz market karşılaştırmasına göre malzeme listeni kontrol et.', settings.shoppingTime, 'FREQ=WEEKLY;BYDAY=WE,SA;COUNT=6');
  }
  if (settings.waterEnabled) {
    addEvent('water', 'FitPlan 15: Su İçme Hatırlatması', 'Günde 2–2,5 litre su hedefin için su iç.', settings.waterTime, 'FREQ=DAILY;COUNT=15');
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
