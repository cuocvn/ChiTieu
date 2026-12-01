import type { User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { docMock, getDocMock, setDocMock, serverTimestampMock } = vi.hoisted(() => ({
  docMock: vi.fn((_db: unknown, collectionName: string, uid: string) => ({
    path: `${collectionName}/${uid}`,
  })),
  getDocMock: vi.fn(),
  setDocMock: vi.fn(),
  serverTimestampMock: vi.fn(() => 'SERVER_TIMESTAMP'),
}));

vi.mock('firebase/firestore', () => ({
  doc: docMock,
  getDoc: getDocMock,
  setDoc: setDocMock,
  serverTimestamp: serverTimestampMock,
  getFirestore: vi.fn(),
}));

import { ensureUserDocument } from './userProfile';

const fakeDb = {} as Firestore;

describe('ensureUserDocument', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('tạo document users/{uid} mới nếu chưa tồn tại', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => false });
    setDocMock.mockResolvedValueOnce(undefined);

    const user = {
      uid: 'u1',
      displayName: 'Hoàng Quốc',
      email: 'quoc@example.com',
      phoneNumber: null,
    } as unknown as User;

    const created = await ensureUserDocument(user, fakeDb);
    expect(created).toBe(true);
    expect(docMock).toHaveBeenCalledWith(fakeDb, 'users', 'u1');
    expect(setDocMock).toHaveBeenCalledWith(
      { path: 'users/u1' },
      {
        displayName: 'Hoàng Quốc',
        email: 'quoc@example.com',
        createdAt: 'SERVER_TIMESTAMP',
      },
    );
  });

  it('không ghi đè nếu users/{uid} đã tồn tại', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => true });

    const user = {
      uid: 'u2',
      displayName: 'Existing',
      email: 'existing@example.com',
      phoneNumber: null,
    } as unknown as User;

    const created = await ensureUserDocument(user, fakeDb);
    expect(created).toBe(false);
    expect(setDocMock).not.toHaveBeenCalled();
  });

  it('lưu kèm phoneNumber với tài khoản đăng nhập bằng SĐT', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => false });
    setDocMock.mockResolvedValueOnce(undefined);

    const phoneUser = {
      uid: 'u3',
      displayName: null,
      email: null,
      phoneNumber: '+84912345678',
    } as unknown as User;

    await ensureUserDocument(phoneUser, fakeDb);
    expect(setDocMock).toHaveBeenCalledWith(
      { path: 'users/u3' },
      {
        displayName: null,
        email: null,
        phoneNumber: '+84912345678',
        createdAt: 'SERVER_TIMESTAMP',
      },
    );
  });

  it('gộp các lời gọi đồng thời cho cùng một uid', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => false });
    setDocMock.mockResolvedValueOnce(undefined);

    const user = {
      uid: 'u4',
      displayName: 'Concurrent',
      email: 'c@example.com',
      phoneNumber: null,
    } as unknown as User;

    const [r1, r2] = await Promise.all([
      ensureUserDocument(user, fakeDb),
      ensureUserDocument(user, fakeDb),
    ]);

    expect(r1).toBe(true);
    expect(r2).toBe(true);
    expect(getDocMock).toHaveBeenCalledTimes(1);
    expect(setDocMock).toHaveBeenCalledTimes(1);
  });
});
