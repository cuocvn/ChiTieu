import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntriesSnapshotMeta, FoodEntry, NewEntryInput, UpdateEntryInput } from '../services/entries';

interface SubscriberRecord {
  uid: string;
  filterFn: (entry: FoodEntry) => boolean;
  sortDir: 'asc' | 'desc';
  onData: (items: FoodEntry[], meta: EntriesSnapshotMeta) => void;
  onError?: (err: Error) => void;
}

const {
  store,
  idCounter,
  subscribers,
  authState,
  idTokenListeners,
  signInWithEmailMock,
  getIdTokenMock,
  signOutMock,
} = vi.hoisted(() => ({
  store: [] as FoodEntry[],
  idCounter: { current: 0 },
  subscribers: new Set<SubscriberRecord>(),
  authState: { currentUser: null as User | null },
  idTokenListeners: new Set<(user: User | null) => void>(),
  signInWithEmailMock: vi.fn(),
  getIdTokenMock: vi.fn(),
  signOutMock: vi.fn(),
}));

function notifySubscribers() {
  for (const sub of subscribers) {
    const filtered = store
      .filter(sub.filterFn)
      .sort((a, b) =>
        sub.sortDir === 'asc'
          ? a.eatenAt.getTime() - b.eatenAt.getTime()
          : b.eatenAt.getTime() - a.eatenAt.getTime(),
      );
    sub.onData(filtered, { fromCache: false, hasPendingWrites: false });
  }
}

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 400, height: 210 }}>{children}</div>
    ),
  };
});

vi.mock('../lib/firebase', () => ({
  app: {},
  auth: {
    get currentUser() {
      return authState.currentUser;
    },
    languageCode: 'vi',
  },
  db: {},
  isFirebaseConfigured: true,
  missingFirebaseEnvVars: [],
  googleProvider: {},
  assertFirebaseReady: () => ({
    app: {},
    auth: {
      get currentUser() {
        return authState.currentUser;
      },
    },
    db: {},
  }),
}));

vi.mock('../lib/userProfile', async () => {
  const actual = await vi.importActual<typeof import('../lib/userProfile')>('../lib/userProfile');
  let personalState = { displayName: 'Hoàng Quốc', birthDate: null as string | null };
  return {
    ...actual,
    ensureUserDocument: vi.fn().mockResolvedValue(true),
    readCachedPersonalInfo: vi.fn(() => personalState),
    subscribePersonalInfo: (
      _uid: string,
      onData: (info: { displayName: string; birthDate: string | null }) => void,
    ) => {
      onData(personalState);
      return vi.fn();
    },
    savePersonalInfo: vi.fn(async (_uid: string, input: { displayName: string; birthDate: string | null }) => {
      personalState = { ...input };
      return personalState;
    }),
  };
});

vi.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: vi.fn() },
  RecaptchaVerifier: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  onIdTokenChanged: (_auth: unknown, cb: (user: User | null) => void) => {
    idTokenListeners.add(cb);
    cb(authState.currentUser);
    return () => idTokenListeners.delete(cb);
  },
  signInWithEmailAndPassword: signInWithEmailMock,
  createUserWithEmailAndPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signInWithPhoneNumber: vi.fn(),
  signInWithPopup: vi.fn(),
  reauthenticateWithCredential: vi.fn(),
  updatePassword: vi.fn(),
  linkWithCredential: vi.fn(),
  updateProfile: vi.fn(),
  signOut: signOutMock,
}));

