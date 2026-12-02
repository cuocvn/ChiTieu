import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Search,
} from 'lucide-react';
import { useInRouterContext, useSearchParams } from 'react-router-dom';
import { EntryModal } from '../components/EntryModal';
import { SpendingHeatmapCalendar } from '../components/SpendingHeatmapCalendar';
import { useAppData } from '../contexts/AppDataContext';
import { useToast } from '../contexts/ToastContext';
import { getCategoryMeta } from '../lib/categories';
import {
  buildRecent7DaysSummaries,
  cycleHistorySort,
  describeHistorySort,
  filterAndSortHistoryEntries,
  toHistoryDateKey,
  type HistoryScope,
  type HistorySortField,
  type HistorySortState,
} from '../lib/historyFilterSort';
import {
  EXPENSE_CATEGORIES,
  formatCompactVnd,
  formatVnd,
  type ExpenseCategory,
} from '../lib/parser';
import { formatHeatmapDateKey } from '../lib/spendingHeatmap';
import type { FoodEntry } from '../services/entries';

function HistoryDateQuerySync({
  onDateFromQuery,
}: {
  onDateFromQuery: (dateKey: string) => void;
}) {
  const [searchParams] = useSearchParams();
  const lastAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    const dateParam = searchParams.get('date');
    if (
      dateParam &&
      /^\d{4}-\d{2}-\d{2}$/.test(dateParam) &&
      lastAppliedRef.current !== dateParam
    ) {
      lastAppliedRef.current = dateParam;
      onDateFromQuery(dateParam);
    }
  }, [onDateFromQuery, searchParams]);

  return null;
}

const SORT_FIELDS: ReadonlyArray<{ field: HistorySortField; label: string }> = [
  { field: 'name', label: 'Tên' },
  { field: 'amount', label: 'Giá' },
  { field: 'time', label: 'Thời gian' },
];

function formatDateTimeCell(date: Date, currentYear: number): string {
  const timeStr = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateStr = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: date.getFullYear() === currentYear ? undefined : 'numeric',
  });
  return `${timeStr} · ${dateStr}`;
}

