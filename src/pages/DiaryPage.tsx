import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EntryList } from '../components/EntryList';
import { EntryModal } from '../components/EntryModal';
import { QuickInput } from '../components/QuickInput';
import { useAppData } from '../contexts/AppDataContext';
import { useToast } from '../contexts/ToastContext';
import { formatVnd } from '../lib/parser';
import type { FoodEntry } from '../services/entries';

export function DiaryPage() {
  const {
    allUniqueEntries,
    todayEatenEntries,
    todayPlannedEntries,
    todayTotal,
    loading,
    deletingId,
    saveQuickEntry,
    saveQuickEntries,
    saveEditedEntry,
    deleteSingleEntry,
    deleteDayEntries,
  } = useAppData();
  const { showToast } = useToast();

  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [confirmClearToday, setConfirmClearToday] = useState(false);
  const [deletingToday, setDeletingToday] = useState(false);

  // Xử lý xung đột realtime: nếu thiết bị khác xoá entry đang mở modal sửa -> tự đóng modal
  useEffect(() => {
    if (!editingEntry) return;
    const latest = allUniqueEntries.find((item) => item.id === editingEntry.id);
    if (!latest) {
      setEditingEntry(null);
      showToast({
        type: 'info',
        message: `"${editingEntry.name}" vừa được xoá từ thiết bị khác.`,
      });
    }
  }, [allUniqueEntries, editingEntry, showToast]);

  const quickAddShortcut = useMemo(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('quickAdd') === '1' || true;
  }, []);

  const todayPlannedTotal = useMemo(
    () => todayPlannedEntries.reduce((sum, item) => sum + item.amount, 0),
    [todayPlannedEntries],
  );
  const allTodayEntries = useMemo(
    () => [...todayEatenEntries, ...todayPlannedEntries],
    [todayEatenEntries, todayPlannedEntries],
  );
  const hasAnyToday = allTodayEntries.length > 0;

  const handleConfirmClearToday = async () => {
    setDeletingToday(true);
    try {
      await deleteDayEntries(
        allTodayEntries.map((item) => item.id),
        'Hôm nay',
      );
      setConfirmClearToday(false);
    } finally {
      setDeletingToday(false);
    }
  };

  return (
    <div className="tab-page">
      <QuickInput
        onSave={saveQuickEntry}
        onSaveMany={saveQuickEntries}
        historyEntries={allUniqueEntries}
        autoFocus={quickAddShortcut}
      />

      <div className="list-toolbar">
        <h2 className="section-title">Nhật ký hôm nay</h2>
        {!loading && hasAnyToday && (
          <button
            type="button"
            className="icon-action-btn danger-subtle"
            aria-label="Xoá tất cả món hôm nay"
            onClick={() => setConfirmClearToday(true)}
          >
            Xoá hôm nay
          </button>
        )}
      </div>

      {loading ? (
        <EntryList
          entries={[]}
          loading
          onEdit={(entry) => setEditingEntry(entry)}
          onDelete={(entry) => deleteSingleEntry(entry.id)}
        />
      ) : !hasAnyToday ? (
        <EntryList
          entries={[]}
          onEdit={(entry) => setEditingEntry(entry)}
          onDelete={(entry) => deleteSingleEntry(entry.id)}
        />
      ) : (
        <div className="diary-sections">
          <section className="diary-section" aria-label="Đã ăn hôm nay">
            <header className="diary-section-header">
              <h3>{`Đã ăn (${todayEatenEntries.length})`}</h3>
              {todayTotal > 0 && (
                <span className="entry-group-subtotal">{formatVnd(todayTotal)}</span>
              )}
            </header>
            {todayEatenEntries.length > 0 ? (
              <EntryList
                entries={todayEatenEntries}
                hideGroupHeader
                onEdit={(entry) => setEditingEntry(entry)}
                onDelete={(entry) => deleteSingleEntry(entry.id)}
                deletingId={deletingId}
              />
            ) : (
              <p className="diary-empty-subline">Chưa có món đã ăn nào trong hôm nay.</p>
            )}
          </section>

          <section className="diary-section" aria-label="Sắp ăn hôm nay">
            <header className="diary-section-header">
              <h3>{`Sắp ăn (${todayPlannedEntries.length})`}</h3>
              {todayPlannedTotal > 0 && (
                <span className="diary-planned-subtotal">{formatVnd(todayPlannedTotal)}</span>
              )}
            </header>
            {todayPlannedEntries.length > 0 ? (
              <EntryList
                entries={todayPlannedEntries}
                hideGroupHeader
                onEdit={(entry) => setEditingEntry(entry)}
                onDelete={(entry) => deleteSingleEntry(entry.id)}
                deletingId={deletingId}
              />
            ) : (
              <p className="diary-empty-subline">Chưa có món dự kiến nào trong hôm nay.</p>
            )}
          </section>
        </div>
      )}

      <EntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={saveEditedEntry}
        onDelete={deleteSingleEntry}
      />

      <ConfirmDialog
        open={confirmClearToday}
        title="Xoá toàn bộ chi tiêu hôm nay?"
        message={`Bạn chắc chắn muốn xoá tất cả ${allTodayEntries.length} khoản của hôm nay? Thao tác này không hoàn tác hàng loạt.`}
        confirmLabel="Xoá cả ngày"
        busy={deletingToday}
        onConfirm={handleConfirmClearToday}
        onCancel={() => {
          if (!deletingToday) setConfirmClearToday(false);
        }}
      />
    </div>
  );
}
