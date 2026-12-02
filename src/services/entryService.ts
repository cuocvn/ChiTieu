import type { Firestore, Unsubscribe } from 'firebase/firestore';
import {
  addEntry,
  computeMonthKey,
  deleteEntriesByIds,
  deleteEntry,
  subscribeEntries,
  updateEntry,
  type EntriesSnapshotMeta,
  type FoodEntry,
  type NewEntryInput,
  type UpdateEntryInput,
} from './entries';

export type {
  EntriesSnapshotMeta,
  FoodEntry,
  NewEntryInput,
  UpdateEntryInput,
};

export {
  addEntry,
  computeMonthKey,
  deleteEntriesByIds,
  deleteEntry,
  updateEntry,
};

/**
 * Lắng nghe danh sách chi tiêu realtime trên Firestore bằng `onSnapshot` (tự nhận thay đổi từ mọi thiết bị).
 * Trả về hàm `unsubscribe` để dọn dẹp khi unmount.
 */
export function subscribeToEntries(
  uid: string,
  callback: (entries: FoodEntry[], meta: EntriesSnapshotMeta) => void,
  onError?: (error: Error) => void,
  firestore?: Firestore | null,
): Unsubscribe {
  return subscribeEntries(
    uid,
    {
      orderDirection: 'desc',
      includeMetadataChanges: true,
    },
    callback,
    onError,
    firestore,
  );
}
