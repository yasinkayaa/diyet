import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ReminderSettings } from './reminders';

declare const __VAPID_PUBLIC_KEY__: string | undefined;

const env = import.meta.env as Record<string, string | undefined>;

export const VAPID_PUBLIC_KEY = (
  (typeof __VAPID_PUBLIC_KEY__ === 'string' ? __VAPID_PUBLIC_KEY__ : '') ||
  env.VITE_VAPID_PUBLIC_KEY ||
  env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  ''
).trim();

export const isVapidConfigured = Boolean(VAPID_PUBLIC_KEY.length >= 40);

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';
  } catch {
    return 'Europe/Istanbul';
  }
}

export async function getBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeToBackgroundPush(
  userId: string,
  settings: ReminderSettings,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      error:
        'Bu tarayıcı arka plan push bildirimini desteklemiyor. iPhone kullanıyorsanız önce Paylaş → Ana Ekrana Ekle ile uygulamayı kurup ana ekrandan açın.',
    };
  }
  if (!isVapidConfigured) {
    return {
      ok: false,
      error:
        'Vercel ayarlarında VITE_VAPID_PUBLIC_KEY henüz tanımlı değil. Ekleyip yeniden yayınladıktan sonra aktif edebilirsiniz.',
    };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase bağlantısı aktif değil.' };
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    return {
      ok: false,
      error: 'Bildirim izni verilmedi. Tarayıcı veya telefon ayarlarından bildirimlere izin verin.',
    };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const json = subscription.toJSON();
    const endpoint = json.endpoint;
    const p256dh = json.keys?.p256dh;
    const auth = json.keys?.auth;

    if (!endpoint || !p256dh || !auth) {
      return { ok: false, error: 'Cihaz push anahtarları alınamadı.' };
    }

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint,
        p256dh,
        auth,
        timezone: detectUserTimezone(),
        reminder_settings: settings,
        enabled: true,
      },
      { onConflict: 'user_id,endpoint' },
    );

    if (error) {
      return {
        ok: false,
        error: `Push kaydı Supabase'e yazılamadı (${error.message}). supabase/schema.sql dosyasını çalıştırdığınızdan emin olun.`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Arka plan push aboneliği oluşturulurken beklenmeyen bir hata oluştu.',
    };
  }
}

export async function syncPushSettingsToCloud(
  userId: string,
  settings: ReminderSettings,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase
      .from('push_subscriptions')
      .update({
        reminder_settings: settings,
        timezone: detectUserTimezone(),
        enabled: settings.enabled,
      })
      .eq('user_id', userId);
  } catch {
    // non-fatal background sync
  }
}

export async function unsubscribeFromBackgroundPush(
  userId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const sub = await getBrowserPushSubscription();
    const endpoint = sub?.endpoint;
    if (sub) {
      await sub.unsubscribe();
    }
    if (supabase && endpoint) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .eq('user_id', userId)
        .eq('endpoint', endpoint);
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Arka plan aboneliği iptal edilemedi.',
    };
  }
}

async function getFreshAccessToken(forceRefresh = false): Promise<string | null> {
  if (!supabase) return null;
  if (forceRefresh) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    return refreshed.session?.access_token ?? null;
  }

  const { data } = await supabase.auth.getSession();
  const current = data.session;
  const nowSec = Math.floor(Date.now() / 1000);
  const needsRefresh =
    !current?.access_token || !current.expires_at || current.expires_at - nowSec < 120;

  if (needsRefresh) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    return refreshed.session?.access_token ?? current?.access_token ?? null;
  }
  return current.access_token;
}

export async function sendServerTestPush(): Promise<
  { ok: true; delivered: number; warning?: string } | { ok: false; error: string }
> {
  if (!supabase) {
    return { ok: false, error: 'Supabase oturumu bulunamadı.' };
  }

  let accessToken = await getFreshAccessToken(false);
  if (!accessToken) {
    return { ok: false, error: 'Önce hesabınızla giriş yapın.' };
  }

  try {
    const callTestEndpoint = async (token: string) => {
      const res = await fetch('/api/test-push', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        delivered?: number;
        warning?: string;
        error?: string;
      };
      return { res, body };
    };

    let { res, body } = await callTestEndpoint(accessToken);

    // If token was stale/revoked on the server, refresh session once and retry
    if (res.status === 401) {
      const refreshedToken = await getFreshAccessToken(true);
      if (refreshedToken && refreshedToken !== accessToken) {
        accessToken = refreshedToken;
        ({ res, body } = await callTestEndpoint(accessToken));
      }
    }

    if (!res.ok || !body.ok) {
      return {
        ok: false,
        error:
          body.error ||
          `Sunucu test bildirimi gönderilemedi (HTTP ${res.status}). Vercel ortam değişkenlerini kontrol edip yeniden yayınlayın.`,
      };
    }
    return { ok: true, delivered: body.delivered ?? 1, warning: body.warning };
  } catch {
    return {
      ok: false,
      error: 'Test endpointine ulaşılamadı. Bu özellik Vercel üzerinde yayındayken çalışır.',
    };
  }
}
