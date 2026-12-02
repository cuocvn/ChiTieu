import { formatCompactVnd, type ExpenseCategory } from './parser';
import type { FoodEntry } from '../services/entries';

export interface HistoryDishSuggestion {
  key: string;
  name: string;
  amount: number;
  category: ExpenseCategory;
  calories: number;
  count: number;
  lastUsedAt: number;
  quickText: string;
  displayLabel: string;
}

export function normalizeVietnameseSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function aggregateHistoryDishes(entries: FoodEntry[]): HistoryDishSuggestion[] {
  const map = new Map<string, HistoryDishSuggestion>();

  const sortedByRecency = [...entries].sort(
    (a, b) => b.eatenAt.getTime() - a.eatenAt.getTime(),
  );

  for (const entry of sortedByRecency) {
    const trimmedName = entry.name.trim();
    if (!trimmedName || entry.amount <= 0) continue;

    const key = normalizeVietnameseSearch(trimmedName);
    const existing = map.get(key);
    const ts = entry.eatenAt.getTime();

    if (!existing) {
      map.set(key, {
        key,
        name: trimmedName,
        amount: entry.amount,
        category: entry.category,
        calories: entry.calories,
        count: 1,
        lastUsedAt: ts,
        quickText: `${trimmedName} ${formatCompactVnd(entry.amount)}`,
        displayLabel: `${trimmedName} (${formatCompactVnd(entry.amount)})`,
      });
    } else {
      existing.count += 1;
    }
  }

  return Array.from(map.values());
}

/**
 * Lấy danh sách món ăn hay dùng nhất từ lịch sử (sắp xếp theo tần suất rồi thời gian gần nhất).
 */
export function buildFrequentItems(
  entries: FoodEntry[],
  limit = 4,
): HistoryDishSuggestion[] {
  return aggregateHistoryDishes(entries)
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.lastUsedAt - a.lastUsedAt;
    })
    .slice(0, limit);
}

/**
 * Lọc gợi ý autocomplete theo chuỗi đang gõ (hỗ trợ gõ không dấu tiếng Việt).
 */
export function filterAutocompleteSuggestions(
  entries: FoodEntry[],
  rawQuery: string,
  limit = 5,
): HistoryDishSuggestion[] {
  const query = normalizeVietnameseSearch(rawQuery);
  if (!query || query.length < 1) {
    return [];
  }

  const all = aggregateHistoryDishes(entries);
  const matches = all.filter((item) => {
    const normalizedName = item.key;
    // Không hiện lại nếu user đã gõ xong cả số tiền trùng khớp hoàn toàn
    if (normalizeVietnameseSearch(item.quickText) === query) {
      return false;
    }
    return normalizedName.includes(query);
  });

  return matches
    .sort((a, b) => {
      const aStarts = a.key.startsWith(query) ? 1 : 0;
      const bStarts = b.key.startsWith(query) ? 1 : 0;
      if (bStarts !== aStarts) return bStarts - aStarts;
      if (b.count !== a.count) return b.count - a.count;
      return b.lastUsedAt - a.lastUsedAt;
    })
    .slice(0, limit);
}
