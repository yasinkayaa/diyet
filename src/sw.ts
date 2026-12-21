import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';

interface PrecacheEntry {
  url: string;
  revision: string | null;
}

interface SwNotificationOptions extends NotificationOptions {
  vibrate?: number[];
}

interface SwWindowClient {
  url: string;
  focus: () => Promise<SwWindowClient>;
}

interface SwScope {
  __WB_MANIFEST: Array<PrecacheEntry | string>;
  skipWaiting: () => Promise<void>;
  location: Location;
  registration: ServiceWorkerRegistration & {
    showNotification: (title: string, options?: SwNotificationOptions) => Promise<void>;
  };
  clients: {
    matchAll: (options?: {
      type?: 'window' | 'worker' | 'sharedworker' | 'all';
      includeUncontrolled?: boolean;
    }) => Promise<SwWindowClient[]>;
    openWindow: (url: string) => Promise<SwWindowClient | null>;
  };
  addEventListener: (type: string, listener: (event: unknown) => void) => void;
}

interface PushEventLike {
  data?: {
    json: () => unknown;
    text: () => string;
  } | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface NotificationClickEventLike {
  notification: Notification & { data?: { url?: string } };
  waitUntil: (promise: Promise<unknown>) => void;
}

declare const self: SwScope;

// Preserve instant PWA updates & offline asset precaching
void self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Cache Google Fonts for offline readability
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
);

// Background Web Push handler (fires even when app is closed / screen is locked)
self.addEventListener('push', (rawEvent: unknown) => {
  const event = rawEvent as PushEventLike;
  let title = 'FitPlan 15 Hatırlatma';
  let body = 'Bugünkü beslenme ve hareket planını kontrol et.';
  let tag = 'fitplan15-reminder';
  let targetUrl = '/';

  if (event.data) {
    try {
      const payload = event.data.json() as {
        title?: string;
        body?: string;
        tag?: string;
        url?: string;
      };
      if (typeof payload.title === 'string' && payload.title.trim()) {
        title = payload.title.trim().slice(0, 120);
      }
      if (typeof payload.body === 'string' && payload.body.trim()) {
        body = payload.body.trim().slice(0, 300);
      }
      if (typeof payload.tag === 'string' && payload.tag.trim()) {
        tag = payload.tag.trim().slice(0, 64);
      }
      // Restrict click destination strictly to same-origin relative paths
      if (
        typeof payload.url === 'string' &&
        payload.url.startsWith('/') &&
        !payload.url.startsWith('//')
      ) {
        targetUrl = payload.url;
      }
    } catch {
      const text = event.data.text();
      if (text) body = text.slice(0, 300);
    }
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag,
      vibrate: [150, 80, 150],
      data: { url: targetUrl },
    }),
  );
});

// Focus existing app tab or open app when user taps a push notification
self.addEventListener('notificationclick', (rawEvent: unknown) => {
  const event = rawEvent as NotificationClickEventLike;
  event.notification.close();

  const rawUrl = event.notification.data?.url;
  const safePath =
    typeof rawUrl === 'string' && rawUrl.startsWith('/') && !rawUrl.startsWith('//')
      ? rawUrl
      : '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            return client.focus();
          }
        }
        return self.clients.openWindow(safePath);
      }),
  );
});