vi.mock('../services/entries', async () => {
  const actual = await vi.importActual<typeof import('../services/entries')>('../services/entries');
  return {
    ...actual,
    addEntry: vi.fn(async (_uid: string, entry: NewEntryInput) => {
      idCounter.current += 1;
      const id = `entry-${idCounter.current}`;
      store.push({
        id,
        name: entry.name,
        amount: Math.round(entry.amount),
        eatenAt: entry.eatenAt,
        status: entry.status,
        category: entry.category ?? 'Ăn uống',
        calories: entry.calories ?? 300,
        note: entry.note,
        createdAt: new Date(),
        monthKey: actual.computeMonthKey(entry.eatenAt),
        fromCache: false,
        hasPendingWrites: typeof navigator !== 'undefined' && navigator.onLine === false,
      });
      notifySubscribers();
      return id;
    }),
    updateEntry: vi.fn(async (_uid: string, entryId: string, patch: UpdateEntryInput) => {
      const idx = store.findIndex((item) => item.id === entryId);
      if (idx >= 0) {
        store[idx] = { ...store[idx], ...patch };
        notifySubscribers();
      }
    }),
    deleteEntry: vi.fn(async (_uid: string, entryId: string) => {
      const idx = store.findIndex((item) => item.id === entryId);
      if (idx >= 0) {
        store.splice(idx, 1);
        notifySubscribers();
      }
    }),
    deleteEntriesByIds: vi.fn(async (_uid: string, entryIds: string[]) => {
      for (const id of entryIds) {
        const idx = store.findIndex((item) => item.id === id);
        if (idx >= 0) store.splice(idx, 1);
      }
      notifySubscribers();
    }),
    subscribeLast7DaysEntries: vi.fn((uid, onData, onError, now = new Date()) => {
      const minDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const rec: SubscriberRecord = {
        uid,
        filterFn: (e) => e.status === 'eaten' && e.eatenAt.getTime() >= minDate.getTime(),
        sortDir: 'desc',
        onData,
        onError,
      };
      subscribers.add(rec);
      notifySubscribers();
      return () => subscribers.delete(rec);
    }),
    subscribeMonthEntries: vi.fn((uid, monthKeyOrDate, onData, onError) => {
      const mk =
        typeof monthKeyOrDate === 'string'
          ? monthKeyOrDate
          : actual.computeMonthKey(monthKeyOrDate);
      const rec: SubscriberRecord = {
        uid,
        filterFn: (e) => e.status === 'eaten' && e.monthKey === mk,
        sortDir: 'desc',
        onData,
        onError,
      };
      subscribers.add(rec);
      notifySubscribers();
      return () => subscribers.delete(rec);
    }),
    subscribePlannedEntries: vi.fn((uid, onData, onError) => {
      const rec: SubscriberRecord = {
        uid,
        filterFn: (e) => e.status === 'planned',
        sortDir: 'asc',
        onData,
        onError,
      };
      subscribers.add(rec);
      notifySubscribers();
      return () => subscribers.delete(rec);
    }),
    subscribeEntries: vi.fn((uid, options, onData, onError) => {
      const rec: SubscriberRecord = {
        uid,
        filterFn: () => true,
        sortDir: options?.orderDirection ?? 'desc',
        onData,
        onError,
      };
      subscribers.add(rec);
      notifySubscribers();
      return () => subscribers.delete(rec);
    }),
  };
});

