import { doc, onSnapshot, setDoc, type Firestore, type Unsubscribe } from 'firebase/firestore';
import { db } from '../lib/firebase';

export const DEFAULT_MONTHLY_BUDGET = 3_000_000;

export interface UserPreferences {
  monthlyBudget: number;
  reminderEnabled: boolean;
}

export interface DailyAllowanceSummary {
  monthlyBudget: number;
  daysInMonth: number;
  dailyLimit: number;
  todayTotal: number;
  todayRemaining: number;
  monthTotal: number;
  monthRemaining: number;
  monthPercent: number;
  status: 'ok' | 'warning' | 'danger';
}

function getStorageKey(uid: string): string {
  return `appchitieu:prefs:${uid}`;
}

export function readCachedPreferences(uid: string): UserPreferences {
  if (typeof window === 'undefined' || !window.localStorage || !uid) {
    return { monthlyBudget: DEFAULT_MONTHLY_BUDGET, reminderEnabled: false };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return { monthlyBudget: DEFAULT_MONTHLY_BUDGET, reminderEnabled: false };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      monthlyBudget:
        typeof parsed.monthlyBudget === 'number' && parsed.monthlyBudget > 0
          ? Math.round(parsed.monthlyBudget)
          : DEFAULT_MONTHLY_BUDGET,
      reminderEnabled: Boolean(parsed.reminderEnabled),
    };
  } catch {
    return { monthlyBudget: DEFAULT_MONTHLY_BUDGET, reminderEnabled: false };
  }
}

function writeCachedPreferences(uid: string, prefs: UserPreferences): void {
  if (typeof window === 'undefined' || !window.localStorage || !uid) {
    return;
  }
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(prefs));
  } catch {
    // Bỏ qua nếu private storage đầy
  }
}

export function computeDailyAllowanceSummary(
  monthlyBudget: number,
  monthTotal: number,
  todayTotal: number,
  now: Date = new Date(),
): DailyAllowanceSummary {
  const safeBudget =
    Number.isFinite(monthlyBudget) && monthlyBudget > 0
      ? Math.round(monthlyBudget)
      : DEFAULT_MONTHLY_BUDGET;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyLimit = Math.round(safeBudget / daysInMonth);
  const todayRemaining = dailyLimit - Math.round(todayTotal);
  const monthRemaining = safeBudget - Math.round(monthTotal);
  const monthPercent = Math.round((monthTotal / safeBudget) * 100);

  let status: DailyAllowanceSummary['status'] = 'ok';
  if (monthPercent > 100) {
    status = 'danger';
  } else if (monthPercent >= 80) {
    status = 'warning';
  }

  return {
    monthlyBudget: safeBudget,
    daysInMonth,
    dailyLimit,
    todayTotal: Math.round(todayTotal),
    todayRemaining,
    monthTotal: Math.round(monthTotal),
    monthRemaining,
    monthPercent,
    status,
  };
}

export function subscribeUserPreferences(
  uid: string,
  onData: (prefs: UserPreferences) => void,
  firestore: Firestore | null = db,
): Unsubscribe {
  const initial = readCachedPreferences(uid);
  onData(initial);

  if (!firestore || !uid) {
    return () => {};
  }

  const userRef = doc(firestore, 'users', uid);
  return onSnapshot(
    userRef,
    (snapshot) => {
      const data = snapshot.data() as Record<string, unknown> | undefined;
      const cached = readCachedPreferences(uid);
      const monthlyBudget =
        typeof data?.monthlyBudget === 'number' && data.monthlyBudget > 0
          ? Math.round(data.monthlyBudget)
          : cached.monthlyBudget;
      const reminderEnabled =
        typeof data?.reminderEnabled === 'boolean'
          ? data.reminderEnabled
          : cached.reminderEnabled;

      const merged: UserPreferences = { monthlyBudget, reminderEnabled };
      writeCachedPreferences(uid, merged);
      onData(merged);
    },
    () => {
      // Nếu lỗi mạng/rules tạm thời, vẫn dùng cache local
    },
  );
}

export async function saveUserPreferences(
  uid: string,
  patch: Partial<UserPreferences>,
  firestore: Firestore | null = db,
): Promise<void> {
  const current = readCachedPreferences(uid);
  const next: UserPreferences = {
    monthlyBudget:
      patch.monthlyBudget !== undefined
        ? Math.max(1000, Math.round(patch.monthlyBudget))
        : current.monthlyBudget,
    reminderEnabled:
      patch.reminderEnabled !== undefined ? patch.reminderEnabled : current.reminderEnabled,
  };
  writeCachedPreferences(uid, next);

  if (!firestore || !uid) return;

  const userRef = doc(firestore, 'users', uid);
  const writePromise = setDoc(
    userRef,
    {
      ...(patch.monthlyBudget !== undefined ? { monthlyBudget: next.monthlyBudget } : {}),
      ...(patch.reminderEnabled !== undefined ? { reminderEnabled: next.reminderEnabled } : {}),
    },
    { merge: true },
  );

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    writePromise.catch(() => {});
    return;
  }

  await writePromise;
}