export function HistoryPage() {
  const {
    allUniqueEntries,
    loading,
    deletingId,
    saveEditedEntry,
    deleteSingleEntry,
  } = useAppData();
  const { showToast } = useToast();

  const [scope, setScope] = useState<HistoryScope>('all');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toHistoryDateKey(new Date()));
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [sort, setSort] = useState<HistorySortState | null>(null);
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const inRouter = useInRouterContext();
  const detailSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!editingEntry) return;
    const stillExists = allUniqueEntries.some((item) => item.id === editingEntry.id);
    if (!stillExists) {
      setEditingEntry(null);
      showToast({
        type: 'info',
        message: `"${editingEntry.name}" vừa được xoá từ thiết bị khác.`,
      });
    }
  }, [allUniqueEntries, editingEntry, showToast]);

  const recent7Days = useMemo(
    () => buildRecent7DaysSummaries(allUniqueEntries),
    [allUniqueEntries],
  );

  const filteredEntries = useMemo(
    () =>
      filterAndSortHistoryEntries(allUniqueEntries, {
        scope,
        selectedDateKey,
        searchQuery,
        category: categoryFilter,
        sort,
      }),
    [allUniqueEntries, categoryFilter, scope, searchQuery, selectedDateKey, sort],
  );

  const filteredEatenTotal = useMemo(
    () =>
      filteredEntries.reduce(
        (sum, item) => (item.status === 'eaten' ? sum + item.amount : sum),
        0,
      ),
    [filteredEntries],
  );

  const currentYear = new Date().getFullYear();
  const sortDescription = describeHistorySort(sort);

  const handleSelectDayPill = (dateKey: string) => {
    if (scope === 'date' && selectedDateKey === dateKey) {
      setScope('7days');
      return;
    }
    setSelectedDateKey(dateKey);
    setScope('date');
  };

  const handleDateInputChange = (nextDate: string) => {
    if (!nextDate) {
      setScope('all');
      return;
    }
    setSelectedDateKey(nextDate);
    setScope('date');
  };

  const handleSortClick = (field: HistorySortField) => {
    setSort((prev) => cycleHistorySort(prev, field));
  };

  const handleResetFilters = () => {
    setScope('all');
    setSearchQuery('');
    setCategoryFilter('all');
    setSort(null);
  };

  const handleOpenHeatmapDayDetail = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
    setScope('date');
    setSearchQuery('');
    setCategoryFilter('all');
    detailSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, []);

  const selectedDateFullLabel = useMemo(
    () => formatHeatmapDateKey(selectedDateKey),
    [selectedDateKey],
  );

  return (
    <div className="tab-page">
      {inRouter && <HistoryDateQuerySync onDateFromQuery={handleOpenHeatmapDayDetail} />}

      <header className="tab-page-header">
        <h1 className="tab-page-title">Lịch sử tổng</h1>
        <p className="subtitle">
          Xem toàn bộ đã ăn / đã mua, điểm danh 6 tháng, lọc 7 ngày gần nhất và sắp xếp tuỳ ý
        </p>
      </header>

      <SpendingHeatmapCalendar
        entries={allUniqueEntries}
        loading={loading}
        activeDateKey={scope === 'date' ? selectedDateKey : null}
        onOpenDayDetail={handleOpenHeatmapDayDetail}
      />

      <section className="history-controls-card" aria-label="Bộ lọc và chọn ngày">
        <div className="history-scope-row">
          <div className="filter-pills" role="group" aria-label="Phạm vi thời gian">
            <button
              type="button"
              className={`filter-pill ${scope === 'all' ? 'active' : ''}`}
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              Tất cả
            </button>
            <button
              type="button"
              className={`filter-pill ${scope === '7days' ? 'active' : ''}`}
              aria-pressed={scope === '7days'}
              onClick={() => setScope('7days')}
            >
              7 ngày gần nhất
            </button>
          </div>

          <label className="history-date-picker-label">
            <Calendar size={15} aria-hidden />
            <span>Chọn ngày:</span>
            <input
              type="date"
              aria-label="Chọn ngày xem chi tiêu"
              value={scope === 'date' ? selectedDateKey : ''}
              onChange={(e) => handleDateInputChange(e.target.value)}
            />
          </label>
        </div>

        <div className="recent-days-strip" role="group" aria-label="Chọn nhanh 7 ngày gần nhất">
          {recent7Days.map((day) => {
            const isActiveDay = scope === 'date' && selectedDateKey === day.dateKey;
            return (
              <button
                key={day.dateKey}
                type="button"
                className={`recent-day-pill ${isActiveDay ? 'active' : ''}`}
                aria-pressed={isActiveDay}
                aria-label={`Xem ngày ${day.shortTitle} ${day.shortDate}`}
                onClick={() => handleSelectDayPill(day.dateKey)}
              >
                <span className="recent-day-title">{day.shortTitle}</span>
                <span className="recent-day-date">{day.shortDate}</span>
                <span className="recent-day-amount">
                  {day.eatenTotal > 0
                    ? formatCompactVnd(day.eatenTotal)
                    : day.count > 0
                      ? `${day.count} món`
                      : '0đ'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="history-search-row">
          <div className="history-search-box">
            <Search size={16} className="history-search-icon" aria-hidden />
            <input
              type="text"
              className="history-search-input"
              aria-label="Tìm món ăn hoặc khoản đã mua"
              placeholder="Tìm tên món, đồ mua, ghi chú..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="ghost-btn compact"
                aria-label="Xoá từ khoá tìm kiếm"
                onClick={() => setSearchQuery('')}
              >
                ×
              </button>
            )}
          </div>

          <div className="history-category-pills" role="group" aria-label="Lọc theo danh mục">
            <button
              type="button"
              className={`pill-toggle ${categoryFilter === 'all' ? 'active' : ''}`}
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
            >
              Tất cả
            </button>
            {EXPENSE_CATEGORIES.map((cat) => {
              const meta = getCategoryMeta(cat);
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`pill-toggle ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {`${meta.icon} ${cat}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="history-sort-bar" aria-label="Sắp xếp danh sách">
          <div className="history-sort-buttons" role="group" aria-label="Tiêu chí sắp xếp">
            <span className="summary-hint">Sắp xếp:</span>
            {SORT_FIELDS.map(({ field, label }) => {
              const isActiveField = sort?.field === field;
              const direction = isActiveField ? sort.direction : null;
              return (
                <button
                  key={field}
                  type="button"
                  className={`sort-btn ${isActiveField ? 'active' : ''}`}
                  aria-label={`Sắp xếp theo ${label}`}
                  onClick={() => handleSortClick(field)}
                >
                  <span>{label}</span>
                  {direction === 'asc' ? (
                    <ArrowUp size={14} aria-hidden />
                  ) : direction === 'desc' ? (
                    <ArrowDown size={14} aria-hidden />
                  ) : (
                    <ArrowUpDown size={14} aria-hidden />
                  )}
                </button>
              );
            })}
          </div>

          <div className="history-result-meta">
            <span className="summary-hint">{sortDescription}</span>
            <strong className="history-result-total">
              {`${filteredEntries.length} món · ${formatVnd(filteredEatenTotal)}`}
            </strong>
          </div>
        </div>
      </section>

      {loading ? (
        <section className="entry-groups" aria-label="Đang tải lịch sử" aria-busy="true">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="entry-group-card skeleton-card">
              <div className="skeleton-line short" />
              <div className="skeleton-row">
                <div className="skeleton-line medium" />
                <div className="skeleton-line tiny" />
              </div>
            </div>
          ))}
        </section>
      ) : filteredEntries.length === 0 ? (
        <section
          ref={detailSectionRef}
          className="empty-state-card"
          aria-label="Không có lịch sử phù hợp"
        >
          <div className="empty-icon" aria-hidden="true">
            📜
          </div>
          <h3>
            {scope === 'date'
              ? `Không có khoản chi nào trong ${selectedDateFullLabel}`
              : 'Không có khoản chi tiêu nào trong mục này'}
          </h3>
          <p className="subtitle">Thử chọn ngày khác, mở rộng 7 ngày hoặc xoá bộ lọc.</p>
          {(scope !== 'all' || searchQuery || categoryFilter !== 'all' || sort !== null) && (
            <button
              type="button"
              className="secondary-btn compact history-reset-btn"
              onClick={handleResetFilters}
            >
              Xem tất cả lịch sử
            </button>
          )}
        </section>
      ) : (
        <section
          ref={detailSectionRef}
          className="entry-group-card"
          aria-label="Danh sách lịch sử chi tiêu"
        >
          {scope === 'date' && (
            <div className="history-day-detail-header">
              <div>
                <h2 className="history-day-detail-title">
                  {`Chi tiết ${selectedDateFullLabel}`}
                </h2>
                <span className="summary-hint">
                  {`${filteredEntries.length} món · Tổng đã chi ${formatVnd(filteredEatenTotal)}`}
                </span>
              </div>
              <button
                type="button"
                className="ghost-btn compact"
                onClick={() => setScope('all')}
              >
                Xem tất cả
              </button>
            </div>
          )}
          <ul className="entry-items-list">
            {filteredEntries.map((entry) => {
              const catMeta = getCategoryMeta(entry.category);
              const isDeleting = deletingId === entry.id;
              const isConfirming = confirmDeleteId === entry.id;

              return (
                <li key={entry.id} className="entry-row">
                  <div className="entry-row-main">
                    <span className="entry-time history-datetime">
                      {formatDateTimeCell(entry.eatenAt, currentYear)}
                    </span>

                    <div className="entry-info">
                      <div className="entry-title-line">
                        <span className="entry-name">{entry.name}</span>
                        <span className="category-badge compact" style={{ borderColor: catMeta.color }}>
                          <span aria-hidden="true">{catMeta.icon}</span>
                          {catMeta.label}
                        </span>
                        {entry.status === 'planned' && (
                          <span className="status-badge status-planned">Sắp ăn</span>
                        )}
                        {entry.hasPendingWrites && (
                          <span className="sync-pill">Chờ đồng bộ</span>
                        )}
                      </div>
                      {entry.note && <p className="entry-note">{entry.note}</p>}
                    </div>
                  </div>

                  <div className="entry-row-right">
                    <div className="entry-metrics">
                      <strong className="entry-amount">{formatVnd(entry.amount)}</strong>
                      {(entry.calories > 0 || entry.category === 'Ăn uống') && (
                        <span className="entry-calories">{`${entry.calories} kcal`}</span>
                      )}
                    </div>

                    <div className="entry-row-actions">
                      <button
                        type="button"
                        className="icon-action-btn"
                        aria-label={`Sửa ${entry.name}`}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setEditingEntry(entry);
                        }}
                        disabled={isDeleting}
                      >
                        Sửa
                      </button>

                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            className="icon-action-btn danger"
                            aria-label={`Xác nhận xoá ${entry.name}`}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void deleteSingleEntry(entry.id);
                            }}
                            disabled={isDeleting}
                          >
                            {isDeleting ? 'Đang xoá...' : 'Chắc chắn?'}
                          </button>
                          <button
                            type="button"
                            className="icon-action-btn"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={isDeleting}
                          >
                            Huỷ
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="icon-action-btn danger-subtle"
                          aria-label={`Xoá ${entry.name}`}
                          onClick={() => setConfirmDeleteId(entry.id)}
                          disabled={isDeleting}
                        >
                          Xoá
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <EntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={saveEditedEntry}
        onDelete={deleteSingleEntry}
      />
    </div>
  );
}
