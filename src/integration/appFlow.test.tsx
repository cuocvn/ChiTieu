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
  subscribers,
  authState,
  idTokenListeners,
  signInWithEmailMock,
  getIdTokenMock,
  signOutMock,
} = vi.hoisted(() => ({
  store: [] as FoodEntry[],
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
  facebookProvider: {},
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

vi.mock('../lib/userProfile', () => ({
  ensureUserDocument: vi.fn().mockResolvedValue(true),
}));

vi.mock('firebase/auth', () => ({
  RecaptchaVerifier: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  FacebookAuthProvider: vi.fn(),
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
  updateProfile: vi.fn(),
  signOut: signOutMock,
}));

vi.mock('../services/entries', async () => {
  const actual = await vi.importActual<typeof import('../services/entries')>('../services/entries');
  return {
    ...actual,
    addEntry: vi.fn(async (_uid: string, entry: NewEntryInput) => {
      const id = `entry-${store.length + 1}`;
      store.push({
        id,
        name: entry.name,
        amount: Math.round(entry.amount),
        eatenAt: entry.eatenAt,
        status: entry.status,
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
  };
});

import App from '../App';

describe('End-to-End Flow: Auth -> QuickInput -> Summary -> Edge Cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.length = 0;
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

    // 1. Chưa login -> redirect về /login
    expect(screen.getByRole('heading', { name: 'ĂnGìChiTiêu' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Email' })).toBeInTheDocument();

    // 2. Đăng nhập thành công -> vào Dashboard
    await user.type(screen.getByLabelText('Email', { selector: 'input' }), 'quoc@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập bằng Email' }));

    const quickInput = await screen.findByLabelText('Nhập nhanh chi tiêu đồ ăn');
    expect(screen.getByText('Hoàng Quốc')).toBeInTheDocument();

    // 3. Nhập "cơm gà 30k" -> thấy trong list + tổng 7 ngày và Tháng này tăng lên 30.000 đ
    await user.type(quickInput, 'cơm gà 30k');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('cơm gà')).toBeInTheDocument();
    expect(screen.getAllByText('30.000 đ', { selector: '.summary-value' })).toHaveLength(2);
    expect(screen.getByText(/Đã lưu "cơm gà"/i)).toBeInTheDocument();

    // 4. Nhập "phở 45k mai 12h" -> planned ("Sắp ăn") + vào "Dự kiến", KHÔNG cộng vào tổng eaten
    await user.type(quickInput, 'phở 45k mai 12h');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('phở')).toBeInTheDocument();
    expect(screen.getByText('Sắp ăn', { selector: '.status-badge' })).toBeInTheDocument();
    expect(screen.getByText('Dự kiến:')).toBeInTheDocument();
    expect(screen.getByText('45.000 đ', { selector: '.summary-value' })).toBeInTheDocument();
    // Tổng 7 ngày & Tháng này vẫn là 30.000 đ (không tăng lên 75.000 đ)
    expect(screen.getAllByText('30.000 đ', { selector: '.summary-value' })).toHaveLength(2);

    // 5. Edge case mất mạng -> hiển thị pill Ngoại tuyến + toast, vẫn thêm được vào cache
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new Event('offline'));
    });

    expect(screen.getByText('Ngoại tuyến')).toBeInTheDocument();
    await user.type(quickInput, 'trà đá 5k');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('trà đá')).toBeInTheDocument();
    expect(screen.getAllByText('35.000 đ', { selector: '.summary-value' })).toHaveLength(2);

    // 6. Edge case token hết hạn / bị thu hồi -> tự signOut về /login kèm thông báo
    getIdTokenMock.mockRejectedValueOnce({ code: 'auth/user-token-expired' });
    await act(async () => {
      const firstSub = Array.from(subscribers)[0];
      firstSub?.onError?.(Object.assign(new Error('Unauthenticated'), { code: 'unauthenticated' }));
    });

    expect(await screen.findByRole('tab', { name: 'Email' })).toBeInTheDocument();
    expect(screen.getAllByText(/Phiên đăng nhập đã hết hạn/i).length).toBeGreaterThanOrEqual(1);
  });
});
