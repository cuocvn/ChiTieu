import { describe, expect, it } from 'vitest';
import type { FoodEntry } from '../services/entries';
import {
  buildRecent7DaysSummaries,
  cycleHistorySort,
  filterAndSortHistoryEntries,
} from './historyFilterSort';

function makeEntry(overrides: Partial<FoodEntry>): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 2, 12, 0);
  return {
    id: 'e1',
    name: 'cơm gà',
    amount: 30000,
    eatenAt: date,
    status: 'eaten',
    category: 'Ăn uống',
    calories: 600,
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
    ...overrides,
  };
}

describe('historyFilterSort', () => {
  const fixedNow = new Date(2026, 11, 7, 15, 0); // 07/12/2026
  const entries: FoodEntry[] = [
    makeEntry({
      id: '1',
      name: 'Phở bò',
      amount: 45000,
      eatenAt: new Date(2026, 11, 7, 8, 0),
    }),
    makeEntry({
      id: '2',
      name: 'Áo thun',
      amount: 180000,
      category: 'Mua sắm',
      calories: 0,
      eatenAt: new Date(2026, 11, 5, 19, 0),
    }),
    makeEntry({
      id: '3',
      name: 'Bánh mì',
      amount: 20000,
      eatenAt: new Date(2026, 11, 6, 7, 30),
    }),
    makeEntry({
      id: '4',
      name: 'Tiền nhà tháng 11',
      amount: 3000000,
      category: 'Hoá đơn',
      calories: 0,
      eatenAt: new Date(2026, 10, 20, 10, 0),
    }),
  ];

  it('cycleHistorySort xoay vòng đúng 3 lần: Tăng dần -> Giảm dần -> Mặc định -> lặp lại', () => {
    let sort = cycleHistorySort(null, 'amount');
    expect(sort).toEqual({ field: 'amount', direction: 'asc' });

    sort = cycleHistorySort(sort, 'amount');
    expect(sort).toEqual({ field: 'amount', direction: 'desc' });

    sort = cycleHistorySort(sort, 'amount');
    expect(sort).toBeNull();

    sort = cycleHistorySort(sort, 'amount');
    expect(sort).toEqual({ field: 'amount', direction: 'asc' });

    // Đổi sang bấm Tên -> bắt đầu lại ở asc
    sort = cycleHistorySort(sort, 'name');
    expect(sort).toEqual({ field: 'name', direction: 'asc' });
  });

  it('sắp xếp đúng theo Giá, Tên, Thời gian và Mặc định', () => {
    const byPriceAsc = filterAndSortHistoryEntries(entries, {
      scope: 'all',
      sort: { field: 'amount', direction: 'asc' },
      now: fixedNow,
    });
    expect(byPriceAsc.map((e) => e.amount)).toEqual([20000, 45000, 180000, 3000000]);

    const byPriceDesc = filterAndSortHistoryEntries(entries, {
      scope: 'all',
      sort: { field: 'amount', direction: 'desc' },
      now: fixedNow,
    });
    expect(byPriceDesc.map((e) => e.amount)).toEqual([3000000, 180000, 45000, 20000]);

    const byNameAsc = filterAndSortHistoryEntries(entries, {
      scope: 'all',
      sort: { field: 'name', direction: 'asc' },
      now: fixedNow,
    });
    expect(byNameAsc.map((e) => e.name)).toEqual(['Áo thun', 'Bánh mì', 'Phở bò', 'Tiền nhà tháng 11']);

    const byTimeAsc = filterAndSortHistoryEntries(entries, {
      scope: 'all',
      sort: { field: 'time', direction: 'asc' },
      now: fixedNow,
    });
    expect(byTimeAsc.map((e) => e.id)).toEqual(['4', '2', '3', '1']);
  });

  it('lọc đúng 7 ngày gần nhất, chọn riêng từng ngày và tìm kiếm tên/mua sắm', () => {
    const last7Days = filterAndSortHistoryEntries(entries, {
      scope: '7days',
      sort: null,
      now: fixedNow,
    });
    // Loại bỏ id '4' (ngày 20/11)
    expect(last7Days.map((e) => e.id)).toEqual(['1', '3', '2']);

    const specificDay = filterAndSortHistoryEntries(entries, {
      scope: 'date',
      selectedDateKey: '2026-12-05',
      sort: null,
      now: fixedNow,
    });
    expect(specificDay.map((e) => e.name)).toEqual(['Áo thun']);

    const recent7Summaries = buildRecent7DaysSummaries(entries, fixedNow);
    expect(recent7Summaries).toHaveLength(7);
    expect(recent7Summaries[0].shortTitle).toBe('Hôm nay');
    expect(recent7Summaries[0].eatenTotal).toBe(45000);
    expect(recent7Summaries[2].eatenTotal).toBe(180000);
  });
});
