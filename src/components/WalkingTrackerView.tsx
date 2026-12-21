import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Footprints,
  Play,
  Smartphone,
  Square,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WEEKLY_WALKING_SCHEDULE } from '../data/workouts';
import type { DailyLog, StepSource, UserProfile } from '../types';
import { estimateWalkingMetrics, parseHealthStepFile } from '../utils/healthSync';
import { formatFullDateTr } from './AgendaDrawer';

interface WalkingTrackerViewProps {
  profile: UserProfile;
  todayKey: string;
  activeDateKey: string;
  activeDayLog: DailyLog;
  todayPlanDay: number | null;
  allLogs: Record<string, DailyLog>;
  onJumpToToday: () => void;
  onUpdateSteps: (steps: number, source: StepSource, dateKey?: string) => void;
  onBulkImportSteps: (records: Record<string, number>) => void;
  onUpdateStepGoal: (goal: number) => void;
}

type PhoneTab = 'sensor' | 'shortcut' | 'import';

const SOURCE_LABELS: Record<StepSource, string> = {
  manual: 'Manuel Giriş',
  sensor: 'Telefon Adımsayar Sensörü',
  ios_health: 'Apple Sağlık / Kestirmeler',
  android_health: 'Android Health Connect',
  file_import: 'Sağlık Dosyası İçe Aktarma',
};

