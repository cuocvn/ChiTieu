import type { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

const pendingProfileSyncs = new Map<string, Promise<boolean>>();

export interface UserPersonalInfo {
  displayName: string;
  birthDate: string | null; // YYYY-MM-DD
}

const BIRTH_DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function getPersonalStorageKey(uid: string): string {
  return `appchitieu:personal:${uid}`;
}

export function isValidBirthDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !BIRTH_DATE_REGEX.test(value)) {
    return false;
  }
  const [yyyy, mm, dd] = value.split('-').map(Number);
  const probe = new Date(yyyy, mm - 1, dd);
  return (
    probe.getFullYear() === yyyy &&
    probe.getMonth() === mm - 1 &&
    probe.getDate() === dd
  );
}

/**
 * Tính tuổi chính xác theo ngày/tháng/năm sinh so với ngày hiện tại.
 */
export function calculateAgeFromBirthDate(
  birthDate: string | null | undefined,
  now: Date = new Date(),
): number | null {
  if (!isValidBirthDateString(birthDate)) {
    return null;
  }
  const [birthYear, birthMonth, birthDay] = birthDate.split('-').map(Number);
  let age = now.getFullYear() - birthYear;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  if (currentMonth < birthMonth || (currentMonth === birthMonth && currentDay < birthDay)) {
    age -= 1;
  }
  return Math.max(0, age);
}

/**
 * Suy ra ngày sinh (YYYY-MM-DD) khi người dùng nhập/sửa trực tiếp số tuổi.
 * Giữ nguyên tháng/ngày trước đó nếu có, hoặc mặc định 01/01.
 */
export function deriveBirthDateFromAge(
  targetAge: number,
  existingBirthDate?: string | null,
  now: Date = new Date(),
): string {
  const safeAge = Math.min(120, Math.max(1, Math.round(targetAge)));
  let month = 1;
  let day = 1;

  if (isValidBirthDateString(existingBirthDate)) {
    const parts = existingBirthDate.split('-').map(Number);
    month = parts[1];
    day = parts[2];
  }

  let birthYear = now.getFullYear() - safeAge;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  if (currentMonth < month || (currentMonth === month && currentDay < day)) {
    birthYear -= 1;
  }

  // Bảo đảm hợp lệ cho ngày 29/02 ở năm không nhuận
  if (month === 2 && day === 29) {
    const leapProbe = new Date(birthYear, 1, 29);
    if (leapProbe.getMonth() !== 1 || leapProbe.getDate() !== 29) {
      day = 28;
    }
  }

  return `${birthYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatBirthDateVi(birthDate: string | null | undefined): string {
  if (!isValidBirthDateString(birthDate)) return '';
  const [yyyy, mm, dd] = birthDate.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

export function readCachedPersonalInfo(uid: string): UserPersonalInfo {
  if (typeof window === 'undefined' || !window.localStorage || !uid) {
    return { displayName: '', birthDate: null };
  }
  try {
    const raw = window.localStorage.getItem(getPersonalStorageKey(uid));
    if (!raw) return { displayName: '', birthDate: null };
    const parsed = JSON.parse(raw) as Partial<UserPersonalInfo>;
    return {
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
      birthDate: isValidBirthDateString(parsed.birthDate) ? parsed.birthDate : null,
    };
  } catch {
    return { displayName: '', birthDate: null };
  }
}

function writeCachedPersonalInfo(uid: string, info: UserPersonalInfo): void {
  if (typeof window === 'undefined' || !window.localStorage || !uid) {
    return;
  }
  try {
    window.localStorage.setItem(getPersonalStorageKey(uid), JSON.stringify(info));
  } catch {
    // Bỏ qua nếu private storage đầy
  }
}

export function subscribePersonalInfo(
  uid: string,
  onData: (info: UserPersonalInfo) => void,
  firestore: Firestore | null = db,
): Unsubscribe {
  onData(readCachedPersonalInfo(uid));

  if (!firestore || !uid) {
    return () => {};
  }

  const userRef = doc(firestore, 'users', uid);
  return onSnapshot(
    userRef,
    (snapshot) => {
      const data = snapshot.data() as Record<string, unknown> | undefined;
      const cached = readCachedPersonalInfo(uid);
      const displayName =
        typeof data?.displayName === 'string' ? data.displayName : cached.displayName;
      const birthDate = isValidBirthDateString(data?.birthDate)
        ? data.birthDate
        : !snapshot.metadata.fromCache && data && 'birthDate' in data && data.birthDate === null
          ? null
          : cached.birthDate;

      const merged: UserPersonalInfo = { displayName, birthDate };
      writeCachedPersonalInfo(uid, merged);
      onData(merged);
    },
    () => {
      // Giữ cache local nếu lỗi tạm thời
    },
  );
}

export async function savePersonalInfo(
  uid: string,
  input: UserPersonalInfo,
  firestore: Firestore | null = db,
): Promise<UserPersonalInfo> {
  const cleanName = input.displayName.trim();
  const cleanBirthDate = isValidBirthDateString(input.birthDate) ? input.birthDate : null;
  const next: UserPersonalInfo = {
    displayName: cleanName,
    birthDate: cleanBirthDate,
  };
  writeCachedPersonalInfo(uid, next);

  if (!firestore || !uid) {
    return next;
  }

  const userRef = doc(firestore, 'users', uid);
  const writePromise = setDoc(
    userRef,
    {
      displayName: cleanName || null,
      birthDate: cleanBirthDate,
    },
    { merge: true },
  );

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    writePromise.catch(() => {});
    return next;
  }

  await writePromise;
  return next;
}

/**
 * Lưu hồ sơ người dùng vào `users/{uid}` nếu chưa tồn tại.
 * Trả về `true` nếu vừa tạo mới, `false` nếu document đã có sẵn.
 */
export async function ensureUserDocument(user: User, firestore: Firestore | null = db): Promise<boolean> {
  if (!firestore) {
    throw new Error('Firestore chưa sẵn sàng.');
  }

  const existingTask = pendingProfileSyncs.get(user.uid);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const userRef = doc(firestore, 'users', user.uid);
    const snapshot = await getDoc(userRef);
    if (snapshot.exists()) {
      return false;
    }

    await setDoc(userRef, {
      displayName: user.displayName ?? null,
      email: user.email ?? null,
      ...(user.phoneNumber ? { phoneNumber: user.phoneNumber } : {}),
      createdAt: serverTimestamp(),
    });
    return true;
  })().finally(() => {
    pendingProfileSyncs.delete(user.uid);
  });

  pendingProfileSyncs.set(user.uid, task);
  return task;
}
