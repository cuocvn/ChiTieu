import { toHistoryDateKey } from './historyFilterSort';
import type { FoodEntry } from '../services/entries';

export const HEATMAP_DAY_ROW_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export type HeatmapColorLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface HeatmapTierMeta {
  level: HeatmapColorLevel;
  label: string;
  rangeDescription: string;
  color: string;
  borderColor: string;
}

export const HEATMAP_COLOR_TIERS: readonly HeatmapTierMeta[] = [
  {
    level: 0,
    label: '0k',
    rangeDescription: '0đ (chưa chi tiêu)',
    color: '#ffffff',
    borderColor: '#cbd5e1',
  },
  {
    level: 1,
    label: '50k',
    rangeDescription: '1đ – 50.000đ',
    color: '#fecaca',
    borderColor: '#fca5a5',
  },
  {
    level: 2,
    label: '100k',
    rangeDescription: '50.001đ – 100.000đ',
    color: '#fca5a5',
    borderColor: '#f87171',
  },
  {
    level: 3,
    label: '150k',
    rangeDescription: '100.001đ – 150.000đ',
    color: '#f87171',
    borderColor: '#ef4444',
  },
  {
    level: 4,
    label: '200k',
    rangeDescription: '150.001đ – 200.000đ',
    color: '#dc2626',
    borderColor: '#b91c1c',
  },
  {
    level: 5,
    label: '300k+',
    rangeDescription: 'Trên 200.000đ (mốc 300k+)',
    color: '#991b1b',
    borderColor: '#7f1d1d',
  },
] as const;

export interface HeatmapDayCell {
  dateKey: string;
  date: Date;
  inRange: boolean;
  isToday: boolean;
  eatenTotal: number;
  eatenCount: number;
  plannedTotal: number;
  plannedCount: number;
  level: HeatmapColorLevel;
  rowIndex: number; // 0 = T2 ... 6 = CN
}

export interface HeatmapWeekColumn {
  weekIndex: number;
  days: HeatmapDayCell[]; // Always 7 entries (T2 -> CN)
}

export interface HeatmapMonthLabel {
  columnIndex: number;
  label: string;
}

export interface SixMonthHeatmapData {
  columns: HeatmapWeekColumn[];
  monthLabels: HeatmapMonthLabel[];
  rangeStartKey: string;
  rangeEndKey: string;
  totalSpent6Months: number;
  activeDaysCount: number;
  totalDaysCount: number;
  cellMap: Record<string, HeatmapDayCell>;
}

/**
 * Quy đổi tổng tiền chi trong 1 ngày sang 6 cấp màu:
 * - Level 0 (Trắng): 0đ (0k)
 * - Level 1..5 (Đậm dần sang đỏ): mốc 50k, 100k, 150k, 200k, 300k+
 */
export function getHeatmapColorLevel(amount: number): HeatmapColorLevel {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (amount <= 50_000) return 1;
  if (amount <= 100_000) return 2;
  if (amount <= 150_000) return 3;
  if (amount <= 200_000) return 4;
  return 5;
}

/**
 * Trừ số tháng có giới hạn ngày trong tháng đích (tránh lỗi 31/08 -> 03/03).
 */
export function subtractMonthsClamped(date: Date, months: number): Date {
  const firstOfTarget = new Date(date.getFullYear(), date.getMonth() - months, 1);
  const daysInTargetMonth = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0,
  ).getDate();
  return new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth(),
    Math.min(date.getDate(), daysInTargetMonth),
  );
}

/**
 * Index hàng dọc: Thứ 2 = 0 (hàng 1), Thứ 3 = 1 (hàng 2), ..., Chủ nhật = 6 (hàng 7).
 */
export function getMondayFirstRowIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function formatHeatmapFullDate(date: Date): string {
  const weekdayNames = [
    'Chủ nhật',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
  ];
  const weekday = weekdayNames[date.getDay()] ?? '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${weekday}, ngày ${dd}/${mm}/${yyyy}`;
}

export function formatHeatmapDateKey(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateKey;
  }
  const [yyyy, mm, dd] = parts;
  return formatHeatmapFullDate(new Date(yyyy, mm - 1, dd));
}

