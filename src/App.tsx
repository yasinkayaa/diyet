import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Bell,
  Calculator,
  CalendarDays,
  Dumbbell,
  Footprints,
  LogIn,
  LogOut,
  ShoppingCart,
} from 'lucide-react';
import {
  AgendaDrawer,
  formatFullDateTr,
  formatHeaderDateLong,
  formatHeaderDateShort,
  getDateKeyForPlanDay,
  getPlanDayForDate,
  loadProgramStartDate,
  saveProgramStartDate,
} from './components/AgendaDrawer';
import { AuthModal } from './components/AuthModal';
import { CalorieCalculatorView } from './components/CalorieCalculatorView';
import { MarketListView } from './components/MarketListView';
import { MealPlanView } from './components/MealPlanView';
import {
  MobileAppAndRemindersModal,
  OfflineBanner,
  PWAInstallSidebarControl,
} from './components/MobileAppAndRemindersModal';
import { WalkingTrackerView } from './components/WalkingTrackerView';
import { WorkoutPlanView } from './components/WorkoutPlanView';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  createEmptyDailyLog,
  loadCloudUserData,
  loadLocalState,
  saveCloudDailyLog,
  saveCloudPantryCheck,
  saveCloudProfile,
  saveLocalLogs,
  saveLocalPantry,
  saveLocalProfile,
} from './services/storageService';
import type {
  DailyLog,
  ExtraFoodItem,
  MealSlot,
  PantryCheck,
  PlanId,
  StepSource,
  UserProfile,
  WorkoutCode,
} from './types';
import { parseUrlStepSync } from './utils/healthSync';
import {
  dispatchSystemNotification,
  evaluateDueReminders,
  loadReminderSettings,
  saveReminderSettings,
  type ReminderSettings,
} from './utils/reminders';
import { syncPushSettingsToCloud } from './utils/webPush';

type ActiveSection = 'meals' | 'market' | 'walking' | 'calculator' | 'workout';

const NAV_ITEMS: {
  id: ActiveSection;
  label: string;
  shortLabel: string;
  icon: typeof CalendarDays;
}[] = [
  { id: 'meals', label: 'Beslenme Planı', shortLabel: 'Menü', icon: CalendarDays },
  { id: 'market', label: 'Market & Fiyatlar', shortLabel: 'Market', icon: ShoppingCart },
  { id: 'walking', label: 'Yürüyüş & Adım', shortLabel: 'Adım', icon: Footprints },
  { id: 'calculator', label: 'Kalori Hesaplayıcı', shortLabel: 'Kalori', icon: Calculator },
  { id: 'workout', label: 'Direnç Antrenmanı', shortLabel: 'Antrenman', icon: Dumbbell },
];

