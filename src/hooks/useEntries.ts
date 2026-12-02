import { useEffect, useState } from 'react';
import {
  subscribeToEntries,
  type EntriesSnapshotMeta,
  type FoodEntry,
} from '../services/entryService';

export interface UseEntriesResult {
  entries: FoodEntry[];
  loading: boolean;
  error: Error | null;
  snapshotMeta: EntriesSnapshotMeta;
}

/**
 * Hook lắng nghe toàn bộ chi tiêu của người dùng qua Firestore `onSnapshot`.
 * Khi thiết bị khác thêm, sửa hoặc xoá món, `entries` tự cập nhật ngay lập tức.
 */
export function useEntries(uid: string | undefined): UseEntriesResult {
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(uid));
  const [error, setError] = useState<Error | null>(null);
  const [snapshotMeta, setSnapshotMeta] = useState<EntriesSnapshotMeta>({
    fromCache: false,
    hasPendingWrites: false,
  });

  useEffect(() => {
    if (!uid) {
      setEntries([]);
      setLoading(false);
      setError(null);
      setSnapshotMeta({ fromCache: false, hasPendingWrites: false });
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToEntries(
      uid,
      (nextEntries, meta) => {
        setEntries(nextEntries);
        setSnapshotMeta(meta);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [uid]);

  return { entries, loading, error, snapshotMeta };
}
