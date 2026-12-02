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
  onSnapshot: vi.fn(),
  setDoc: setDocMock,
  serverTimestamp: serverTimestampMock,
  getFirestore: vi.fn(),
}));

import {
  calculateAgeFromBirthDate,
  deriveBirthDateFromAge,
  ensureUserDocument,
  formatBirthDateVi,
  savePersonalInfo,
} from './userProfile';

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

  it('tính chính xác số tuổi theo ngày sinh và quy đổi tuổi <-> ngày sinh', async () => {
    const fixedNow = new Date(2026, 11, 2, 10, 0); // 02/12/2026
    // Sinh nhật đã qua trong năm (14/05/1998) -> 28 tuổi
    expect(calculateAgeFromBirthDate('1998-05-14', fixedNow)).toBe(28);
    // Sinh nhật chưa tới trong năm (20/12/1998) -> vẫn 27 tuổi
    expect(calculateAgeFromBirthDate('1998-12-20', fixedNow)).toBe(27);
    expect(formatBirthDateVi('1998-05-14')).toBe('14/05/1998');

    // Nhập tuổi 25 với ngày sinh đang có 14/05 -> 2001-05-14
    const derived = deriveBirthDateFromAge(25, '1998-05-14', fixedNow);
    expect(derived).toBe('2001-05-14');
    expect(calculateAgeFromBirthDate(derived, fixedNow)).toBe(25);

    setDocMock.mockResolvedValueOnce(undefined);
    await savePersonalInfo('u5', { displayName: 'Minh Anh', birthDate: '1998-05-14' }, fakeDb);
    expect(setDocMock).toHaveBeenCalledWith(
      { path: 'users/u5' },
      { displayName: 'Minh Anh', birthDate: '1998-05-14' },
      { merge: true },
    );
  });
});
