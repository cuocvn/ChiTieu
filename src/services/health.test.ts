import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setDocMock, onSnapshotMock, docMock, serverTimestampMock } = vi.hoisted(() => ({
  setDocMock: vi.fn().mockResolvedValue(undefined),
  onSnapshotMock: vi.fn(),
  docMock: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  serverTimestampMock: vi.fn(() => 'SERVER_TS'),
}));

vi.mock('../lib/firebase', () => ({
  db: {},
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    doc: docMock,
    setDoc: setDocMock,
    onSnapshot: onSnapshotMock,
    serverTimestamp: serverTimestampMock,
  };
});

import {
  parseHealthProfileRecord,
  readCachedHealthProfile,
  saveHealthProfile,
  subscribeHealthProfile,
} from './health';

describe('health service (Firestore users/{uid}.profile)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('saveHealthProfile chuẩn hoá dữ liệu, cache local và ghi vào users/{uid}', async () => {
    const saved = await saveHealthProfile('user-1', {
      gender: 'female',
      heightCm: 162,
      weightKg: 54,
      birthYear: 1998,
      activityLevel: 'light',
    });

    expect(docMock).toHaveBeenCalledWith({}, 'users', 'user-1');
    expect(setDocMock).toHaveBeenCalledWith(
      { path: 'users/user-1' },
      {
        profile: {
          gender: 'female',
          heightCm: 162,
          weightKg: 54,
          birthYear: 1998,
          activityLevel: 'light',
          updatedAt: 'SERVER_TS',
        },
      },
      { merge: true },
    );
    expect(saved.heightCm).toBe(162);
    expect(readCachedHealthProfile('user-1')?.birthYear).toBe(1998);
  });

  it('subscribeHealthProfile đọc từ snapshot Firestore và cập nhật realtime', () => {
    const cbRef: {
      current:
        | ((snap: { data: () => Record<string, unknown>; metadata: { fromCache: boolean } }) => void)
        | null;
    } = { current: null };
    onSnapshotMock.mockImplementation((_ref, cb) => {
      cbRef.current = cb;
      return vi.fn();
    });

    const received: Array<ReturnType<typeof parseHealthProfileRecord>> = [];
    subscribeHealthProfile('user-2', (data) => received.push(data));

    expect(received[0]).toBeNull();

    cbRef.current?.({
      data: () => ({
        profile: {
          gender: 'male',
          heightCm: 175,
          weightKg: 70,
          birthYear: 1995,
          activityLevel: 'moderate',
          updatedAt: new Date(2026, 11, 1),
        },
      }),
      metadata: { fromCache: false },
    });

    expect(received[received.length - 1]).toMatchObject({
      gender: 'male',
      heightCm: 175,
      weightKg: 70,
      birthYear: 1995,
      activityLevel: 'moderate',
    });

    expect(parseHealthProfileRecord({ gender: 'male', heightCm: 999, weightKg: 70, birthYear: 1995, activityLevel: 'moderate' })).toBeNull();
  });
});