vi.mock('../services/budget', async () => {
  const actual = await vi.importActual<typeof import('../services/budget')>('../services/budget');
  return {
    ...actual,
    subscribeUserPreferences: (
      _uid: string,
      onData: (prefs: { monthlyBudget: number; reminderEnabled: boolean }) => void,
    ) => {
      onData({ monthlyBudget: 3_000_000, reminderEnabled: false });
      return vi.fn();
    },
    saveUserPreferences: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../services/health', async () => {
  const actual = await vi.importActual<typeof import('../services/health')>('../services/health');
  let storedProfile: Record<string, unknown> | null = null;
  return {
    ...actual,
    subscribeHealthProfile: (
      _uid: string,
      onData: (profile: Record<string, unknown> | null) => void,
    ) => {
      onData(storedProfile);
      return vi.fn();
    },
    saveHealthProfile: vi.fn(async (_uid: string, input: Record<string, unknown>) => {
      storedProfile = { ...input, updatedAt: new Date(2026, 11, 2) };
      return storedProfile;
    }),
  };
});

import App from '../App';

describe('End-to-End Flow: Auth -> QuickInput -> Summary -> Edge Cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    store.length = 0;
    idCounter.current = 0;
    subscribers.clear();
    idTokenListeners.clear();
    authState.currentUser = null;
    window.history.pushState({}, '', '/');

    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });

    signInWithEmailMock.mockImplementation(async () => {
      const fakeUser = {
        uid: 'user-e2e',
        displayName: 'Hoàng Quốc',
        email: 'quoc@example.com',
        phoneNumber: null,
        providerData: [{ providerId: 'password' }],
        getIdToken: getIdTokenMock,
      } as unknown as User;
      authState.currentUser = fakeUser;
      for (const listener of idTokenListeners) {
        listener(fakeUser);
      }
      return { user: fakeUser };
    });

    signOutMock.mockImplementation(async () => {
      authState.currentUser = null;
      for (const listener of idTokenListeners) {
        listener(null);
      }
    });
  });

  it('thực hiện trọn luồng login → nhập "cơm gà 30k" → nhập "phở 45k mai 12h" → offline → hết hạn token', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 0. Lần đầu mở app -> bắt buộc tích đồng ý điều khoản trước khi sử dụng
    const startBtn = screen.getByRole('button', { name: 'Bắt đầu sử dụng miễn phí' });
    expect(startBtn).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(startBtn);

    // 1. Chưa login -> redirect về /login
    expect(screen.getByRole('heading', { name: 'ĂnGìChiTiêu' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Email' })).toBeInTheDocument();

    // 2. Đăng nhập thành công -> vào Dashboard
    await user.type(screen.getByLabelText('Email', { selector: 'input' }), 'quoc@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập bằng Email' }));

    const quickInput = await screen.findByLabelText('Nhập nhanh chi tiêu đồ ăn');
    expect(screen.getByText('Hoàng Quốc')).toBeInTheDocument();

    // 3. Trên tab Nhật ký: nhập "cơm gà 30k" -> thấy trong mục Đã ăn hôm nay (không có biểu đồ/BMI)
    await user.type(quickInput, 'cơm gà 30k');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('cơm gà')).toBeInTheDocument();
    expect(screen.getByText('Đã ăn (1)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Biểu đồ thống kê chi tiêu')).not.toBeInTheDocument();
    expect(screen.queryByText(/Chỉ số BMI:/i)).not.toBeInTheDocument();

    // 4. Nhập "phở 45k mai 12h" -> planned ngày mai nên không trộn vào list hôm nay
    await user.type(quickInput, 'phở 45k mai 12h');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(screen.getByText('Sắp ăn (0)')).toBeInTheDocument();

    // 4b. Xoá "cơm gà" -> bấm "Hoàn tác" trên toast để khôi phục
    await user.click(screen.getByRole('button', { name: 'Xoá cơm gà' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận xoá cơm gà' }));
    expect(await screen.findByRole('button', { name: 'Hoàn tác' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(await screen.findByText('cơm gà')).toBeInTheDocument();

    // 4c. Đồng bộ giữa 2 thiết bị: Thiết bị B thêm món "bánh cuốn" -> Thiết bị A thấy ngay; Thiết bị B xoá -> biến mất ngay
    act(() => {
      const now = new Date();
      store.push({
        id: 'device-b-entry',
        name: 'bánh cuốn',
        amount: 35000,
        eatenAt: now,
        status: 'eaten',
        category: 'Ăn uống',
        calories: 380,
        createdAt: now,
        monthKey: '2026-12',
        fromCache: false,
        hasPendingWrites: false,
      });
      notifySubscribers();
    });
    expect(await screen.findByText('bánh cuốn')).toBeInTheDocument();

    act(() => {
      const idx = store.findIndex((item) => item.id === 'device-b-entry');
      if (idx >= 0) store.splice(idx, 1);
      notifySubscribers();
    });
    expect(screen.queryByText('bánh cuốn')).not.toBeInTheDocument();

    // 5. Chuyển sang tab Thống kê -> thấy SummaryCards, Dự kiến 45.000 đ, Budget & Biểu đồ
    await user.click(screen.getAllByRole('link', { name: 'Thống kê' })[0]);
    expect(await screen.findByLabelText('Biểu đồ thống kê chi tiêu')).toBeInTheDocument();
    expect(screen.getByText('Dự kiến:')).toBeInTheDocument();
    expect(screen.getByText('45.000 đ', { selector: '.summary-value' })).toBeInTheDocument();
    expect(screen.getAllByText('30.000 đ', { selector: '.summary-value' })).toHaveLength(2);
    expect(screen.getByLabelText('Hạn mức chi tiêu')).toBeInTheDocument();

    // 6. Chuyển sang tab Sức khoẻ -> thiết lập Hồ sơ -> thấy BMI, TDEE & Đã nạp 600 kcal
    await user.click(screen.getAllByRole('link', { name: 'Sức khoẻ' })[0]);
    await user.click(await screen.findByRole('button', { name: 'Hồ sơ sức khoẻ' }));
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ sức khoẻ' }));
    expect(await screen.findByRole('button', { name: 'Cập nhật sức khoẻ' })).toBeInTheDocument();
    expect(screen.getByText(/Chỉ số BMI:/)).toBeInTheDocument();
    expect(screen.getByText(/Calo khuyến nghị:/)).toBeInTheDocument();
    expect(screen.getByText(/Đã nạp: 600 \//)).toBeInTheDocument();

    // 7. Chuyển sang tab Cá nhân -> hiển thị User & cài đặt nhắc nhở
    await user.click(screen.getAllByRole('link', { name: 'Cá nhân' })[0]);
    expect(await screen.findByText('quoc@example.com')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Bật tắt nhắc nhở 21:00' })).toBeInTheDocument();

    // 8. Quay lại Nhật ký, test Edge case mất mạng -> pill Đang offline, vẫn thêm được vào cache
    await user.click(screen.getAllByRole('link', { name: 'Nhật ký' })[0]);
    const diaryInputBack = await screen.findByLabelText('Nhập nhanh chi tiêu đồ ăn');
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new Event('offline'));
    });

    expect(
      screen.getAllByText(/Đang offline - Thay đổi sẽ đồng bộ khi có mạng/i).length,
    ).toBeGreaterThanOrEqual(1);
    await user.type(diaryInputBack, 'trà đá 5k');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('trà đá')).toBeInTheDocument();

    // Kiểm tra lại tổng tháng trên tab Thống kê đã tăng lên 35.000 đ
    await user.click(screen.getAllByRole('link', { name: 'Thống kê' })[0]);
    expect(await screen.findAllByText('35.000 đ', { selector: '.summary-value' })).toHaveLength(2);

    // 9. Edge case token hết hạn / bị thu hồi -> tự signOut về /login kèm thông báo
    getIdTokenMock.mockRejectedValueOnce({ code: 'auth/user-token-expired' });
    await act(async () => {
      const firstSub = Array.from(subscribers)[0];
      firstSub?.onError?.(Object.assign(new Error('Unauthenticated'), { code: 'unauthenticated' }));
    });

    expect(await screen.findByRole('tab', { name: 'Email' })).toBeInTheDocument();
    expect(screen.getAllByText(/Phiên đăng nhập đã hết hạn/i).length).toBeGreaterThanOrEqual(1);
  }, 15_000);
});
