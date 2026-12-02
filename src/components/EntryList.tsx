import { useMemo, useState } from 'react';
import { getCategoryMeta } from '../lib/categories';
import { formatVnd } from '../lib/parser';
import type { FoodEntry } from '../services/entries';

export interface EntryListProps {
  entries: FoodEntry[];
  loading?: boolean;
  onEdit: (entry: FoodEntry) => void;
  onDelete: (entry: FoodEntry) => Promise<void> | void;
  onDeleteDay?: (group: DayGroup) => void;
  deletingId?: string | null;
  hideGroupHeader?: boolean;
}

export interface DayGroup {
  dateKey: string;
  title: string;
  eatenSubtotal: number;
  eatenCaloriesSubtotal: number;
  items: FoodEntry[];
}

function toLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDayGroupTitle(date: Date, now: Date): string {
  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.round((targetDay - today) / 86_400_000);

  const formattedDate = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });

  if (diffDays === 0) return `Hôm nay · ${formattedDate}`;
  if (diffDays === -1) return `Hôm qua · ${formattedDate}`;
  if (diffDays === 1) return `Ngày mai · ${formattedDate}`;

  const weekday = date.toLocaleDateString('vi-VN', { weekday: 'long' });
  const capitalized = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capitalized} · ${formattedDate}`;
}

export function groupEntriesByDay(entries: FoodEntry[], now: Date = new Date()): DayGroup[] {
  const groupsMap = new Map<string, DayGroup>();

  const sorted = [...entries].sort((a, b) => b.eatenAt.getTime() - a.eatenAt.getTime());

  for (const entry of sorted) {
    const key = toLocalDateKey(entry.eatenAt);
    let group = groupsMap.get(key);
    if (!group) {
      group = {
        dateKey: key,
        title: formatDayGroupTitle(entry.eatenAt, now),
        eatenSubtotal: 0,
        eatenCaloriesSubtotal: 0,
        items: [],
      };
      groupsMap.set(key, group);
    }
    group.items.push(entry);
    if (entry.status === 'eaten') {
      group.eatenSubtotal += entry.amount;
      group.eatenCaloriesSubtotal += entry.calories;
    }
  }

  return Array.from(groupsMap.values());
}

function formatTime24h(date: Date): string {
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function EntryList({
  entries,
  loading = false,
  onEdit,
  onDelete,
  onDeleteDay,
  deletingId = null,
  hideGroupHeader = false,
}: EntryListProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const dayGroups = useMemo(() => groupEntriesByDay(entries), [entries]);

  if (loading) {
    return (
      <section className="entry-groups" aria-label="Danh sách chi tiêu" aria-busy="true">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="entry-group-card skeleton-card">
            <div className="skeleton-line short" />
            <div className="skeleton-row">
              <div className="skeleton-line medium" />
              <div className="skeleton-line tiny" />
            </div>
            <div className="skeleton-row">
              <div className="skeleton-line wide" />
              <div className="skeleton-line tiny" />
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (dayGroups.length === 0) {
    return (
      <section className="empty-state-card" aria-label="Danh sách trống">
        <div className="empty-icon" aria-hidden="true">
          🐱🍽️
        </div>
        <h3>Hôm nay ăn gì chưa ghi ta?</h3>
        <p className="subtitle">
          Gõ món đầu tiên vào ô phía trên (VD: <code>cơm gà 30k</code> hoặc{' '}
          <code>cơm gà 30k, trà đá 5k</code>) rồi bấm <strong>Enter</strong> là lưu ngay!
        </p>
      </section>
    );
  }

  const handleConfirmDelete = async (entry: FoodEntry) => {
    setConfirmDeleteId(null);
    await onDelete(entry);
  };

  return (
    <section className="entry-groups" aria-label="Danh sách chi tiêu theo ngày">
      {dayGroups.map((group) => (
        <article key={group.dateKey} className="entry-group-card">
          {!hideGroupHeader && (
            <header className="entry-group-header">
              <h3>{group.title}</h3>
              <div className="entry-group-meta">
                {group.eatenCaloriesSubtotal > 0 && (
                  <span className="entry-group-calories">{`${group.eatenCaloriesSubtotal} kcal`}</span>
                )}
                {group.eatenSubtotal > 0 && (
                  <span className="entry-group-subtotal">{formatVnd(group.eatenSubtotal)}</span>
                )}
                {onDeleteDay && (
                  <button
                    type="button"
                    className="icon-action-btn danger-subtle"
                    aria-label={`Xoá cả ngày ${group.title}`}
                    onClick={() => onDeleteDay(group)}
                  >
                    Xoá ngày
                  </button>
                )}
              </div>
            </header>
          )}

          <ul className="entry-items-list">
            {group.items.map((entry) => {
              const isDeleting = deletingId === entry.id;
              const isConfirming = confirmDeleteId === entry.id;
              const catMeta = getCategoryMeta(entry.category);

              return (
                <li key={entry.id} className="entry-row">
                  <div className="entry-row-main">
                    <span className="entry-time">{formatTime24h(entry.eatenAt)}</span>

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
                          <span className="sync-pill" title="Đang chờ đồng bộ lên máy chủ">
                            Chờ đồng bộ
                          </span>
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
                          onEdit(entry);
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
                            onClick={() => void handleConfirmDelete(entry)}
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
        </article>
      ))}
    </section>
  );
}