export function buildSixMonthHeatmapGrid(
  entries: FoodEntry[],
  now: Date = new Date(),
): SixMonthHeatmapData {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = toHistoryDateKey(todayStart);
  const rangeStart = subtractMonthsClamped(todayStart, 6);
  const rangeStartKey = toHistoryDateKey(rangeStart);

  const dayAggregates = new Map<
    string,
    { eatenTotal: number; eatenCount: number; plannedTotal: number; plannedCount: number }
  >();

  for (const entry of entries) {
    const key = toHistoryDateKey(entry.eatenAt);
    const agg = dayAggregates.get(key) ?? {
      eatenTotal: 0,
      eatenCount: 0,
      plannedTotal: 0,
      plannedCount: 0,
    };
    if (entry.status === 'eaten') {
      agg.eatenTotal += entry.amount;
      agg.eatenCount += 1;
    } else {
      agg.plannedTotal += entry.amount;
      agg.plannedCount += 1;
    }
    dayAggregates.set(key, agg);
  }

  const startOffsetToMonday = getMondayFirstRowIndex(rangeStart);
  const gridStart = new Date(
    rangeStart.getFullYear(),
    rangeStart.getMonth(),
    rangeStart.getDate() - startOffsetToMonday,
  );

  const endOffsetToSunday = 6 - getMondayFirstRowIndex(todayStart);
  const gridEnd = new Date(
    todayStart.getFullYear(),
    todayStart.getMonth(),
    todayStart.getDate() + endOffsetToSunday,
  );

  const columns: HeatmapWeekColumn[] = [];
  const monthLabels: HeatmapMonthLabel[] = [];
  const cellMap: Record<string, HeatmapDayCell> = {};

  let totalSpent6Months = 0;
  let activeDaysCount = 0;
  let totalDaysCount = 0;
  let seenMonthKey = '';
  let weekIndex = 0;

  for (
    let cursor = new Date(gridStart);
    cursor.getTime() <= gridEnd.getTime();
    weekIndex += 1
  ) {
    const days: HeatmapDayCell[] = [];
    let firstInRangeDayInWeek: Date | null = null;
    let firstOfMonthInWeek: Date | null = null;

    for (let rowIndex = 0; rowIndex < 7; rowIndex += 1) {
      const cellDate = new Date(cursor);
      const dateKey = toHistoryDateKey(cellDate);
      const inRange =
        cellDate.getTime() >= rangeStart.getTime() &&
        cellDate.getTime() <= todayStart.getTime();

      if (inRange) {
        totalDaysCount += 1;
        if (!firstInRangeDayInWeek) {
          firstInRangeDayInWeek = cellDate;
        }
        if (cellDate.getDate() === 1) {
          firstOfMonthInWeek = cellDate;
        }
      }

      const agg = inRange ? dayAggregates.get(dateKey) : undefined;
      const eatenTotal = agg?.eatenTotal ?? 0;
      const eatenCount = agg?.eatenCount ?? 0;
      const plannedTotal = agg?.plannedTotal ?? 0;
      const plannedCount = agg?.plannedCount ?? 0;
      const level = inRange ? getHeatmapColorLevel(eatenTotal) : 0;

      if (inRange && eatenTotal > 0) {
        totalSpent6Months += eatenTotal;
        activeDaysCount += 1;
      }

      const cell: HeatmapDayCell = {
        dateKey,
        date: cellDate,
        inRange,
        isToday: dateKey === todayKey,
        eatenTotal,
        eatenCount,
        plannedTotal,
        plannedCount,
        level,
        rowIndex,
      };

      if (inRange) {
        cellMap[dateKey] = cell;
      }

      days.push(cell);
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }

    const labelDate = firstOfMonthInWeek ?? (weekIndex === 0 ? firstInRangeDayInWeek : null);
    if (labelDate) {
      const mKey = `${labelDate.getFullYear()}-${labelDate.getMonth() + 1}`;
      if (mKey !== seenMonthKey) {
        // Tránh nhãn đầu tiên đè sát lên nhãn tháng kế tiếp nếu tuần đầu chỉ có 1-2 tuần ngắn
        if (
          monthLabels.length === 1 &&
          monthLabels[0].columnIndex === 0 &&
          weekIndex <= 1
        ) {
          monthLabels.shift();
        }
        monthLabels.push({
          columnIndex: weekIndex,
          label: `Th${labelDate.getMonth() + 1}`,
        });
        seenMonthKey = mKey;
      }
    }

    columns.push({ weekIndex, days });
  }

  return {
    columns,
    monthLabels,
    rangeStartKey,
    rangeEndKey: todayKey,
    totalSpent6Months,
    activeDaysCount,
    totalDaysCount,
    cellMap,
  };
}
