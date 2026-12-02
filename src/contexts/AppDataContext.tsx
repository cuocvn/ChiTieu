import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { useEntries } from '../hooks/useEntries';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useProfile } from '../hooks/useProfile';
import {
  isSoundFeedbackEnabled,
  playSaveSuccessFeedback,
  setSoundFeedbackEnabled,
} from '../lib/feedback';
import {
  BIRTH_YEAR_MAX,
  BIRTH_YEAR_MIN,
  computeHealthMetrics,
  type HealthMetrics,
  type HealthProfileInput,
} from '../lib/health';
import { formatVnd, type EntryStatus, type ExpenseCategory } from '../lib/parser';
import { savePersonalInfo, type UserPersonalInfo } from '../lib/userProfile';
import { saveUserPreferences, type UserPreferences } from '../services/budget';
import {
  addEntry,
  computeMonthKey,
  deleteEntriesByIds,
  deleteEntry,
  updateEntry,
  type EntriesSnapshotMeta,
  type FoodEntry,
  type UpdateEntryInput,
} from '../services/entryService';
import { saveHealthProfile, type HealthProfileRecord } from '../services/health';

export interface QuickEntrySaveInput {
  name: string;
  amount: number;
  eatenAt: Date;
  status: EntryStatus;
  category: ExpenseCategory;
  calories: number;
}

