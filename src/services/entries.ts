import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Query,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { estimateCaloriesForExpense } from '../lib/foodDatabase';
import {
  DEFAULT_CATEGORY,
  isExpenseCategory,
  type EntryStatus,
  type ExpenseCategory,
} from '../lib/parser';

export interface NewEntryInput {
  name: string;
  amount: number;
  eatenAt: Date;
  status: EntryStatus;
  category?: ExpenseCategory;
  calories?: number;
  note?: string;
}

export interface UpdateEntryInput {
  name?: string;
  amount?: number;
  eatenAt?: Date;
  status?: EntryStatus;
  category?: ExpenseCategory;
  calories?: number;
  note?: string;
}

export interface FoodEntry {
  id: string;
  name: string;
  amount: number;
  eatenAt: Date;
  status: EntryStatus;
  category: ExpenseCategory;
  calories: number;
  note?: string;
  createdAt: Date | null;
  monthKey: string;
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export interface SubscribeEntriesOptions {
  from?: Date;
  to?: Date;
  status?: EntryStatus;
  monthKey?: string;
  orderDirection?: 'asc' | 'desc';
  includeMetadataChanges?: boolean;
}

export interface EntriesSnapshotMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function computeMonthKey(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error('Thời gian eatenAt không hợp lệ.');
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getFirestoreInstance(customDb?: Firestore | null): Firestore {
  const target = customDb ?? db;
  if (!target) {
    throw new Error('Firestore chưa được khởi tạo. Kiểm tra cấu hình Firebase.');
  }
  return target;
}

function assertValidUid(uid: string): string {
  const trimmed = uid.trim();
  if (!trimmed) {
    throw new Error('Thiếu uid người dùng.');
  }
  return trimmed;
}

function validateAmount(amount: number): number {
  const rounded = Math.round(amount);
  if (!Number.isFinite(rounded) || rounded <= 0) {
    throw new Error('Số tiền phải lớn hơn 0.');
  }
  return rounded;
}

function validateCalories(calories: number): number {
  const rounded = Math.round(calories);
  if (!Number.isFinite(rounded) || rounded < 0 || rounded > 50_000) {
    throw new Error('Lượng calo không hợp lệ (0–50.000 kcal).');
  }
  return rounded;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function runMutationWithOfflineSupport(
  mutationPromise: Promise<void>,
  contextLabel: string,
): Promise<void> {
  if (isBrowserOffline()) {
    // Khi ngoại tuyến, Firestore ghi ngay vào IndexedDB cache; Promise chỉ resolve khi có mạng lại.
    mutationPromise.catch((err) => {
      console.warn(`[Firestore:${contextLabel}] Lỗi đồng bộ khi có mạng lại:`, err);
    });
    return;
  }
  await mutationPromise;
}

export async function addEntry(
  uid: string,
  entry: NewEntryInput,
  firestore?: Firestore | null,
): Promise<string> {
  const targetDb = getFirestoreInstance(firestore);
  const validUid = assertValidUid(uid);
  const trimmedName = entry.name.trim();
  if (!trimmedName) {
    throw new Error('Tên món không được để trống.');
  }
  const amount = validateAmount(entry.amount);
  const monthKey = computeMonthKey(entry.eatenAt);

  const entriesCol = collection(targetDb, 'users', validUid, 'entries');
  const newDocRef = doc(entriesCol);
  const trimmedNote = entry.note?.trim();
  const resolvedCategory: ExpenseCategory =
    entry.category && isExpenseCategory(entry.category) ? entry.category : DEFAULT_CATEGORY;
  const resolvedCalories =
    entry.calories !== undefined
      ? validateCalories(entry.calories)
      : estimateCaloriesForExpense(trimmedName, resolvedCategory);

  const payload: Record<string, unknown> = {
    name: trimmedName,
    amount,
    eatenAt: Timestamp.fromDate(entry.eatenAt),
    status: entry.status,
    category: resolvedCategory,
    calories: resolvedCalories,
    monthKey,
    createdAt: serverTimestamp(),
    ...(trimmedNote ? { note: trimmedNote } : {}),
  };

  await runMutationWithOfflineSupport(setDoc(newDocRef, payload), 'addEntry');
  return newDocRef.id;
}

export async function updateEntry(
  uid: string,
  entryId: string,
  patch: UpdateEntryInput,
  firestore?: Firestore | null,
): Promise<void> {
  const targetDb = getFirestoreInstance(firestore);
  const validUid = assertValidUid(uid);
  const trimmedId = entryId.trim();
  if (!trimmedId) {
    throw new Error('Thiếu entryId cần cập nhật.');
  }

  const updatePayload: Record<string, unknown> = {};

  if (patch.name !== undefined) {
    const trimmedName = patch.name.trim();
    if (!trimmedName) {
      throw new Error('Tên món không được để trống.');
    }
    updatePayload.name = trimmedName;
  }

  if (patch.amount !== undefined) {
    updatePayload.amount = validateAmount(patch.amount);
  }

  if (patch.eatenAt !== undefined) {
    updatePayload.monthKey = computeMonthKey(patch.eatenAt);
    updatePayload.eatenAt = Timestamp.fromDate(patch.eatenAt);
  }

  if (patch.status !== undefined) {
    updatePayload.status = patch.status;
  }

  if (patch.category !== undefined) {
    if (!isExpenseCategory(patch.category)) {
      throw new Error('Danh mục không hợp lệ.');
    }
    updatePayload.category = patch.category;
  }

  if (patch.calories !== undefined) {
    updatePayload.calories = validateCalories(patch.calories);
  }

  if (patch.note !== undefined) {
    const trimmedNote = patch.note.trim();
    updatePayload.note = trimmedNote ? trimmedNote : deleteField();
  }

  if (Object.keys(updatePayload).length === 0) {
    return;
  }

  const entryRef = doc(targetDb, 'users', validUid, 'entries', trimmedId);
  await runMutationWithOfflineSupport(updateDoc(entryRef, updatePayload), 'updateEntry');
}

export async function deleteEntry(
  uid: string,
  entryId: string,
  firestore?: Firestore | null,
): Promise<void> {
  const targetDb = getFirestoreInstance(firestore);
  const validUid = assertValidUid(uid);
  const trimmedId = entryId.trim();
  if (!trimmedId) {
    throw new Error('Thiếu entryId cần xoá.');
  }

  const entryRef = doc(targetDb, 'users', validUid, 'entries', trimmedId);
  await runMutationWithOfflineSupport(deleteDoc(entryRef), 'deleteEntry');
}

export async function deleteEntriesByIds(
  uid: string,
  entryIds: string[],
  firestore?: Firestore | null,
): Promise<void> {
  const targetDb = getFirestoreInstance(firestore);
  const validUid = assertValidUid(uid);
  const cleanIds = entryIds.map((id) => id.trim()).filter(Boolean);
  if (cleanIds.length === 0) return;

  const batch = writeBatch(targetDb);
  for (const id of cleanIds) {
    batch.delete(doc(targetDb, 'users', validUid, 'entries', id));
  }
  await runMutationWithOfflineSupport(batch.commit(), 'deleteEntriesByIds');
}

export function buildEntriesQuery(
  uid: string,
  options: SubscribeEntriesOptions = {},
  firestore?: Firestore | null,
): Query {
  const targetDb = getFirestoreInstance(firestore);
  const validUid = assertValidUid(uid);
  const entriesCol = collection(targetDb, 'users', validUid, 'entries');

  const constraints: QueryConstraint[] = [];
  if (options.status) {
    constraints.push(where('status', '==', options.status));
  }
  if (options.monthKey) {
    constraints.push(where('monthKey', '==', options.monthKey));
  }
  if (options.from) {
    constraints.push(where('eatenAt', '>=', Timestamp.fromDate(options.from)));
  }
  if (options.to) {
    constraints.push(where('eatenAt', '<=', Timestamp.fromDate(options.to)));
  }

  const direction = options.orderDirection ?? (options.status === 'planned' ? 'asc' : 'desc');
  constraints.push(orderBy('eatenAt', direction));

  return query(entriesCol, ...constraints);
}

function toDateSafe(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

export function subscribeEntries(
  uid: string,
  options: SubscribeEntriesOptions,
  onData: (entries: FoodEntry[], meta: EntriesSnapshotMeta) => void,
  onError?: (error: Error) => void,
  firestore?: Firestore | null,
): Unsubscribe {
  const entriesQuery = buildEntriesQuery(uid, options, firestore);

  return onSnapshot(
    entriesQuery,
    { includeMetadataChanges: options.includeMetadataChanges ?? true },
    {
      next: (snapshot) => {
        const meta: EntriesSnapshotMeta = {
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        };

        const items: FoodEntry[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>;
          const eatenAt = toDateSafe(data.eatenAt) ?? new Date();
          const createdAt = toDateSafe(data.createdAt);
          const entryName = String(data.name ?? '');
          const resolvedCategory = isExpenseCategory(data.category)
            ? data.category
            : DEFAULT_CATEGORY;
          const resolvedCalories =
            typeof data.calories === 'number' && Number.isFinite(data.calories)
              ? Math.max(0, Math.round(data.calories))
              : estimateCaloriesForExpense(entryName, resolvedCategory);

          return {
            id: docSnap.id,
            name: entryName,
            amount: Number(data.amount ?? 0),
            eatenAt,
            status: (data.status === 'planned' ? 'planned' : 'eaten') as EntryStatus,
            category: resolvedCategory,
            calories: resolvedCalories,
            ...(typeof data.note === 'string' && data.note ? { note: data.note } : {}),
            createdAt,
            monthKey: typeof data.monthKey === 'string' ? data.monthKey : computeMonthKey(eatenAt),
            fromCache: docSnap.metadata.fromCache,
            hasPendingWrites: docSnap.metadata.hasPendingWrites,
          };
        });

        onData(items, meta);
      },
      error: (err) => {
        if (onError) {
          onError(err);
        } else {
          console.error('[Firestore:subscribeEntries] Lỗi đọc dữ liệu:', err);
        }
      },
    },
  );
}

export function subscribeLast7DaysEntries(
  uid: string,
  onData: (entries: FoodEntry[], meta: EntriesSnapshotMeta) => void,
  onError?: (error: Error) => void,
  now: Date = new Date(),
  firestore?: Firestore | null,
): Unsubscribe {
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return subscribeEntries(
    uid,
    {
      status: 'eaten',
      from: sevenDaysAgo,
      orderDirection: 'desc',
    },
    onData,
    onError,
    firestore,
  );
}

export function subscribeMonthEntries(
  uid: string,
  monthKeyOrDate: string | Date,
  onData: (entries: FoodEntry[], meta: EntriesSnapshotMeta) => void,
  onError?: (error: Error) => void,
  firestore?: Firestore | null,
): Unsubscribe {
  const monthKey =
    typeof monthKeyOrDate === 'string' ? monthKeyOrDate : computeMonthKey(monthKeyOrDate);
  return subscribeEntries(
    uid,
    {
      status: 'eaten',
      monthKey,
      orderDirection: 'desc',
    },
    onData,
    onError,
    firestore,
  );
}

export function subscribePlannedEntries(
  uid: string,
  onData: (entries: FoodEntry[], meta: EntriesSnapshotMeta) => void,
  onError?: (error: Error) => void,
  firestore?: Firestore | null,
): Unsubscribe {
  return subscribeEntries(
    uid,
    {
      status: 'planned',
      orderDirection: 'asc',
    },
    onData,
    onError,
    firestore,
  );
}
