import { useEffect, useMemo, useRef, useState } from 'react';
import { EntryList } from '../components/EntryList';
import { EntryModal } from '../components/EntryModal';
import { QuickInput, type QuickInputSubmitPayload } from '../components/QuickInput';
import { SummaryCards } from '../components/SummaryCards';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatVnd } from '../lib/parser';
import {
  addEntry,
  computeMonthKey,
  deleteEntry,
  subscribeLast7DaysEntries,
  subscribeMonthEntries,
  subscribePlannedEntries,
  updateEntry,
  type EntriesSnapshotMeta,
  type FoodEntry,
  type UpdateEntryInput,
} from '../services/entries';

type EntryFilter = 'all' | 'eaten' | 'planned';

const FILTER_OPTIONS: ReadonlyArray<{ id: EntryFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'eaten', label: 'Đã ăn' },
  { id: 'planned', label: 'Sắp ăn' },
];

export function DashboardPage() {
  const { user, profileSyncWarning, signOut, handleExpiredSession } = useAuth();
  const { showToast } = useToast();
  const [signingOut, setSigningOut] = useState(false);

  const [last7DaysEntries, setLast7DaysEntries] = useState<FoodEntry[]>([]);
  const [monthEntries, setMonthEntries] = useState<FoodEntry[]>([]);
  const [plannedEntries, setPlannedEntries] = useState<FoodEntry[]>([]);

  const [loadedStreams, setLoadedStreams] = useState({
    sevenDays: false,
    month: false,
    planned: false,
  });

  const [snapshotMeta, setSnapshotMeta] = useState<EntriesSnapshotMeta>({
    fromCache: false,
    hasPendingWrites: false,
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const wasOnlineRef = useRef(isOnline);
  const [dataError, setDataError] = useState<string | null>(null);
  const [filter, setFilter] = useState<EntryFilter>('all');
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (!wasOnlineRef.current) {
        wasOnlineRef.current = true;
        showToast({ type: 'info', message: 'Đã có mạng trở lại — đang đồng bộ dữ liệu.' });
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      wasOnlineRef.current = false;
      showToast({
        type: 'warning',
        message: 'Mất kết nối mạng — dữ liệu vẫn hoạt động qua offline cache.',
      });
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  useEffect(() => {
    if (!user?.uid) {
      return;
    }

    const now = new Date();
    const currentMonthKey = computeMonthKey(now);

    setLoadedStreams({ sevenDays: false, month: false, planned: false });
    setDataError(null);

    const handleStreamError = (err: Error) => {
      void (async () => {
        if (handleExpiredSession && (await handleExpiredSession(err))) {
          showToast({
            type: 'error',
            message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
          });
          return;
        }
        const msg = err.message || 'Không thể tải dữ liệu từ Firestore.';
        setDataError(msg);
        setLoadedStreams({ sevenDays: true, month: true, planned: true });
      })();
    };

    const mergeMeta = (meta: EntriesSnapshotMeta) => {
      setSnapshotMeta((prev) => ({
        fromCache: meta.fromCache,
        hasPendingWrites: prev.hasPendingWrites || meta.hasPendingWrites,
      }));
    };

    const unsub7Days = subscribeLast7DaysEntries(
      user.uid,
      (items, meta) => {
        setLast7DaysEntries(items);
        setLoadedStreams((prev) => ({ ...prev, sevenDays: true }));
        setSnapshotMeta(meta);
      },
      handleStreamError,
      now,
    );

    const unsubMonth = subscribeMonthEntries(
      user.uid,
      currentMonthKey,
      (items, meta) => {
        setMonthEntries(items);
        setLoadedStreams((prev) => ({ ...prev, month: true }));
        mergeMeta(meta);
      },
      handleStreamError,
    );

    const unsubPlanned = subscribePlannedEntries(
      user.uid,
      (items, meta) => {
        setPlannedEntries(items);
        setLoadedStreams((prev) => ({ ...prev, planned: true }));
        mergeMeta(meta);
      },
      handleStreamError,
    );

    return () => {
      unsub7Days();
      unsubMonth();
      unsubPlanned();
    };
  }, [user?.uid]);

  const loading = !(loadedStreams.sevenDays && loadedStreams.month && loadedStreams.planned);

  const last7DaysTotal = useMemo(
    () => last7DaysEntries.reduce((sum, item) => sum + item.amount, 0),
    [last7DaysEntries],
  );
  const monthTotal = useMemo(
    () => monthEntries.reduce((sum, item) => sum + item.amount, 0),
    [monthEntries],
  );
  const plannedTotal = useMemo(
    () => plannedEntries.reduce((sum, item) => sum + item.amount, 0),
    [plannedEntries],
  );

  const combinedEntries = useMemo(() => {
    const byId = new Map<string, FoodEntry>();
    for (const item of [...plannedEntries, ...monthEntries, ...last7DaysEntries]) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values());
    if (filter === 'all') {
      return merged;
    }
    return merged.filter((item) => item.status === filter);
  }, [filter, last7DaysEntries, monthEntries, plannedEntries]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const handleQuickSave = async (payload: QuickInputSubmitPayload) => {
    if (!user?.uid) return;
    setDataError(null);
    try {
      await addEntry(user.uid, {
        name: payload.name,
        amount: payload.amount,
        eatenAt: payload.eatenAt,
        status: payload.status,
      });
      showToast({
        type: 'success',
        message: isOnline
          ? `Đã lưu "${payload.name}" (${formatVnd(payload.amount)})`
          : `Đã lưu tạm offline "${payload.name}" (${formatVnd(payload.amount)})`,
      });
    } catch (err) {
      if (handleExpiredSession && (await handleExpiredSession(err))) {
        showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Không thể lưu chi tiêu.';
      showToast({ type: 'error', message });
      throw err;
    }
  };

  const handleModalSave = async (entryId: string, patch: UpdateEntryInput) => {
    if (!user?.uid) return;
    setDataError(null);
    try {
      await updateEntry(user.uid, entryId, patch);
      showToast({ type: 'success', message: 'Đã cập nhật khoản chi tiêu.' });
    } catch (err) {
      if (handleExpiredSession && (await handleExpiredSession(err))) {
        showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Không thể cập nhật khoản chi tiêu.';
      showToast({ type: 'error', message });
      throw err;
    }
  };

  const handleDeleteById = async (entryId: string) => {
    if (!user?.uid) return;
    setDataError(null);
    setDeletingId(entryId);
    try {
      await deleteEntry(user.uid, entryId);
      showToast({ type: 'info', message: 'Đã xoá khoản chi tiêu.' });
    } catch (err) {
      if (handleExpiredSession && (await handleExpiredSession(err))) {
        showToast({ type: 'error', message: 'Phiên đăng nhập đã hết hạn.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Không thể xoá khoản chi tiêu.';
      setDataError(message);
      showToast({ type: 'error', message });
      throw err;
    } finally {
      setDeletingId(null);
    }
  };

  const displayLabel = user?.displayName || user?.email || user?.phoneNumber || 'Người dùng';

  return (
    <div className="dashboard-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span aria-hidden="true">🍜</span>
          <strong>ĂnGìChiTiêu</strong>
        </div>

        <div className="topbar-actions">
          {!isOnline && <span className="network-pill offline">Ngoại tuyến</span>}
          {isOnline && snapshotMeta.hasPendingWrites && (
            <span className="network-pill syncing">Đang đồng bộ</span>
          )}
          <span className="user-pill" title={user?.uid}>
            {displayLabel}
          </span>
          <button
            type="button"
            className="secondary-btn compact"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            {signingOut ? 'Đang thoát...' : 'Đăng xuất'}
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        {profileSyncWarning && (
          <div className="alert alert-warning" role="alert">
            {profileSyncWarning}
          </div>
        )}

        {dataError && (
          <div className="alert alert-error alert-dismissible" role="alert">
            <span>{dataError}</span>
            <button
              type="button"
              className="ghost-btn compact"
              onClick={() => setDataError(null)}
              aria-label="Đóng thông báo lỗi"
            >
              ×
            </button>
          </div>
        )}

        <QuickInput onSave={handleQuickSave} autoFocus />

        <SummaryCards
          last7DaysTotal={last7DaysTotal}
          monthTotal={monthTotal}
          plannedTotal={plannedTotal}
          plannedCount={plannedEntries.length}
          loading={loading}
        />

        <div className="list-toolbar">
          <h2 className="section-title">Chi tiêu theo ngày</h2>
          <div className="filter-pills" role="group" aria-label="Lọc trạng thái món ăn">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`filter-pill ${filter === opt.id ? 'active' : ''}`}
                aria-pressed={filter === opt.id}
                onClick={() => setFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <EntryList
          entries={combinedEntries}
          loading={loading}
          onEdit={(entry) => setEditingEntry(entry)}
          onDelete={(entry) => handleDeleteById(entry.id)}
          deletingId={deletingId}
        />
      </main>

      <EntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={handleModalSave}
        onDelete={handleDeleteById}
      />
    </div>
  );
}
