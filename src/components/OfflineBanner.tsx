import { CloudUpload, WifiOff } from 'lucide-react';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import type { EntriesSnapshotMeta } from '../services/entryService';

export interface OfflineBannerProps {
  snapshotMeta?: EntriesSnapshotMeta;
}

/**
 * Hiển thị thông báo nhỏ ở góc màn hình khi mất mạng hoặc đang chờ đồng bộ lên Firestore.
 */
export function OfflineBanner({ snapshotMeta }: OfflineBannerProps) {
  const { isOffline, isOnline, hasPendingWrites } = useNetworkStatus(snapshotMeta);

  if (!isOffline && !hasPendingWrites) {
    return null;
  }

  return (
    <div
      className={`offline-banner ${isOffline ? 'offline' : 'syncing'}`}
      role="status"
      aria-live="polite"
    >
      {isOffline ? (
        <>
          <WifiOff size={15} aria-hidden />
          <span>Đang offline - Thay đổi sẽ đồng bộ khi có mạng</span>
        </>
      ) : (
        isOnline && (
          <>
            <CloudUpload size={15} aria-hidden />
            <span>Đang đồng bộ lên đám mây...</span>
          </>
        )
      )}
    </div>
  );
}