export interface AppDataContextValue {
  last7DaysEntries: FoodEntry[];
  monthEntries: FoodEntry[];
  plannedEntries: FoodEntry[];
  allUniqueEntries: FoodEntry[];
  todayEatenEntries: FoodEntry[];
  todayPlannedEntries: FoodEntry[];
  last7DaysTotal: number;
  monthTotal: number;
  plannedTotal: number;
  todayTotal: number;
  todayCount: number;
  todayCalories: number;
  loading: boolean;
  isOnline: boolean;
  snapshotMeta: EntriesSnapshotMeta;
  dataError: string | null;
  clearDataError: () => void;
  deletingId: string | null;
  preferences: UserPreferences;
  soundEnabled: boolean;
  healthProfile: HealthProfileRecord | null;
  bmiMetrics: HealthMetrics | null;
  personalInfo: UserPersonalInfo;
  saveQuickEntry: (payload: QuickEntrySaveInput) => Promise<void>;
  saveQuickEntries: (payloads: QuickEntrySaveInput[]) => Promise<void>;
  saveEditedEntry: (entryId: string, patch: UpdateEntryInput) => Promise<void>;
  deleteSingleEntry: (entryId: string) => Promise<void>;
  deleteDayEntries: (entryIds: string[], label: string) => Promise<void>;
  updateMonthlyBudget: (nextBudget: number) => Promise<void>;
  toggleReminder: (enabled: boolean) => Promise<void>;
  toggleSound: (enabled: boolean) => void;
  saveUserHealthProfile: (input: HealthProfileInput) => Promise<void>;
  saveUserPersonalInfo: (input: UserPersonalInfo) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function toLocalDayKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user, handleExpiredSession, updateDisplayName } = useAuth();
  const { showToast } = useToast();

  const {
    entries,
    loading: entriesLoading,
    error: entriesError,
    snapshotMeta,
  } = useEntries(user?.uid);

  const handleProfileError = useCallback(
    (err: Error) => {
      if (handleExpiredSession) {
        void handleExpiredSession(err);
      }
    },
    [handleExpiredSession],
  );

  const {
    healthProfile,
    bmiMetrics,
    personalInfo,
    preferences,
    setHealthProfile,
    setPersonalInfo,
  } = useProfile(user?.uid, user?.displayName ?? null, handleProfileError);

  const { isOnline } = useNetworkStatus(snapshotMeta);
  const wasOnlineRef = useRef(isOnline);

  const [mutationError, setMutationError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isSoundFeedbackEnabled());

  useEffect(() => {
    if (isOnline && !wasOnlineRef.current) {
      wasOnlineRef.current = true;
      showToast({ type: 'info', message: 'Đã có mạng trở lại — đang đồng bộ dữ liệu.' });
    } else if (!isOnline && wasOnlineRef.current) {
      wasOnlineRef.current = false;
      showToast({
        type: 'warning',
        message: 'Đang offline - Thay đổi sẽ đồng bộ khi có mạng.',
      });
    }
  }, [isOnline, showToast]);

  useEffect(() => {
    if (!entriesError) {
      setMutationError(null);
      return;
    }

    void (async () => {
      if (handleExpiredSession && (await handleExpiredSession(entriesError))) {
        showToast({
          type: 'error',
          message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        });
        return;
      }
      setMutationError(entriesError.message || 'Không thể tải dữ liệu từ Firestore.');
    })();
  }, [entriesError, handleExpiredSession, showToast]);

  const {
    last7DaysEntries,
    monthEntries,
    plannedEntries,
    todayEatenEntries,
    todayPlannedEntries,
    last7DaysTotal,
    monthTotal,
    plannedTotal,
    todayTotal,
    todayCount,
    todayCalories,
  } = useMemo(() => {
    const now = new Date();
    const currentMonthKey = computeMonthKey(now);
    const sevenDaysCutoff = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const todayKey = toLocalDayKey(now);

    const last7: FoodEntry[] = [];
    const month: FoodEntry[] = [];
    const planned: FoodEntry[] = [];
    const eatenToday: FoodEntry[] = [];
    const plannedToday: FoodEntry[] = [];

    let total7Days = 0;
    let totalMonth = 0;
    let totalPlanned = 0;
    let totalToday = 0;
    let caloriesToday = 0;

    for (const item of entries) {
      if (item.status === 'eaten') {
        if (item.eatenAt.getTime() >= sevenDaysCutoff) {
          last7.push(item);
          total7Days += item.amount;
        }
        if (item.monthKey === currentMonthKey) {
          month.push(item);
          totalMonth += item.amount;
        }
        if (toLocalDayKey(item.eatenAt) === todayKey) {
          eatenToday.push(item);
          totalToday += item.amount;
          caloriesToday += item.calories ?? 0;
        }
      } else {
        planned.push(item);
        totalPlanned += item.amount;
        if (toLocalDayKey(item.eatenAt) === todayKey) {
          plannedToday.push(item);
        }
      }
    }

    planned.sort((a, b) => a.eatenAt.getTime() - b.eatenAt.getTime());
    eatenToday.sort((a, b) => b.eatenAt.getTime() - a.eatenAt.getTime());
    plannedToday.sort((a, b) => a.eatenAt.getTime() - b.eatenAt.getTime());

    return {
      last7DaysEntries: last7,
      monthEntries: month,
      plannedEntries: planned,
      todayEatenEntries: eatenToday,
      todayPlannedEntries: plannedToday,
      last7DaysTotal: total7Days,
      monthTotal: totalMonth,
      plannedTotal: totalPlanned,
      todayTotal: totalToday,
      todayCount: eatenToday.length + plannedToday.length,
      todayCalories: caloriesToday,
    };
  }, [entries]);

  // Nhắc nhở 21:00 khi hôm nay chưa ghi món nào
  const checkDailyReminder = useCallback(() => {
    if (!preferences.reminderEnabled || entriesLoading || todayCount > 0) {
      return;
    }
    const now = new Date();
    if (now.getHours() < 21) {
      return;
    }
    const todayKey = toLocalDayKey(now);
    const remindedFlag = `appchitieu:reminded:${todayKey}`;
    try {
      if (window.localStorage?.getItem(remindedFlag) === '1') {
        return;
      }
      window.localStorage?.setItem(remindedFlag, '1');
    } catch {
      // Bỏ qua nếu private mode
    }

    const reminderBody = 'Hôm nay bạn chưa ghi món nào, quên không?';
    showToast({ type: 'warning', message: `🔔 Nhắc 21h: ${reminderBody}`, durationMs: 6500 });

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification('ĂnGìChiTiêu — Nhắc ghi chi tiêu', {
              body: reminderBody,
              icon: '/icons/icon-192.png',
            }),
          )
          .catch(() => {
            new Notification('ĂnGìChiTiêu', { body: reminderBody });
          });
      } else {
        new Notification('ĂnGìChiTiêu', { body: reminderBody });
      }
    }
  }, [entriesLoading, preferences.reminderEnabled, showToast, todayCount]);

  useEffect(() => {
    checkDailyReminder();
    const interval = window.setInterval(checkDailyReminder, 60_000);
    window.addEventListener('focus', checkDailyReminder);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkDailyReminder);
    };
  }, [checkDailyReminder]);

  const clearDataError = useCallback(() => setMutationError(null), []);

  const saveQuickEntry = useCallback(
    async (payload: QuickEntrySaveInput) => {
      if (!user?.uid) return;
      setMutationError(null);
      try {
        await addEntry(user.uid, {
          name: payload.name,
          amount: payload.amount,
          eatenAt: payload.eatenAt,
          status: payload.status,
          category: payload.category,
          calories: payload.calories,
        });
        playSaveSuccessFeedback();
        const isDifferentDay = toLocalDayKey(payload.eatenAt) !== toLocalDayKey(new Date());
        const suffix = isDifferentDay ? ' (lịch ngày khác — xem ở Thống kê)' : '';
        showToast({
          type: 'success',
          message: isOnline
            ? `Đã lưu "${payload.name}" (${formatVnd(payload.amount)})${suffix}`
            : `Đã lưu tạm offline "${payload.name}" (${formatVnd(payload.amount)})${suffix}`,
        });
      } catch (err) {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Không thể lưu chi tiêu.';
        showToast({ type: 'error', message });
        throw err;
      }
    },
    [handleExpiredSession, isOnline, showToast, user?.uid],
  );

  const saveQuickEntries = useCallback(
    async (payloads: QuickEntrySaveInput[]) => {
      if (!user?.uid || payloads.length === 0) return;
      setMutationError(null);
      try {
        for (const payload of payloads) {
          await addEntry(user.uid, {
            name: payload.name,
            amount: payload.amount,
            eatenAt: payload.eatenAt,
            status: payload.status,
            category: payload.category,
            calories: payload.calories,
          });
        }
        const totalAdded = payloads.reduce((sum, item) => sum + item.amount, 0);
        playSaveSuccessFeedback();
        showToast({
          type: 'success',
          message: isOnline
            ? `Đã lưu ${payloads.length} khoản (${formatVnd(totalAdded)})`
            : `Đã lưu tạm offline ${payloads.length} khoản (${formatVnd(totalAdded)})`,
        });
      } catch (err) {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Không thể lưu danh sách chi tiêu.';
        showToast({ type: 'error', message });
        throw err;
      }
    },
    [handleExpiredSession, isOnline, showToast, user?.uid],
  );

  const saveEditedEntry = useCallback(
    async (entryId: string, patch: UpdateEntryInput) => {
      if (!user?.uid) return;
      setMutationError(null);
      try {
        await updateEntry(user.uid, entryId, patch);
        showToast({ type: 'success', message: 'Đã cập nhật khoản chi tiêu.' });
      } catch (err) {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Không thể cập nhật khoản chi tiêu.';
        showToast({ type: 'error', message });
        throw err;
      }
    },
    [handleExpiredSession, showToast, user?.uid],
  );

  const restoreDeletedEntry = useCallback(
    async (entry: FoodEntry) => {
      if (!user?.uid) return;
      try {
        await addEntry(user.uid, {
          name: entry.name,
          amount: entry.amount,
          eatenAt: entry.eatenAt,
          status: entry.status,
          category: entry.category,
          calories: entry.calories,
          note: entry.note,
        });
        showToast({ type: 'success', message: `Đã khôi phục "${entry.name}".` });
      } catch {
        showToast({ type: 'error', message: `Không thể khôi phục "${entry.name}".` });
      }
    },
    [showToast, user?.uid],
  );

  const deleteSingleEntry = useCallback(
    async (entryId: string) => {
      if (!user?.uid) return;
      setMutationError(null);
      setDeletingId(entryId);
      const snapshot = entries.find((item) => item.id === entryId);
      try {
        await deleteEntry(user.uid, entryId);
        showToast({
          type: 'info',
          message: snapshot ? `Đã xoá "${snapshot.name}".` : 'Đã xoá khoản chi tiêu.',
          durationMs: 5000,
          ...(snapshot
            ? {
                actionLabel: 'Hoàn tác',
                onAction: () => restoreDeletedEntry(snapshot),
              }
            : {}),
        });
      } catch (err) {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Không thể xoá khoản chi tiêu.';
        setMutationError(message);
        showToast({ type: 'error', message });
        throw err;
      } finally {
        setDeletingId(null);
      }
    },
    [entries, handleExpiredSession, restoreDeletedEntry, showToast, user?.uid],
  );

  const deleteDayEntries = useCallback(
    async (entryIds: string[], label: string) => {
      if (!user?.uid || entryIds.length === 0) return;
      setMutationError(null);
      try {
        await deleteEntriesByIds(user.uid, entryIds);
        showToast({
          type: 'info',
          message: `Đã xoá ${entryIds.length} khoản của "${label}".`,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Không thể xoá chi tiêu trong ngày.';
        setMutationError(message);
        showToast({ type: 'error', message });
        throw err;
      }
    },
    [showToast, user?.uid],
  );

  const updateMonthlyBudget = useCallback(
    async (nextBudget: number) => {
      if (!user?.uid) return;
      await saveUserPreferences(user.uid, { monthlyBudget: nextBudget });
      showToast({ type: 'success', message: `Đã cập nhật hạn mức tháng: ${formatVnd(nextBudget)}` });
    },
    [showToast, user?.uid],
  );

  const toggleReminder = useCallback(
    async (enabled: boolean) => {
      if (!user?.uid) return;
      if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // Vẫn bật nhắc nhở in-app dù trình duyệt từ chối permission notification
        }
      }
      await saveUserPreferences(user.uid, { reminderEnabled: enabled });
      showToast({
        type: 'info',
        message: enabled
          ? 'Đã bật nhắc nhở 21:00 khi hôm nay chưa ghi món nào.'
          : 'Đã tắt nhắc nhở 21:00.',
      });
    },
    [showToast, user?.uid],
  );

  const toggleSound = useCallback((enabled: boolean) => {
    setSoundEnabled(enabled);
    setSoundFeedbackEnabled(enabled);
    if (enabled) {
      playSaveSuccessFeedback();
    }
  }, []);

  const saveUserHealthProfile = useCallback(
    async (input: HealthProfileInput) => {
      if (!user?.uid) return;
      try {
        const saved = await saveHealthProfile(user.uid, input);
        setHealthProfile(saved);
        const metrics = computeHealthMetrics(saved);
        playSaveSuccessFeedback();
        showToast({
          type: 'success',
          message: `Đã lưu hồ sơ sức khoẻ: BMI ${metrics.bmi} (${metrics.bmiCategory}) · ${metrics.tdee} kcal/ngày`,
        });
      } catch (err) {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Không thể lưu hồ sơ sức khoẻ.';
        showToast({ type: 'error', message });
        throw err;
      }
    },
    [handleExpiredSession, setHealthProfile, showToast, user?.uid],
  );

  const saveUserPersonalInfo = useCallback(
    async (input: UserPersonalInfo) => {
      if (!user?.uid) return;
      try {
        const cleanName = input.displayName.trim();
        if (updateDisplayName && cleanName !== (user.displayName ?? '')) {
          await updateDisplayName(cleanName);
        }
        const saved = await savePersonalInfo(user.uid, input);
        setPersonalInfo(saved);

        if (saved.birthDate && healthProfile) {
          const parsedYear = Number(saved.birthDate.slice(0, 4));
          if (
            parsedYear >= BIRTH_YEAR_MIN &&
            parsedYear <= BIRTH_YEAR_MAX &&
            parsedYear !== healthProfile.birthYear
          ) {
            const updatedHealth = await saveHealthProfile(user.uid, {
              gender: healthProfile.gender,
              heightCm: healthProfile.heightCm,
              weightKg: healthProfile.weightKg,
              birthYear: parsedYear,
              activityLevel: healthProfile.activityLevel,
            });
            setHealthProfile(updatedHealth);
          }
        }

        playSaveSuccessFeedback();
        showToast({ type: 'success', message: 'Đã cập nhật thông tin cá nhân.' });
      } catch (err) {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Không thể cập nhật thông tin cá nhân.';
        showToast({ type: 'error', message });
        throw err;
      }
    },
    [
      handleExpiredSession,
      healthProfile,
      setHealthProfile,
      setPersonalInfo,
      showToast,
      updateDisplayName,
      user?.displayName,
      user?.uid,
    ],
  );

  const value: AppDataContextValue = {
    last7DaysEntries,
    monthEntries,
    plannedEntries,
    allUniqueEntries: entries,
    todayEatenEntries,
    todayPlannedEntries,
    last7DaysTotal,
    monthTotal,
    plannedTotal,
    todayTotal,
    todayCount,
    todayCalories,
    loading: entriesLoading,
    isOnline,
    snapshotMeta,
    dataError: mutationError,
    clearDataError,
    deletingId,
    preferences,
    soundEnabled,
    healthProfile,
    bmiMetrics,
    personalInfo,
    saveQuickEntry,
    saveQuickEntries,
    saveEditedEntry,
    deleteSingleEntry,
    deleteDayEntries,
    updateMonthlyBudget,
    toggleReminder,
    toggleSound,
    saveUserHealthProfile,
    saveUserPersonalInfo,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData phải được dùng bên trong <AppDataProvider>.');
  }
  return ctx;
}
