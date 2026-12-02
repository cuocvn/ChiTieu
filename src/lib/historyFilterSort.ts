import { normalizeVietnameseSearch } from './historySuggestions';
import type { EntryStatus, ExpenseCategory } from './parser';
import type { FoodEntry } from '../services/entries';

export type HistoryScope = 'all' | '7days' | 'date';

export type HistorySortField = 'name' | 'amount' | 'time';

export type HistorySortDirection = 'asc' | 'desc';

export interface HistorySortState {
  field: HistorySortField;
  direction: HistorySortDirection;
}

export interface RecentDaySummary {
  dateKey: string;
  shortDate: string;
  shortTitle: string;
  count: number;
  eatenTotal: number;
  plannedCount: number;
}

export interface FilterAndSortHistoryOptions {
  scope: HistoryScope;
  selectedDateKey?: string;
  searchQuery?: string;
  category?: 'all' | ExpenseCategory;
  status?: 'all' | EntryStatus;
  sort: HistorySortState | null;
  now?: Date;
}

export function toHistoryDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Chu kỳ sắp xếp 3 bước cho từng cột:
 * Mặc định (null) -> Tăng dần (asc) -> Giảm dần (desc) -> Mặc định (null).
 */
export function cycleHistorySort(
  current: HistorySortState | null,
  field: HistorySortField,
): HistorySortState | null {
  if (!current || current.field !== field) {
    return { field, direction: 'asc' };
  }
  if (current.direction === 'asc') {
    return { field, direction: 'desc' };
  }
  return null;
}

export function describeHistorySort(sort: HistorySortState | null): string {
  if (!sort) return 'Mặc định (mới nhất trước)';
  const fieldLabel =
    sort.field === 'amount' ? 'Giá' : sort.field === 'name' ? 'Tên' : 'Thời gian';
  if (sort.field === 'name') {
    return `${fieldLabel}: ${sort.direction === 'asc' ? 'A → Z' : 'Z → A'}`;
  }
  if (sort.field === 'time') {
    return `${fieldLabel}: ${sort.direction === 'asc' ? 'Cũ → mới' : 'Mới → cũ'}`;
  }
  return `${fieldLabel}: ${sort.direction === 'asc' ? 'Tăng dần' : 'Giảm dần'}`;
}

/**
 * Tạo danh sách 7 ngày gần nhất (từ hôm nay lùi về 6 ngày trước) kèm tổng tiền & số món mỗi ngày.
 */
export function buildRecent7DaysSummaries(
  entries: FoodEntry[],
  now: Date = new Date(),
): RecentDaySummary[] {
  const bucketMap = new Map<string, { count: number; eatenTotal: number; plannedCount: number }>();

  for (const entry of entries) {
    const key = toHistoryDateKey(entry.eatenAt);
    const current = bucketMap.get(key) ?? { count: 0, eatenTotal: 0, plannedCount: 0 };
    current.count += 1;
    if (entry.status === 'eaten') {
      current.eatenTotal += entry.amount;
    } else {
      current.plannedCount += 1;
    }
    bucketMap.set(key, current);
  }

  const summaries: RecentDaySummary[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dateKey = toHistoryDateKey(dayDate);
    const shortDate = dayDate.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
    });

    let shortTitle: string;
    if (offset === 0) {
      shortTitle = 'Hôm nay';
    } else if (offset === 1) {
      shortTitle = 'Hôm qua';
    } else {
      shortTitle = dayDate.toLocaleDateString('vi-VN', { weekday: 'short' });
    }

    const stats = bucketMap.get(dateKey) ?? { count: 0, eatenTotal: 0, plannedCount: 0 };
    summaries.push({
      dateKey,
      shortDate,
      shortTitle,
      count: stats.count,
      eatenTotal: stats.eatenTotal,
      plannedCount: stats.plannedCount,
    });
  }

  return summaries;
}

export function filterAndSortHistoryEntries(
  entries: FoodEntry[],
  options: FilterAndSortHistoryOptions,
): FoodEntry[] {
  const now = options.now ?? new Date();
  const normalizedQuery = normalizeVietnameseSearch(options.searchQuery ?? '');
  const sevenDayStartMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 6,
  ).getTime();
  const todayEndMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();

  const filtered = entries.filter((entry) => {
    if (options.scope === '7days') {
      const ts = entry.eatenAt.getTime();
      if (ts < sevenDayStartMs || ts > todayEndMs) {
        return false;
      }
    } else if (options.scope === 'date' && options.selectedDateKey) {
      if (toHistoryDateKey(entry.eatenAt) !== options.selectedDateKey) {
        return false;
      }
    }

    if (options.category && options.category !== 'all' && entry.category !== options.category) {
      return false;
    }

    if (options.status && options.status !== 'all' && entry.status !== options.status) {
      return false;
    }

    if (normalizedQuery) {
      const hayName = normalizeVietnameseSearch(entry.name);
      const hayCat = normalizeVietnameseSearch(entry.category);
      const hayNote = normalizeVietnameseSearch(entry.note ?? '');
      if (
        !hayName.includes(normalizedQuery) &&
        !hayCat.includes(normalizedQuery) &&
        !hayNote.includes(normalizedQuery)
      ) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  const sort = options.sort;

  sorted.sort((a, b) => {
    if (!sort) {
      return b.eatenAt.getTime() - a.eatenAt.getTime();
    }

    let cmp = 0;
    if (sort.field === 'amount') {
      cmp = a.amount - b.amount;
    } else if (sort.field === 'name') {
      cmp = a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });
    } else {
      cmp = a.eatenAt.getTime() - b.eatenAt.getTime();
    }

    if (cmp === 0) {
      return b.eatenAt.getTime() - a.eatenAt.getTime();
    }

    return sort.direction === 'asc' ? cmp : -cmp;
  });

  return sorted;
}
