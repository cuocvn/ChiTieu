import { describe, expect, it } from 'vitest';
import type { FoodEntry } from '../services/entries';
import {
  buildSixMonthHeatmapGrid,
  formatHeatmapFullDate,
  getHeatmapColorLevel,
  getMondayFirstRowIndex,
  HEATMAP_COLOR_TIERS,
  HEATMAP_DAY_ROW_LABELS,
} from './spendingHeatmap';

function makeEntry(overrides: Partial<FoodEntry>): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 2, 12, 0);
  return {
    id: 'e1',
    name: 'Cơm tấm',
    amount: 40000,
    eatenAt: date,
    status: 'eaten',
    category: 'Ăn uống',
    calories: 500,
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
    ...overrides,
  };
}

describe('spendingHeatmap', () => {
  it('phân 5 cấp màu đỏ đậm dần từ trắng theo các mốc 0k, 50k, 100k, 150k, 200k, 300k', () => {
    expect(HEATMAP_COLOR_TIERS).toHaveLength(6);
    expect(HEATMAP_COLOR_TIERS[0].color).toBe('#ffffff');
    expect(getHeatmapColorLevel(0)).toBe(0);
    expect(getHeatmapColorLevel(30_000)).toBe(1);
    expect(getHeatmapColorLevel(50_000)).toBe(1);
    expect(getHeatmapColorLevel(80_000)).toBe(2);
    expect(getHeatmapColorLevel(100_000)).toBe(2);
    expect(getHeatmapColorLevel(120_000)).toBe(3);
    expect(getHeatmapColorLevel(150_000)).toBe(3);
    expect(getHeatmapColorLevel(180_000)).toBe(4);
    expect(getHeatmapColorLevel(200_000)).toBe(4);
    expect(getHeatmapColorLevel(250_000)).toBe(5);
    expect(getHeatmapColorLevel(300_000)).toBe(5);
  });

  it('sắp xếp hàng dọc từ Thứ 2 (hàng 1) đến Chủ nhật (hàng 7)', () => {
    expect(HEATMAP_DAY_ROW_LABELS).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);

    // 2026-11-30 là Thứ 2, 2026-12-01 Thứ 3, 2026-12-06 Chủ nhật
    expect(getMondayFirstRowIndex(new Date(2026, 10, 30))).toBe(0);
    expect(getMondayFirstRowIndex(new Date(2026, 11, 1))).toBe(1);
    expect(getMondayFirstRowIndex(new Date(2026, 11, 6))).toBe(6);
  });

  it('dựng lưới 6 tháng gần nhất với tổng hợp chi tiêu theo từng ngày', () => {
    const now = new Date(2026, 11, 2, 9, 0); // 02/12/2026
    const grid = buildSixMonthHeatmapGrid(
      [
        makeEntry({
          id: 'd1-a',
          amount: 50_000,
          eatenAt: new Date(2026, 11, 1, 8, 0),
        }),
        makeEntry({
          id: 'd1-b',
          amount: 100_000,
          eatenAt: new Date(2026, 11, 1, 19, 0),
        }),
        makeEntry({
          id: 'd2-plan',
          amount: 90_000,
          status: 'planned',
          eatenAt: new Date(2026, 11, 2, 18, 0),
        }),
        makeEntry({
          id: 'half-year-ago',
          amount: 250_000,
          eatenAt: new Date(2026, 5, 15, 12, 0),
        }),
      ],
      now,
    );

    expect(grid.rangeStartKey).toBe('2026-06-02');
    expect(grid.rangeEndKey).toBe('2026-12-02');
    expect(grid.columns.every((col) => col.days.length === 7)).toBe(true);
    expect(grid.monthLabels.some((m) => m.label === 'Th12')).toBe(true);

    const dec1 = grid.cellMap['2026-12-01'];
    expect(dec1.eatenTotal).toBe(150_000);
    expect(dec1.level).toBe(3);
    expect(dec1.eatenCount).toBe(2);

    const dec2 = grid.cellMap['2026-12-02'];
    expect(dec2.isToday).toBe(true);
    expect(dec2.eatenTotal).toBe(0);
    expect(dec2.level).toBe(0);
    expect(dec2.plannedCount).toBe(1);

    const jun15 = grid.cellMap['2026-06-15'];
    expect(jun15.eatenTotal).toBe(250_000);
    expect(jun15.level).toBe(5);

    expect(grid.activeDaysCount).toBe(2);
    expect(grid.totalSpent6Months).toBe(400_000);
    expect(formatHeatmapFullDate(new Date(2026, 11, 2))).toBe('Thứ 4, ngày 02/12/2026');
  });
});
