import {
  Timestamp,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ACTIVITY_OPTION_MAP,
  isValidHealthProfileInput,
  sanitizeHealthProfileInput,
  type ActivityLevel,
  type Gender,
  type HealthProfileInput,
} from '../lib/health';

export interface HealthProfileRecord extends HealthProfileInput {
  updatedAt: Date;
}

function getHealthStorageKey(uid: string): string {
  return `appchitieu:health:${uid}`;
}

function toDateValue(raw: unknown): Date {
  if (raw instanceof Timestamp) return raw.toDate();
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  if (typeof raw === 'string') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (raw && typeof raw === 'object' && 'toDate' in raw && typeof (raw as { toDate: unknown }).toDate === 'function') {
    const converted = (raw as { toDate: () => Date }).toDate();
    if (converted instanceof Date && !Number.isNaN(converted.getTime())) {
      return converted;
    }
  }
  return new Date();
}

export function parseHealthProfileRecord(raw: unknown): HealthProfileRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const gender: Gender | null =
    candidate.gender === 'male' || candidate.gender === 'female' ? candidate.gender : null;
  const activityLevel: ActivityLevel | null =
    typeof candidate.activityLevel === 'string' && candidate.activityLevel in ACTIVITY_OPTION_MAP
      ? (candidate.activityLevel as ActivityLevel)
      : null;

  if (!gender || !activityLevel) return null;

  const heightCm = Number(candidate.heightCm);
  const weightKg = Number(candidate.weightKg);
  const birthYear = Number(candidate.birthYear);

  const normalizedInput: HealthProfileInput = sanitizeHealthProfileInput({
    gender,
    heightCm,
    weightKg,
    birthYear,
    activityLevel,
  });

  if (!isValidHealthProfileInput({ gender, heightCm: Math.round(heightCm), weightKg: Math.round(weightKg), birthYear: Math.round(birthYear), activityLevel })) {
    return null;
  }

  return {
    ...normalizedInput,
    updatedAt: toDateValue(candidate.updatedAt),
  };
}

export function readCachedHealthProfile(uid: string): HealthProfileRecord | null {
  if (typeof window === 'undefined' || !window.localStorage || !uid) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(getHealthStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return parseHealthProfileRecord(parsed);
  } catch {
    return null;
  }
}

function writeCachedHealthProfile(uid: string, profile: HealthProfileRecord | null): void {
  if (typeof window === 'undefined' || !window.localStorage || !uid) {
    return;
  }
  try {
    if (!profile) {
      window.localStorage.removeItem(getHealthStorageKey(uid));
      return;
    }
    window.localStorage.setItem(
      getHealthStorageKey(uid),
      JSON.stringify({
        gender: profile.gender,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        birthYear: profile.birthYear,
        activityLevel: profile.activityLevel,
        updatedAt: profile.updatedAt.toISOString(),
      }),
    );
  } catch {
    // Bỏ qua nếu localStorage bị chặn hoặc đầy
  }
}

export function subscribeHealthProfile(
  uid: string,
  onData: (profile: HealthProfileRecord | null) => void,
  onError?: (err: Error) => void,
  firestore: Firestore | null = db,
): Unsubscribe {
  onData(readCachedHealthProfile(uid));

  if (!firestore || !uid) {
    return () => {};
  }

  const userRef = doc(firestore, 'users', uid);
  return onSnapshot(
    userRef,
    (snapshot) => {
      const data = snapshot.data() as Record<string, unknown> | undefined;
      const parsed = parseHealthProfileRecord(data?.profile);
      if (parsed) {
        writeCachedHealthProfile(uid, parsed);
        onData(parsed);
        return;
      }

      if (!snapshot.metadata.fromCache) {
        writeCachedHealthProfile(uid, null);
        onData(null);
      } else {
        onData(readCachedHealthProfile(uid));
      }
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error('Không thể tải hồ sơ sức khoẻ.'));
      }
    },
  );
}

/**
 * Lưu hồ sơ sức khoẻ vào field `profile` trên document `users/{uid}`
 * (Firestore yêu cầu số segment chẵn cho document path, nên dữ liệu sức khoẻ nằm tại `users/{uid}.profile`).
 */
export async function saveHealthProfile(
  uid: string,
  input: HealthProfileInput,
  firestore: Firestore | null = db,
): Promise<HealthProfileRecord> {
  const sanitized = sanitizeHealthProfileInput(input);
  const localRecord: HealthProfileRecord = {
    ...sanitized,
    updatedAt: new Date(),
  };
  writeCachedHealthProfile(uid, localRecord);

  if (!firestore || !uid) {
    return localRecord;
  }

  const userRef = doc(firestore, 'users', uid);
  const writePromise = setDoc(
    userRef,
    {
      profile: {
        gender: sanitized.gender,
        heightCm: sanitized.heightCm,
        weightKg: sanitized.weightKg,
        birthYear: sanitized.birthYear,
        activityLevel: sanitized.activityLevel,
        updatedAt: serverTimestamp(),
      },
    },
    { merge: true },
  );

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    writePromise.catch(() => {});
    return localRecord;
  }

  await writePromise;
  return localRecord;
}
