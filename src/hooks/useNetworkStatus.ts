import { useEffect, useState } from 'react';
import type { EntriesSnapshotMeta } from '../services/entryService';

export interface NetworkStatusState {
  isOnline: boolean;
  isOffline: boolean;
  hasPendingWrites: boolean;
  fromCache: boolean;
}

export function useNetworkStatus(snapshotMeta?: EntriesSnapshotMeta): NetworkStatusState {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return {
    isOnline,
    isOffline: !isOnline,
    hasPendingWrites: Boolean(snapshotMeta?.hasPendingWrites),
    fromCache: Boolean(snapshotMeta?.fromCache),
  };
}
