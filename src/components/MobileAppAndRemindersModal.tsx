import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  Check,
  CloudLightning,
  Download,
  Loader2,
  LogIn,
  RotateCcw,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEFAULT_REMINDER_SETTINGS,
  dispatchSystemNotification,
  downloadRemindersIcs,
  type ReminderSettings,
} from '../utils/reminders';
import {
  getBrowserPushSubscription,
  isVapidConfigured,
  isWebPushSupported,
  sendServerTestPush,
  subscribeToBackgroundPush,
  unsubscribeFromBackgroundPush,
} from '../utils/webPush';

interface MobileAppAndRemindersModalProps {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  onOpenAuth: () => void;
  settings: ReminderSettings;
  onUpdateSettings: (next: ReminderSettings) => void;
  onNotify: (msg: string) => void;
}

export function MobileAppAndRemindersModal({
  open,
  onClose,
  userId,
  onOpenAuth,
  settings,
  onUpdateSettings,
  onNotify,
}: MobileAppAndRemindersModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default',
  );
  const [testing, setTesting] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [serverTesting, setServerTesting] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getBrowserPushSubscription().then((sub) => {
      if (active) setPushSubscribed(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, [open, userId]);

  if (!open) return null;

  const supportsNotifications = typeof window !== 'undefined' && 'Notification' in window;
  const pushSupported = isWebPushSupported();

  async function handleEnableBackgroundPush() {
    if (!userId) {
      onClose();
      onOpenAuth();
      return;
    }
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await subscribeToBackgroundPush(userId, settings);
      if (res.ok) {
        setPushSubscribed(true);
        setPermission('granted');
        setPushFeedback('Bu cihaz arka plan push bildirimlerine başarıyla kaydedildi.');
        onNotify('Arka plan bildirimleri aktif! Uygulama kapalıyken de bildirim alacaksınız.');
      } else {
        setPushFeedback(res.error);
      }
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisableBackgroundPush() {
    if (!userId) return;
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await unsubscribeFromBackgroundPush(userId);
      if (res.ok) {
        setPushSubscribed(false);
        setPushFeedback('Bu cihaz için arka plan push bildirimleri kapatıldı.');
      } else {
        setPushFeedback(res.error);
      }
    } finally {
      setPushBusy(false);
    }
  }

  async function handleServerTestPush() {
    setServerTesting(true);
    setPushFeedback(null);
    try {
      const res = await sendServerTestPush();
      if (res.ok) {
        setPushFeedback(
          res.warning
            ? `Sunucudan gerçek push bildirimi gönderildi! Ancak arka plan cron için uyarı: ${res.warning}`
            : 'Sunucudan gerçek push bildirimi gönderildi! Birkaç saniye içinde cihazınıza ulaşacaktır.',
        );
      } else {
        setPushFeedback(res.error);
      }
    } finally {
      setServerTesting(false);
    }
  }

  async function handleRequestPermission() {
    if (!supportsNotifications) {
      onNotify('Bu tarayıcı web bildirimlerini desteklemiyor. Aşağıdan .ics takvim alarmlarını indirebilirsiniz.');
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      await dispatchSystemNotification(
        'FitPlan 15 Bildirimleri Aktif',
        'Öğün, yürüyüş, su, market ve antrenman hatırlatmaları başarıyla açıldı.',
        'fitplan-welcome',
      );
      onNotify('Bildirim izni verildi ve örnek bildirim gönderildi.');
    } else if (result === 'denied') {
      onNotify('Bildirim izni reddedildi; tarayıcı/telefon ayarlarından yeniden açabilirsiniz.');
    }
  }

  async function handleTestNotification() {
    setTesting(true);
    try {
      const ok = await dispatchSystemNotification(
        'FitPlan 15 · Örnek Hatırlatma',
        'İkindi ara öğününü kaçırma! Bugünkü adım hedefine de göz atabilirsin.',
        `fitplan-test-${Date.now()}`,
      );
      if (ok) {
        onNotify('Test bildirimi cihazınıza gönderildi.');
      } else {
        onNotify('Bildirim gönderilemedi. Önce bildirim iznini aktif edin.');
      }
    } finally {
      setTesting(false);
    }
  }

  function patch(partial: Partial<ReminderSettings>) {
    onUpdateSettings({ ...settings, ...partial });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-reminders-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
              <Smartphone className="w-3.5 h-3.5" />
              Mobil Uygulama (PWA) &amp; Akıllı Bildirimler
            </div>
            <h2 id="mobile-reminders-title" className="text-lg font-semibold text-slate-900">
              Telefon Kurulumu ve Hatırlatıcı Ayarları
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Section 1: Mobile App Install (PWA) */}
          <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. Ana Ekrana Mobil Uygulama Olarak Kur
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Tarayıcı çubuğu olmadan tam ekran çalışır, çevrimdışı açılır ve ana ekranınızda uygulama ikonu oluşur.
                </p>
              </div>

              {isInstalled ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                  <Check className="w-4 h-4" />
                  Uygulama Kurulu
                </span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) onNotify('FitPlan 15 cihazınıza uygulama olarak kuruldu.');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Uygulamayı Kur
                </button>
              ) : null}
            </div>

            {!isInstalled && !isInstallable && (
              <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg p-3.5 space-y-1.5 leading-relaxed">
                {isIOS ? (
                  <>
                    <p className="font-medium text-slate-800">
                      iPhone / iPad (Safari) Kurulum Adımları:
                    </p>
                    <p>
                      1. Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.
                      <br />
                      2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine dokunun.
                      <br />
                      3. Ana ekrandaki <strong>FitPlan 15</strong> ikonundan açtığınızda iOS bildirimleri de aktif olur.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-slate-800">
                      Android (Chrome) / Masaüstü Kurulum Adımları:
                    </p>
                    <p>
                      Tarayıcı menüsünden (sağ üstteki <strong>⋮</strong>) <strong>Ana ekrana ekle</strong> veya <strong>Uygulamayı yükle</strong> seçeneğini kullanabilirsiniz.
                    </p>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Section 2: Smart Notification Permission & Controls */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  2. Akıllı Bildirimler (Yalnızca Eksik Görevler İçin)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tamamlamadığınız öğün, yürüyüş, antrenman, su ve market görevleri saati geldiğinde hatırlatılır.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {permission !== 'granted' ? (
                  <button
                    type="button"
                    onClick={handleRequestPermission}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    Bildirimlere İzin Ver
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestNotification}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    {testing ? 'Gönderiliyor...' : 'Test Bildirimi Gönder'}
                  </button>
                )}
              </div>
            </div>

            {permission === 'denied' && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Tarayıcı bildirim izni engellenmiş. Adres çubuğundaki kilit/ayar simgesinden veya telefon ayarlarından bildirimlere izin verebilirsiniz.
              </p>
            )}

            {/* Background Web Push Card (Works even when app is closed) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <CloudLightning className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    Arka Plan Push Bildirimleri (Uygulama Kapalıyken)
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sunucu her 15 dakikada bir tamamlanmamış görevlerinizi kontrol edip telefon kilitliyken bile doğrudan bildirim yollar.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!userId ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Giriş Yap ve Aç
                    </button>
                  ) : pushSubscribed ? (
                    <>
                      <button
                        type="button"
                        disabled={serverTesting}
                        onClick={handleServerTestPush}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                      >
                        {serverTesting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <BellRing className="w-3.5 h-3.5" />
                        )}
                        Sunucu Testi
                      </button>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={handleDisableBackgroundPush}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:text-rose-700 hover:border-rose-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                      >
                        <BellOff className="w-3.5 h-3.5" />
                        Kapat
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={pushBusy || !pushSupported || !isVapidConfigured}
                      onClick={handleEnableBackgroundPush}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      {pushBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CloudLightning className="w-3.5 h-3.5" />
                      )}
                      Arka Planı Aktifleştir
                    </button>
                  )}
                </div>
              </div>

              {pushSubscribed && (
                <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  Bu cihaz arka plan push bildirimlerine kayıtlı. Saat değişiklikleriniz sunucuyla otomatik eşitlenir.
                </p>
              )}

              {!pushSupported && (
                <p className="text-xs text-slate-500">
                  {isIOS
                    ? 'iPhone’da arka plan push bildirimi için önce Safari → Paylaş → Ana Ekrana Ekle adımıyla kurup ana ekrandaki ikondan açmanız gerekir (iOS 16.4+).'
                    : 'Bu tarayıcı Web Push API desteklemiyor.'}
                </p>
              )}

              {pushSupported && !isVapidConfigured && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Arka plan push sunucusu hazır; aktif olması için Vercel ortam değişkenlerine <code>VITE_VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code> ve <code>CRON_SECRET</code> değerlerini ekleyip yeniden yayınlayın.
                </p>
              )}

              {pushFeedback && (
                <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2">
                  {pushFeedback}
                </p>
              )}
            </div>

            {/* Reminder Schedule Rules (Chronological Daily & Weekly Flow) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-600">
                  Günlük ve Haftalık Hatırlatma Akışı (Uygun saatler hazır işaretlidir)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ ...DEFAULT_REMINDER_SETTINGS });
                    onNotify('Tüm bildirimler önerilen varsayılan saatlere sıfırlandı.');
                  }}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Varsayılan Saatlere Sıfırla
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                {(
                  [
                    {
                      enabledKey: 'weighInEnabled',
                      timeKey: 'weighInTime',
                      title: 'Haftalık Sabah Tartısı & Bel Ölçümü (Pazar)',
                      desc: 'Sabah aç karnına kilo ve bel çevresi takibi yapmayı hatırlatır',
                      isNew: true,
                    },
                    {
                      enabledKey: 'waterMorningEnabled',
                      timeKey: 'waterMorningTime',
                      title: 'Güne Suyla Başla (Her Gün)',
                      desc: 'Sabah 1–2 bardak su ile metabolizmayı uyandırır (0,5 L altındaysa)',
                      isNew: true,
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.enabledKey}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-[210px]">
                      <input
                        type="checkbox"
                        checked={settings[item.enabledKey]}
                        onChange={(e) => patch({ [item.enabledKey]: e.target.checked })}
                        className="w-4 h-4 accent-teal-700 shrink-0"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 flex items-center gap-2">
                          {item.title}
                          {item.isNew && (
                            <span className="text-[10px] font-medium text-teal-700">
                              Önerilen
                            </span>
                          )}
                        </span>
                        <span className="text-slate-500 block">{item.desc}</span>
                      </div>
                    </label>
                    <input
                      type="time"
                      value={settings[item.timeKey]}
                      disabled={!settings[item.enabledKey]}
                      onChange={(e) => patch({ [item.timeKey]: e.target.value })}
                      className="font-mono-num px-2 py-1 border border-slate-200 rounded-md text-slate-800 disabled:opacity-40"
                    />
                  </div>
                ))}

                {/* 4 Meals */}
                <div className="p-3.5 space-y-3 bg-white">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={settings.mealsEnabled}
                        onChange={(e) => patch({ mealsEnabled: e.target.checked })}
                        className="w-4 h-4 accent-teal-700 shrink-0"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">
                          Öğünü Kaçırma Hatırlatıcıları (4 Öğün)
                        </span>
                        <span className="text-slate-500">
                          İşaretlenmemiş sabah, öğle, ikindi ve akşam öğünleri için uyarır
                        </span>
                      </div>
                    </div>
                  </label>

                  {settings.mealsEnabled && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pl-6">
                      {(
                        [
                          ['sabahTime', 'Sabah'],
                          ['ogleTime', 'Öğle'],
                          ['ikindiTime', 'İkindi'],
                          ['aksamTime', 'Akşam'],
                        ] as const
                      ).map(([field, label]) => (
                        <label key={field} className="space-y-1">
                          <span className="text-[11px] text-slate-500 block">{label}</span>
                          <input
                            type="time"
                            value={settings[field]}
                            onChange={(e) => patch({ [field]: e.target.value })}
                            className="w-full font-mono-num px-2 py-1 border border-slate-200 rounded-md text-slate-800"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {(
                  [
                    {
                      enabledKey: 'shoppingEnabled',
                      timeKey: 'shoppingTime',
                      title: 'Alışverişi Unutma (Çarşamba · Cumartesi)',
                      desc: 'Önümüzdeki 3 günün market listesini fiyat karşılaştırmasıyla kontrol eder',
                      isNew: false,
                    },
                    {
                      enabledKey: 'waterEnabled',
                      timeKey: 'waterTime',
                      title: 'Öğleden Sonra Su Hatırlatması (Her Gün)',
                      desc: 'Gün ortasında 1,5 L altındaysanız su hedefinizi (2,5 L) hatırlatır',
                      isNew: false,
                    },
                    {
                      enabledKey: 'workoutEnabled',
                      timeKey: 'workoutTime',
                      title: 'Antrenmana Hazırlan (Pzt · Çar · Cum)',
                      desc: 'Antrenman A, B ve C günlerinde başlangıç öncesinde uyarır',
                      isNew: false,
                    },
                    {
                      enabledKey: 'walkingEnabled',
                      timeKey: 'walkingTime',
                      title: 'Bugün Yürümedin / Adım Hedefi (Her Gün)',
                      desc: 'Günlük adım hedefine ulaşılmadıysa kalan adımı hatırlatır',
                      isNew: false,
                    },
                    {
                      enabledKey: 'postWorkoutProteinEnabled',
                      timeKey: 'postWorkoutProteinTime',
                      title: 'Antrenman Sonrası Protein (Pzt · Çar · Cum)',
                      desc: 'Kas kütlesini korumak için 2 saatlik protein penceresini hatırlatır',
                      isNew: true,
                    },
                    {
                      enabledKey: 'mealPrepEnabled',
                      timeKey: 'mealPrepTime',
                      title: 'Yarınki Menü Ön Hazırlığı (Her Gün)',
                      desc: 'Baklagil ıslatma, chia veya bulgur/kinoa hazırlığını akşamdan hatırlatır',
                      isNew: true,
                    },
                    {
                      enabledKey: 'kitchenCloseEnabled',
                      timeKey: 'kitchenCloseTime',
                      title: 'Gece Mutfak Kapanışı (Her Gün)',
                      desc: 'Gece atıştırmasını önler; şekersiz bitki çayı ve su serbesttir',
                      isNew: true,
                    },
                    {
                      enabledKey: 'sleepEnabled',
                      timeKey: 'sleepTime',
                      title: 'Uyku & Kas Toparlanması (Her Gün)',
                      desc: '7–8 saat kaliteli uyku için ekran kapatma ve yatış vaktini hatırlatır',
                      isNew: true,
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.enabledKey}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-[210px]">
                      <input
                        type="checkbox"
                        checked={settings[item.enabledKey]}
                        onChange={(e) => patch({ [item.enabledKey]: e.target.checked })}
                        className="w-4 h-4 accent-teal-700 shrink-0"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 flex items-center gap-2">
                          {item.title}
                          {item.isNew && (
                            <span className="text-[10px] font-medium text-teal-700">
                              Önerilen
                            </span>
                          )}
                        </span>
                        <span className="text-slate-500 block">{item.desc}</span>
                      </div>
                    </label>
                    <input
                      type="time"
                      value={settings[item.timeKey]}
                      disabled={!settings[item.enabledKey]}
                      onChange={(e) => patch({ [item.timeKey]: e.target.value })}
                      className="font-mono-num px-2 py-1 border border-slate-200 rounded-md text-slate-800 disabled:opacity-40"
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Section 3: Native Lock-Screen Calendar Alarms (.ics) */}
          <section className="bg-teal-50/70 border border-teal-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-teal-950">
                Uygulama Kapalıyken Bile Kesin Telefon Bildirimi (iPhone &amp; Android)
              </h3>
              <p className="text-xs text-teal-900/80 leading-relaxed">
                Web bildirimleri uygulama açık/arka planda hazır olduğunda çalışır. Telefon tamamen kilitliyken bile %100 kesin alarm almak için yukarıdaki saatleri tek tıkla telefon takviminize (.ics) aktarabilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadRemindersIcs(settings);
                onNotify('fitplan15-hatirlaticilar.ics indirildi. Dosyayı açıp takvime ekleyebilirsiniz.');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Takvim Alarmlarını İndir (.ics)
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

export function PWAInstallSidebarControl({
  onOpenModal,
}: {
  onOpenModal: () => void;
}) {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  return (
    <div className="space-y-2">
      {!isInstalled && isInstallable && (
        <button
          type="button"
          onClick={() => void install()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Uygulamayı Kur
        </button>
      )}
      <button
        type="button"
        onClick={onOpenModal}
        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-lg transition-colors"
      >
        <Bell className="w-3.5 h-3.5 text-teal-700" />
        Bildirimler &amp; Mobil Kurulum
      </button>
    </div>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Çevrimdışı Mod — Önbellekteki veriler kullanılıyor
    </div>
  );
}