export function WalkingTrackerView({
  profile,
  todayKey,
  activeDateKey,
  activeDayLog,
  todayPlanDay,
  allLogs,
  onJumpToToday,
  onUpdateSteps,
  onBulkImportSteps,
  onUpdateStepGoal,
}: WalkingTrackerViewProps) {
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('sensor');
  const [manualInput, setManualInput] = useState(String(activeDayLog.steps));
  const [goalInput, setGoalInput] = useState(String(profile.dailyStepGoal));
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const isViewingToday = activeDateKey === todayKey;
  const activeDateLabel = formatFullDateTr(activeDateKey);
  const realTodaySteps = allLogs[todayKey]?.steps ?? 0;

  // Live DeviceMotion Pedometer State
  const [sensorActive, setSensorActive] = useState(false);
  const [sensorStepsSession, setSensorStepsSession] = useState(0);
  const [sensorStatus, setSensorStatus] = useState<string>(
    'Telefonunuzda başlattığınızda ivmeölçer sensörü gerçek yürüyüş adımlarınızı anlık sayar.',
  );
  const [liveMagnitude, setLiveMagnitude] = useState<number>(0);

  const lastStepTimestampRef = useRef<number>(0);
  const gravityRef = useRef<number>(9.81);
  const baseStepsAtStartRef = useRef<number>(realTodaySteps);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    setManualInput(String(activeDayLog.steps));
  }, [activeDayLog.steps, activeDateKey]);

  useEffect(() => {
    setGoalInput(String(profile.dailyStepGoal));
  }, [profile.dailyStepGoal]);

  // Real DeviceMotion Accelerometer Listener
  useEffect(() => {
    if (!sensorActive) return;

    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity ?? event.acceleration;
      if (!acc) return;
      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;
      const totalMag = Math.sqrt(x * x + y * y + z * z);

      // Low-pass filter to isolate gravity and compute dynamic linear delta
      gravityRef.current = 0.85 * gravityRef.current + 0.15 * totalMag;
      const linearPeak = Math.abs(totalMag - gravityRef.current);
      setLiveMagnitude(Math.round(linearPeak * 10) / 10);

      const now = Date.now();
      // Peak threshold tuned for human walking (~1.75 m/s^2 linear delta) with 340ms debounce
      if (linearPeak > 1.75 && now - lastStepTimestampRef.current > 340) {
        lastStepTimestampRef.current = now;
        setSensorStepsSession((prev) => {
          const next = prev + 1;
          onUpdateSteps(baseStepsAtStartRef.current + next, 'sensor');
          return next;
        });
      }
    };

    window.addEventListener('devicemotion', handleMotion);

    // Optional Screen Wake Lock on supported mobile browsers
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((lock) => {
          wakeLockRef.current = lock;
        })
        .catch(() => {
          // ignore if wake lock denied
        });
    }

    return () => {
      window.removeEventListener('devicemotion', handleMotion);
      if (wakeLockRef.current) {
        void wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    };
  }, [sensorActive, onUpdateSteps]);

  async function toggleSensor() {
    if (sensorActive) {
      setSensorActive(false);
      setSensorStatus(
        `Adımsayar durduruldu. Bu oturumda ${sensorStepsSession} adım kaydedildi.`,
      );
      return;
    }

    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      setSensorStatus(
        'Bu tarayıcıda hareket sensörü bulunamadı. Telefon tarayıcınızdan açın veya Apple Sağlık / Android senkronizasyonunu kullanın.',
      );
      return;
    }

    // iOS 13+ requires explicit user-gesture permission prompt
    const dm = DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof dm.requestPermission === 'function') {
      try {
        const res = await dm.requestPermission();
        if (res !== 'granted') {
          setSensorStatus(
            'Hareket sensörü izni reddedildi. iOS Ayarlar > Safari > Hareket ve Yön Erişimi bölümünü kontrol edin.',
          );
          return;
        }
      } catch {
        setSensorStatus('Sensör izni alınamadı. HTTPS üzerinden mobil tarayıcı ile deneyin.');
        return;
      }
    }

    baseStepsAtStartRef.current = realTodaySteps;
    setSensorStepsSession(0);
    setSensorActive(true);
    setSensorStatus(
      'Canlı adımsayar aktif. Telefonunuz cebinizde veya elinizde yürürken adımlarınız bugünün kaydına otomatik eklenir.',
    );
  }

  const metrics = useMemo(
    () => estimateWalkingMetrics(activeDayLog.steps, profile.weightKg, profile.heightCm),
    [activeDayLog.steps, profile.weightKg, profile.heightCm],
  );

  const progressPct = Math.min(
    100,
    Math.round((activeDayLog.steps / Math.max(1, profile.dailyStepGoal)) * 100),
  );
  const remainingSteps = Math.max(0, profile.dailyStepGoal - activeDayLog.steps);

  // Build 10-day chart data ending today
  const chartData = useMemo(() => {
    const result: { label: string; dateKey: string; steps: number }[] = [];
    const base = new Date(`${todayKey}T12:00:00`);
    for (let i = 9; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const label = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
      result.push({
        label,
        dateKey: key,
        steps: allLogs[key]?.steps ?? 0,
      });
    }
    return result;
  }, [allLogs, todayKey]);

  const currentOrigin =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const iosShortcutTemplate = `${currentOrigin}?steps=[ADIM_SAYISI]&source=ios_health`;
  const androidShortcutTemplate = `${currentOrigin}?steps={steps}&source=android_health`;

  async function copySyncUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // ignore
    }
  }

  async function handleHealthFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseHealthStepFile(file.name, text);
      const entries = Object.entries(parsed);
      if (entries.length === 0) {
        setImportFeedback(
          'Dosyada geçerli adım kaydı bulunamadı. Apple Health export.xml, Google Fit CSV veya JSON dosyası yükleyin.',
        );
        return;
      }
      onBulkImportSteps(parsed);
      const latest = entries.sort(([a], [b]) => b.localeCompare(a))[0];
      setImportFeedback(
        `${entries.length} günlük adım verisi başarıyla içe aktarıldı (En güncel: ${latest[0]} → ${latest[1].toLocaleString('tr-TR')} adım).`,
      );
    } catch {
      setImportFeedback('Dosya okunurken hata oluştu.');
    } finally {
      e.target.value = '';
    }
  }

  const todayWeekday = new Date(`${todayKey}T12:00:00`).getDay();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            Günlük Hareket ve Telefon Adım Entegrasyonu
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Yürüyüş Hedefleri ve Adım Takibi
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            PDF programındaki günlük 10.000 adım hedefini takip edin; telefonunuzun hareket sensörü, Apple Sağlık Kestirmeleri veya sağlık verisi dışa aktarımıyla adımlarınızı doğrudan siteye bağlayın.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span>
            Kayıt günü:{' '}
            <strong className="text-slate-900">
              {profile.selectedDay}. Gün · {activeDateLabel}
              {isViewingToday ? ' (Bugün)' : ''}
            </strong>
          </span>
          {!isViewingToday && todayPlanDay && (
            <button
              type="button"
              onClick={onJumpToToday}
              className="font-medium text-teal-700 hover:underline"
            >
              Bugüne Dön
            </button>
          )}
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Kaynak:{' '}
            <strong className="font-medium text-slate-800">
              {SOURCE_LABELS[activeDayLog.stepSource]}
            </strong>
          </span>
        </div>
      </div>

      {/* Primary Step KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {isViewingToday ? 'Bugünkü Adım' : `${profile.selectedDay}. Gün Adımı`}
            </span>
            <Footprints className="w-4 h-4 text-teal-700" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold font-mono-num text-slate-900">
              {activeDayLog.steps.toLocaleString('tr-TR')}
            </span>
            <span className="text-xs font-mono-num text-slate-400">
              / {profile.dailyStepGoal.toLocaleString('tr-TR')}
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  progressPct >= 100 ? 'bg-emerald-600' : 'bg-teal-700'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">
              {remainingSteps === 0
                ? 'Günlük yürüyüş hedefine ulaşıldı'
                : `Hedefe ${remainingSteps.toLocaleString('tr-TR')} adım kaldı (%${progressPct})`}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">Tahmini Mesafe</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold font-mono-num text-slate-900">
              {metrics.distanceKm.toFixed(2)}
            </span>
            <span className="text-sm text-slate-500">km</span>
          </div>
          <p className="text-xs text-slate-500">
            {profile.heightCm} cm boya göre adım uzunluğu hesabı
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">Yakılan Yürüyüş Kalorisi</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold font-mono-num text-emerald-700">
              {metrics.caloriesBurned}
            </span>
            <span className="text-sm text-slate-500">kcal</span>
          </div>
          <p className="text-xs text-slate-500">
            {profile.weightKg} kg vücut ağırlığı · Kalori hesabına otomatik yansır
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">Tahmini Süre</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold font-mono-num text-slate-900">
              {metrics.durationMin}
            </span>
            <span className="text-sm text-slate-500">dk</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <label className="text-xs text-slate-500 flex items-center gap-1.5">
              Hedef:
              <input
                type="number"
                min={1000}
                max={50000}
                step={500}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                onBlur={() => {
                  const n = Number(goalInput);
                  if (Number.isFinite(n) && n >= 1000 && n <= 50000) {
                    onUpdateStepGoal(n);
                  }
                }}
                className="w-20 px-2 py-0.5 text-xs font-mono-num border border-slate-200 rounded bg-slate-50 text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Phone Integration & Quick Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 cols: Real Phone Integration Hub */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Telefon Adım Entegrasyonu
                </h2>
              </div>

              <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start">
                {(
                  [
                    ['sensor', 'Canlı Sensör'],
                    ['shortcut', 'iOS / Android'],
                    ['import', 'Dosya Yükle'],
                  ] as [PhoneTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPhoneTab(key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      phoneTab === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {phoneTab === 'sensor' && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Telefon tarayıcınızdan bu sayfayı açıp canlı adımsayarı başlattığınızda, cihazınızın ivmeölçer sensörü (DeviceMotion) yürüyüş adımlarınızı gerçek zamanlı olarak algılar ve günlük hedefinizle senkronize eder.
                </p>

                <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">Bu Yürüyüş Oturumu</p>
                    <p className="text-2xl font-semibold font-mono-num text-slate-900 mt-1">
                      +{sensorStepsSession} adım
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Sensör İvme Seviyesi</p>
                    <p className="text-2xl font-semibold font-mono-num text-slate-900 mt-1">
                      {liveMagnitude.toFixed(1)} <span className="text-xs font-normal text-slate-400">m/s²</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleSensor}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      sensorActive
                        ? 'bg-rose-700 hover:bg-rose-800 text-white'
                        : 'bg-teal-700 hover:bg-teal-800 text-white'
                    }`}
                  >
                    {sensorActive ? (
                      <>
                        <Square className="w-4 h-4" />
                        Adımsayarı Durdur
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        Telefon Sensörünü Başlat
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs text-slate-500">{sensorStatus}</p>
              </div>
            )}

            {phoneTab === 'shortcut' && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  iPhone’daki <strong>Apple Sağlık</strong> veya Android’deki <strong>Health Connect</strong> uygulamasının gün boyu arka planda saydığı gerçek adımları tek dokunuşla bu siteye aktarabilirsiniz. Site açıldığında URL’deki adım sayısını otomatik okuyup buluta kaydeder.
                </p>

                <div className="space-y-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <p className="font-semibold text-slate-900">
                    iPhone (Apple Sağlık + Kestirmeler) Kurulumu — 30 Saniye
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 leading-relaxed">
                    <li>iPhone’da <strong>Kestirmeler (Shortcuts)</strong> uygulamasını açın ve yeni kestirme oluşturun.</li>
                    <li><strong>Sağlık Örneklerini Bul</strong> eylemini ekleyin: Tür = <em>Adımlar</em>, Başlangıç Tarihi = <em>Bugün</em>.</li>
                    <li><strong>İstatistikleri Hesapla → Toplam</strong> eylemini ekleyin.</li>
                    <li><strong>URL’yi Aç</strong> eylemini ekleyip aşağıdaki bağlantıyı yapıştırın (<code>[ADIM_SAYISI]</code> yerine Toplam değişkenini seçin):</li>
                  </ol>

                  <div className="flex items-center gap-2 pt-1">
                    <code className="flex-1 text-[11px] font-mono-num bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-800 truncate">
                      {iosShortcutTemplate}
                    </code>
                    <button
                      type="button"
                      onClick={() => copySyncUrl(iosShortcutTemplate)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 rounded text-slate-700 shrink-0"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedUrl ? 'Kopyalandı' : 'Kopyala'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <p className="font-semibold text-slate-900">
                    Android (Health Connect + MacroDroid / Tasker)
                  </p>
                  <p>
                    MacroDroid veya Tasker’da günlük adım değişkenini şu bağlantıyla açtırın:{' '}
                    <code className="font-mono-num text-slate-800 break-all">
                      {androidShortcutTemplate}
                    </code>
                  </p>
                </div>
              </div>
            )}

            {phoneTab === 'import' && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Telefonunuzdaki <strong>Apple Sağlık</strong> (<code>export.xml</code>), <strong>Google Fit</strong> (<code>Daily activity metrics.csv</code>) veya <strong>Samsung Health</strong> dışa aktarım dosyalarını yükleyerek tüm geçmiş yürüyüş kayıtlarınızı topluca aktarabilirsiniz.
                </p>

                <label className="flex flex-col items-center justify-center gap-2 p-6 border border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors text-center">
                  <Upload className="w-5 h-5 text-teal-700" />
                  <span className="text-sm font-medium text-slate-800">
                    Sağlık Dosyası Seç (.xml, .csv veya .json)
                  </span>
                  <span className="text-xs text-slate-500">
                    Dosyalar yalnızca tarayıcınızda işlenir; hiçbir ham sağlık dosyası sunucuya yüklenmez.
                  </span>
                  <input
                    type="file"
                    accept=".xml,.csv,.json"
                    onChange={handleHealthFileChange}
                    className="sr-only"
                  />
                </label>

                {importFeedback && (
                  <p className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-3">
                    {importFeedback}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right 5 cols: Quick Step Input & Manual Adjustment */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Hızlı Adım Güncelleme
              </h2>
            </div>

            <p className="text-sm text-slate-600">
              Telefonunuzdaki saat veya sağlık uygulamasında gördüğünüz adımı doğrudan yazın veya yürüyüş sonrası hızlı ekleyin.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(manualInput);
                if (Number.isFinite(val) && val >= 0 && val <= 100000) {
                  onUpdateSteps(Math.round(val), 'manual');
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="number"
                min={0}
                max={100000}
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                aria-label="Bugünkü toplam adım sayısı"
                className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Kaydet
              </button>
            </form>

            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-500">Hızlı Ekle</span>
              <div className="grid grid-cols-3 gap-2">
                {[500, 1000, 2500].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => onUpdateSteps(activeDayLog.steps + inc, 'manual', activeDateKey)}
                    className="py-2 px-3 text-xs font-mono-num font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    +{inc.toLocaleString('tr-TR')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
            <strong>PDF İpucu:</strong> 2–3 hafta içinde kilo kaybı durursa porsiyonları küçültmek yerine günlük adım sayınızı artırmayı deneyin.
          </div>
        </section>
      </div>

      {/* 10-Day Step History Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Son 10 Günlük Adım Grafiği
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kesikli çizgi günlük {profile.dailyStepGoal.toLocaleString('tr-TR')} adım hedefinizi gösterir
            </p>
          </div>
          <span className="text-xs font-mono-num text-slate-600">
            10 Gün Ort:{' '}
            {Math.round(
              chartData.reduce((s, d) => s + d.steps, 0) / chartData.length,
            ).toLocaleString('tr-TR')}{' '}
            adım
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value) => [
                  `${Number(value).toLocaleString('tr-TR')} adım`,
                  'Adım',
                ]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e2e8f0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine
                y={profile.dailyStepGoal}
                stroke="#0f766e"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Bar dataKey="steps" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Weekly Walking & Activity Schedule from PDF Page 27 */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Haftalık Örnek Yürüyüş ve Hareket Programı (PDF)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Haftada 3 gün direnç antrenmanı + 10.000 adım düzeni (Pazar aktif dinlenme)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Gün</th>
                <th className="py-3 px-3">Plan</th>
                <th className="py-3 pl-3 pr-5 text-right">Adım Hedefi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {WEEKLY_WALKING_SCHEDULE.map((row) => {
                const isToday = row.dayIndex === todayWeekday;
                return (
                  <tr
                    key={row.day}
                    className={isToday ? 'bg-teal-50/50' : 'hover:bg-slate-50/60'}
                  >
                    <td className="py-3 pl-5 pr-3 font-medium text-slate-900 whitespace-nowrap">
                      {row.day}
                      {isToday && (
                        <span className="ml-2 text-xs font-medium text-teal-700">
                          · Bugün
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{row.plan}</td>
                    <td className="py-3 pl-3 pr-5 text-right font-mono-num font-medium text-slate-900 whitespace-nowrap">
                      {row.stepTarget.toLocaleString('tr-TR')} adım
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