export default function App() {
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const todayKey = useMemo(() => {
    const y = nowDate.getFullYear();
    const m = String(nowDate.getMonth() + 1).padStart(2, '0');
    const d = String(nowDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [nowDate]);
  const initialLocal = useMemo(() => loadLocalState(), []);

  const [section, setSection] = useState<ActiveSection>('meals');
  const [marketJumpDay, setMarketJumpDay] = useState<number | null>(null);
  const [workoutJumpCode, setWorkoutJumpCode] = useState<'A' | 'B' | 'C' | null>(null);
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [remindersModalOpen, setRemindersModalOpen] = useState(false);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    loadReminderSettings(),
  );
  const [programStartDate, setProgramStartDate] = useState<string | null>(() =>
    loadProgramStartDate(),
  );
  const [profile, setProfile] = useState<UserProfile>(initialLocal.profile);
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>(
    initialLocal.dailyLogs,
  );
  const [pantry, setPantry] = useState<Record<string, PantryCheck>>(initialLocal.pantry);

  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Keep current date fresh across midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = new Date();
      setNowDate((prev) =>
        prev.getDate() === next.getDate() &&
        prev.getMonth() === next.getMonth() &&
        prev.getFullYear() === next.getFullYear()
          ? prev
          : next,
      );
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const todayPlanDayFromAgenda = useMemo(
    () => getPlanDayForDate(todayKey, programStartDate),
    [todayKey, programStartDate],
  );

  // Anchor start date so even before clicking "Start", each day (1..15) maps to a distinct calendar date
  const effectiveStartDate = programStartDate ?? todayKey;

  const selectedDayDateKey = useMemo(
    () => getDateKeyForPlanDay(profile.selectedDay, effectiveStartDate),
    [profile.selectedDay, effectiveStartDate],
  );

  const profileDebounceRef = useRef<number | null>(null);
  const stepSaveDebounceRef = useRef<number | null>(null);
  const lastAutoSyncedDateRef = useRef<string | null>(null);
  const profileRef = useRef<UserProfile>(profile);
  profileRef.current = profile;

  const todayLog: DailyLog = useMemo(() => {
    return (
      dailyLogs[todayKey] ??
      createEmptyDailyLog(
        todayKey,
        todayPlanDayFromAgenda ?? profile.selectedDay,
        profile.activePlan,
      )
    );
  }, [dailyLogs, todayKey, todayPlanDayFromAgenda, profile.selectedDay, profile.activePlan]);

  const activeDayLog: DailyLog = useMemo(() => {
    return (
      dailyLogs[selectedDayDateKey] ??
      createEmptyDailyLog(selectedDayDateKey, profile.selectedDay, profile.activePlan)
    );
  }, [dailyLogs, selectedDayDateKey, profile.selectedDay, profile.activePlan]);

  // Subscribe to Supabase auth session without running async DB queries inside the auth callback
  useEffect(() => {
    if (!supabase) return;

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Hydrate cloud data once per signed-in user after the session token is active
  const activeUserId = user?.id ?? null;
  useEffect(() => {
    if (!supabase || !activeUserId) return;

    let active = true;
    setSyncingCloud(true);

    void loadCloudUserData(activeUserId, profileRef.current)
      .then((cloud) => {
        if (!active) return;
        setProfile(cloud.profile);
        saveLocalProfile(cloud.profile);

        setDailyLogs((prev) => {
          const merged: Record<string, DailyLog> = { ...prev };
          for (const [dateKey, cloudLog] of Object.entries(cloud.dailyLogs)) {
            merged[dateKey] = {
              ...cloudLog,
              extraItems: prev[dateKey]?.extraItems ?? cloudLog.extraItems,
            };
          }
          saveLocalLogs(merged);
          return merged;
        });

        setPantry((prev) => {
          const merged = { ...prev, ...cloud.pantry };
          saveLocalPantry(merged);
          return merged;
        });
      })
      .catch((err: unknown) => {
        console.warn('Supabase cloud hydrate warning:', err);
        if (active) {
          const detail =
            err instanceof Error && err.message ? err.message : 'Bilinmeyen bağlantı hatası';
          setNotice(`Supabase eşitleme hatası: ${detail}. Yerel kayıt modu aktif.`);
        }
      })
      .finally(() => {
        if (active) setSyncingCloud(false);
      });

    return () => {
      active = false;
    };
  }, [activeUserId]);

  // Persist profile changes (local immediately, cloud debounced >= 1s)
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setProfile((prev) => {
        const next: UserProfile = {
          ...prev,
          ...patch,
          uid: user?.id ?? prev.uid,
        };
        saveLocalProfile(next);

        if (user && supabase) {
          if (profileDebounceRef.current) {
            window.clearTimeout(profileDebounceRef.current);
          }
          profileDebounceRef.current = window.setTimeout(() => {
            void saveCloudProfile(user.id, next).catch((err) =>
              console.warn('Cloud profile save warning:', err),
            );
          }, 1000);
        }
        return next;
      });
    },
    [user],
  );

  // Auto-sync selectedDay to today's active plan day once per calendar day when program has started
  useEffect(() => {
    if (!programStartDate || !todayPlanDayFromAgenda) return;
    if (lastAutoSyncedDateRef.current === todayKey) return;
    lastAutoSyncedDateRef.current = todayKey;
    if (profileRef.current.selectedDay !== todayPlanDayFromAgenda) {
      updateProfile({ selectedDay: todayPlanDayFromAgenda });
    }
  }, [programStartDate, todayPlanDayFromAgenda, todayKey, updateProfile]);

  const handleStartProgram = useCallback(
    (startDateKey: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDateKey)) return;
      setProgramStartDate(startDateKey);
      saveProgramStartDate(startDateKey);
      const dayForToday = getPlanDayForDate(todayKey, startDateKey);
      const nextDay = dayForToday ?? 1;
      lastAutoSyncedDateRef.current = todayKey;
      updateProfile({ selectedDay: nextDay });
      setNotice(
        dayForToday
          ? `Beslenme planı ${formatFullDateTr(startDateKey)} tarihinden başlatıldı. Bugün ${dayForToday}. Gündesiniz; tüm kayıtlar gün bazlı saklanır.`
          : `Beslenme planı ${formatFullDateTr(startDateKey)} tarihinden başlatıldı (1. Gün). Tüm kayıtlar ilgili güne kaydedilir.`,
      );
    },
    [todayKey, updateProfile],
  );

  const handleResetProgramStart = useCallback(() => {
    setProgramStartDate(null);
    saveProgramStartDate(null);
    lastAutoSyncedDateRef.current = null;
    updateProfile({ selectedDay: 1 });
    setNotice('Program başlangıç tarihi sıfırlandı. İstediğiniz tarihten yeniden başlatabilirsiniz.');
  }, [updateProfile]);

  const handleJumpToToday = useCallback(() => {
    if (todayPlanDayFromAgenda) {
      updateProfile({ selectedDay: todayPlanDayFromAgenda });
    }
  }, [todayPlanDayFromAgenda, updateProfile]);

  // Persist daily log updates
  const mutateDailyLog = useCallback(
    (
      targetDateKey: string,
      updater: (current: DailyLog) => DailyLog,
      debounceCloud = false,
    ) => {
      setDailyLogs((prev) => {
        const inferredDay =
          getPlanDayForDate(targetDateKey, effectiveStartDate) ?? profile.selectedDay;
        const current =
          prev[targetDateKey] ??
          createEmptyDailyLog(targetDateKey, inferredDay, profile.activePlan);
        const nextLog = updater(current);
        const nextAll = { ...prev, [targetDateKey]: nextLog };
        saveLocalLogs(nextAll);

        if (user && supabase) {
          if (debounceCloud) {
            if (stepSaveDebounceRef.current) {
              window.clearTimeout(stepSaveDebounceRef.current);
            }
            stepSaveDebounceRef.current = window.setTimeout(() => {
              void saveCloudDailyLog(user.id, nextLog).catch((err) =>
                console.warn('Cloud log save warning:', err),
              );
            }, 1200);
          } else {
            void saveCloudDailyLog(user.id, nextLog).catch((err) =>
              console.warn('Cloud log save warning:', err),
            );
          }
        }
        return nextAll;
      });
    },
    [effectiveStartDate, profile.selectedDay, profile.activePlan, user],
  );

  // Check URL deep-link phone sync (?steps=8420&source=ios_health) once on boot
  useEffect(() => {
    const syncParams = parseUrlStepSync(window.location.search);
    if (!syncParams) return;

    const targetDate = syncParams.dateKey ?? todayKey;
    mutateDailyLog(targetDate, (curr) => ({
      ...curr,
      steps: syncParams.steps,
      stepSource: syncParams.source,
    }));
    setSection('walking');
    setNotice(
      `Telefonunuzdan ${syncParams.steps.toLocaleString('tr-TR')} adım başarıyla senkronize edildi.`,
    );

    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, '', cleanUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleMeal = useCallback(
    (slot: MealSlot) => {
      mutateDailyLog(selectedDayDateKey, (curr) => {
        const isSamePlan = curr.planId === profile.activePlan;
        const baseMeals = isSamePlan ? curr.completedMeals : [];
        const exists = baseMeals.includes(slot);
        const completedMeals = exists
          ? baseMeals.filter((m) => m !== slot)
          : [...baseMeals, slot];
        return {
          ...curr,
          planDay: profile.selectedDay,
          planId: profile.activePlan,
          completedMeals,
        };
      });
    },
    [mutateDailyLog, selectedDayDateKey, profile.selectedDay, profile.activePlan],
  );

  const handleUpdateWater = useCallback(
    (liters: number) => {
      mutateDailyLog(selectedDayDateKey, (curr) => ({
        ...curr,
        planDay: profile.selectedDay,
        planId: profile.activePlan,
        waterLiters: Math.round(Math.max(0, Math.min(10, liters)) * 100) / 100,
      }));
    },
    [mutateDailyLog, selectedDayDateKey, profile.selectedDay, profile.activePlan],
  );

  const handleUpdateSteps = useCallback(
    (steps: number, source: StepSource, explicitDateKey?: string) => {
      const targetDate = explicitDateKey ?? (source === 'sensor' ? todayKey : selectedDayDateKey);
      const clamped = Math.max(0, Math.min(100000, Math.round(steps)));
      mutateDailyLog(
        targetDate,
        (curr) => ({
          ...curr,
          steps: clamped,
          stepSource: source,
        }),
        source === 'sensor',
      );
    },
    [mutateDailyLog, todayKey, selectedDayDateKey],
  );

  const handleBulkImportSteps = useCallback(
    (records: Record<string, number>) => {
      const entries = Object.entries(records)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 30);

      setDailyLogs((prev) => {
        const nextAll = { ...prev };
        for (const [dateKey, steps] of entries) {
          const curr =
            nextAll[dateKey] ??
            createEmptyDailyLog(dateKey, profile.selectedDay, profile.activePlan);
          const updated: DailyLog = {
            ...curr,
            steps: Math.max(0, Math.min(100000, Math.round(steps))),
            stepSource: 'file_import',
          };
          nextAll[dateKey] = updated;
          if (user && supabase) {
            void saveCloudDailyLog(user.id, updated).catch((err) =>
              console.warn('Cloud import save warning:', err),
            );
          }
        }
        saveLocalLogs(nextAll);
        return nextAll;
      });
    },
    [profile.selectedDay, profile.activePlan, user],
  );

  // Smart contextual reminder scheduler (checks every 60s and when app returns to foreground)
  const todayLogRef = useRef<DailyLog>(todayLog);
  todayLogRef.current = todayLog;
  useEffect(() => {
    const checkReminders = () => {
      const due = evaluateDueReminders(
        new Date(),
        todayKey,
        reminderSettings,
        todayLogRef.current,
        profileRef.current,
      );
      if (due.length === 0) return;

      for (const item of due) {
        void dispatchSystemNotification(item.title, item.body, `fitplan-${item.key}`);
      }
      setNotice(`${due[0].title}: ${due[0].body}`);
    };

    checkReminders();
    const intervalId = window.setInterval(checkReminders, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkReminders();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [todayKey, reminderSettings]);

  const handleAddExtraFood = useCallback(
    (name: string, kcal: number) => {
      const cleanKcal = Math.max(1, Math.min(3000, Math.round(kcal)));
      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes(),
      ).padStart(2, '0')}`;
      const newItem: ExtraFoodItem = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: name.trim().slice(0, 80) || 'Ek Yiyecek / İçecek',
        kcal: cleanKcal,
        timeLabel,
      };
      mutateDailyLog(selectedDayDateKey, (curr) => {
        const nextItems = [...(curr.extraItems ?? []), newItem];
        const nextTotal = Math.min(5000, curr.extraCalories + cleanKcal);
        return {
          ...curr,
          planDay: profile.selectedDay,
          planId: profile.activePlan,
          extraItems: nextItems,
          extraCalories: nextTotal,
        };
      });
    },
    [mutateDailyLog, selectedDayDateKey, profile.selectedDay, profile.activePlan],
  );

  const handleRemoveExtraFood = useCallback(
    (itemId: string) => {
      mutateDailyLog(selectedDayDateKey, (curr) => {
        const existing = curr.extraItems ?? [];
        const target = existing.find((it) => it.id === itemId);
        const nextItems = existing.filter((it) => it.id !== itemId);
        const nextTotal = target
          ? Math.max(0, curr.extraCalories - target.kcal)
          : nextItems.reduce((sum, it) => sum + it.kcal, 0);
        return {
          ...curr,
          extraItems: nextItems,
          extraCalories: nextTotal,
        };
      });
    },
    [mutateDailyLog, selectedDayDateKey],
  );

  const handleClearExtraFoods = useCallback(() => {
    mutateDailyLog(selectedDayDateKey, (curr) => ({
      ...curr,
      extraItems: [],
      extraCalories: 0,
    }));
  }, [mutateDailyLog, selectedDayDateKey]);

  const handleToggleWorkoutComplete = useCallback(
    (code: WorkoutCode) => {
      mutateDailyLog(selectedDayDateKey, (curr) => {
        const alreadySame = curr.workoutCompleted && curr.workoutCode === code;
        return {
          ...curr,
          planDay: profile.selectedDay,
          planId: profile.activePlan,
          workoutCompleted: !alreadySame,
          workoutCode: alreadySame ? '' : code,
        };
      });
    },
    [mutateDailyLog, selectedDayDateKey, profile.selectedDay, profile.activePlan],
  );

  const mutatePantryItem = useCallback(
    (ingredientId: string, updater: (curr: PantryCheck) => PantryCheck) => {
      setPantry((prev) => {
        const curr: PantryCheck = prev[ingredientId] ?? {
          ingredientId,
          checked: false,
          customPriceBim: -1,
          customPriceA101: -1,
          customPriceSok: -1,
          customPriceMigros: -1,
        };
        const nextItem = updater(curr);
        const nextAll = { ...prev, [ingredientId]: nextItem };
        saveLocalPantry(nextAll);
        if (user && supabase) {
          void saveCloudPantryCheck(user.id, nextItem).catch((err) =>
            console.warn('Cloud pantry save warning:', err),
          );
        }
        return nextAll;
      });
    },
    [user],
  );

  const handleTogglePantryCheck = useCallback(
    (ingredientId: string) => {
      mutatePantryItem(ingredientId, (curr) => ({
        ...curr,
        checked: !curr.checked,
      }));
    },
    [mutatePantryItem],
  );

  const handleUpdateCustomPrices = useCallback(
    (
      ingredientId: string,
      prices: { bim: number; a101: number; sok: number; migros: number },
    ) => {
      mutatePantryItem(ingredientId, (curr) => ({
        ...curr,
        customPriceBim: prices.bim,
        customPriceA101: prices.a101,
        customPriceSok: prices.sok,
        customPriceMigros: prices.migros,
      }));
    },
    [mutatePantryItem],
  );

  const handleResetCustomPrices = useCallback(
    (ingredientId: string) => {
      mutatePantryItem(ingredientId, (curr) => ({
        ...curr,
        customPriceBim: -1,
        customPriceA101: -1,
        customPriceSok: -1,
        customPriceMigros: -1,
      }));
    },
    [mutatePantryItem],
  );

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setNotice('Çıkış yapıldı. Yerel kayıt modu aktif.');
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Left Sidebar (252px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setSection('meals')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            FitPlan 15
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Ana menü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMarketJumpDay(null);
                  setSection(item.id);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2 text-xs text-slate-500">
          <div className="flex items-center justify-between">
            <span>Bugünkü Adım</span>
            <span className="font-mono-num font-semibold text-slate-900">
              {todayLog.steps.toLocaleString('tr-TR')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Aktif Gün</span>
            <span className="font-mono-num font-semibold text-slate-900">
              {profile.selectedDay}. / 15. Gün
            </span>
          </div>
          <div className="pt-2">
            <PWAInstallSidebarControl onOpenModal={() => setRemindersModalOpen(true)} />
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-w-0">
        {/* Strict 3-Zone Single-Row Top Bar */}
        <header className="sticky top-0 z-10 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              FitPlan 15
            </span>
            <span className="hidden lg:inline text-sm text-slate-500 whitespace-nowrap shrink-0">
              FitPlan 15
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-slate-900 truncate">
              {activeNavMeta.label}
            </span>
          </div>

          {/* Center Zone: Live Current Date & Interactive Agenda Trigger */}
          <button
            type="button"
            onClick={() => setAgendaOpen(true)}
            aria-label="Güncel tarih ve 15 günlük ajandayı aç"
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 hover:border-teal-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarDays className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span className="hidden md:inline">{formatHeaderDateLong(nowDate)}</span>
            <span className="md:hidden">{formatHeaderDateShort(nowDate)}</span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline font-mono-num text-teal-700 font-semibold">
              {programStartDate
                ? todayPlanDayFromAgenda
                  ? `${todayPlanDayFromAgenda}. Gün`
                  : `${profile.selectedDay}. Gün`
                : 'Başlatılmadı'}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setRemindersModalOpen(true)}
              aria-label="Bildirimler ve mobil uygulama kurulumu"
              title="Bildirimler & Mobil Kurulum"
              className="lg:hidden p-2 text-slate-600 hover:text-teal-800 bg-white border border-slate-200 hover:bg-teal-50 rounded-lg transition-colors shrink-0"
            >
              <Bell className="w-4 h-4" />
            </button>

            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs text-slate-600 truncate max-w-[180px]">
                  {syncingCloud ? 'Eşitleniyor...' : user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Çıkış
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                {isSupabaseConfigured ? 'Giriş Yap' : 'Bulut Eşitle'}
              </button>
            )}
          </div>
        </header>

        {/* Optional Transient Notice */}
        {notice && (
          <div className="bg-teal-50 border-b border-teal-200 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4 text-xs text-teal-900">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Kapat
            </button>
          </div>
        )}

        {/* Active Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-8 py-8 pb-24 lg:pb-12">
          {section === 'meals' && (
            <MealPlanView
              activePlan={profile.activePlan}
              selectedDay={profile.selectedDay}
              selectedDayDateKey={selectedDayDateKey}
              todayKey={todayKey}
              programStartDate={programStartDate}
              effectiveStartDate={effectiveStartDate}
              todayPlanDay={todayPlanDayFromAgenda}
              dayLog={activeDayLog}
              allLogs={dailyLogs}
              pantry={pantry}
              onSelectPlan={(plan: PlanId) => updateProfile({ activePlan: plan })}
              onSelectDay={(day: number) => updateProfile({ selectedDay: day })}
              onStartProgram={handleStartProgram}
              onResetProgramStart={handleResetProgramStart}
              onJumpToToday={handleJumpToToday}
              onToggleMeal={handleToggleMeal}
              onUpdateWater={handleUpdateWater}
              onAddExtraFood={handleAddExtraFood}
              onRemoveExtraFood={handleRemoveExtraFood}
              onClearExtraFoods={handleClearExtraFoods}
              onJumpToMarketForDay={(day) => {
                setMarketJumpDay(day);
                setSection('market');
              }}
            />
          )}

          {section === 'market' && (
            <MarketListView
              activePlan={profile.activePlan}
              selectedDay={profile.selectedDay}
              initialScopeDay={marketJumpDay}
              pantry={pantry}
              onTogglePantryCheck={handleTogglePantryCheck}
              onUpdateCustomPrices={handleUpdateCustomPrices}
              onResetCustomPrices={handleResetCustomPrices}
            />
          )}

          {section === 'walking' && (
            <WalkingTrackerView
              profile={profile}
              todayKey={todayKey}
              activeDateKey={selectedDayDateKey}
              activeDayLog={activeDayLog}
              todayPlanDay={todayPlanDayFromAgenda}
              allLogs={dailyLogs}
              onJumpToToday={handleJumpToToday}
              onUpdateSteps={handleUpdateSteps}
              onBulkImportSteps={handleBulkImportSteps}
              onUpdateStepGoal={(goal) => updateProfile({ dailyStepGoal: goal })}
            />
          )}

          {section === 'calculator' && (
            <CalorieCalculatorView
              profile={profile}
              todayKey={todayKey}
              activeDateKey={selectedDayDateKey}
              activeDayLog={activeDayLog}
              todayPlanDay={todayPlanDayFromAgenda}
              onJumpToToday={handleJumpToToday}
              onUpdateProfile={updateProfile}
              onAddExtraFood={handleAddExtraFood}
              onRemoveExtraFood={handleRemoveExtraFood}
              onClearExtraFoods={handleClearExtraFoods}
              onSelectPlan={(plan) => {
                updateProfile({ activePlan: plan });
                setNotice('Aktif beslenme menünüz güncellendi.');
              }}
            />
          )}

          {section === 'workout' && (
            <WorkoutPlanView
              selectedDay={profile.selectedDay}
              todayKey={todayKey}
              activeDateKey={selectedDayDateKey}
              activeDayLog={activeDayLog}
              todayPlanDay={todayPlanDayFromAgenda}
              initialSessionCode={workoutJumpCode}
              onJumpToToday={handleJumpToToday}
              onToggleWorkoutComplete={handleToggleWorkoutComplete}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Mobil menü"
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 grid grid-cols-5 z-20"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMarketJumpDay(null);
                setSection(item.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Interactive Monthly Agenda Drawer */}
      <AgendaDrawer
        open={agendaOpen}
        onClose={() => setAgendaOpen(false)}
        todayKey={todayKey}
        programStartDate={programStartDate}
        onStartProgram={handleStartProgram}
        activePlan={profile.activePlan}
        selectedPlanDay={profile.selectedDay}
        dailyLogs={dailyLogs}
        dailyStepGoal={profile.dailyStepGoal}
        onOpenPlanDay={(day) => {
          updateProfile({ selectedDay: day });
          setSection('meals');
        }}
        onOpenWorkout={(code) => {
          setWorkoutJumpCode(code);
          setSection('workout');
        }}
      />

      {/* Mobile App (PWA) & Smart Reminders Modal */}
      <MobileAppAndRemindersModal
        open={remindersModalOpen}
        onClose={() => setRemindersModalOpen(false)}
        userId={user?.id ?? null}
        onOpenAuth={() => setAuthModalOpen(true)}
        settings={reminderSettings}
        onUpdateSettings={(next) => {
          setReminderSettings(next);
          saveReminderSettings(next);
          if (user?.id) {
            void syncPushSettingsToCloud(user.id, next);
          }
        }}
        onNotify={(msg) => setNotice(msg)}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineBanner />

      {/* Supabase Auth & Setup Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccessNotice={(msg) => setNotice(msg)}
      />
    </div>
  );
}
