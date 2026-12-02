import { formatCompactVnd, formatVnd } from '../lib/parser';
import type { FoodEntry } from '../services/entries';

export interface SummaryCardsProps {
  last7DaysTotal: number;
  monthTotal: number;
  plannedTotal: number;
  plannedCount: number;
  monthEntries?: FoodEntry[];
  loading?: boolean;
  now?: Date;
}

export interface DailySpendAverageStats {
  dailyAverage: number;
  trackedDays: number;
  activeDays: number;
  last7DaysAverage: number;
}

function toDayStartMs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function computeDailySpendAverage(
  monthTotal: number,
  last7DaysTotal: number,
  monthEntries: FoodEntry[] = [],
  now: Date = new Date(),
): DailySpendAverageStats {
  const safeMonthTotal = Number.isFinite(monthTotal) && monthTotal > 0 ? Math.round(monthTotal) : 0;
  const safe7DaysTotal =
    Number.isFinite(last7DaysTotal) && last7DaysTotal > 0 ? Math.round(last7DaysTotal) : 0;
  const last7DaysAverage = safe7DaysTotal > 0 ? Math.round(safe7DaysTotal / 7) : 0;

  if (safeMonthTotal <= 0) {
    return {
      dailyAverage: 0,
      trackedDays: 0,
      activeDays: 0,
      last7DaysAverage,
    };
  }

  const todayStartMs = toDayStartMs(now);
  const currentMonthStartMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  let earliestDayMs: number | null = null;
  const activeDayKeys = new Set<number>();

  for (const entry of monthEntries) {
    if (entry.status !== 'eaten') continue;
    const dayMs = toDayStartMs(entry.eatenAt);
    if (dayMs > todayStartMs || dayMs < currentMonthStartMs) continue;
    activeDayKeys.add(dayMs);
    if (earliestDayMs === null || dayMs < earliestDayMs) {
      earliestDayMs = dayMs;
    }
  }

  const daysInMonthElapsed = Math.max(1, now.getDate());
  const trackedDays =
    earliestDayMs !== null
      ? Math.min(
          daysInMonthElapsed,
          Math.max(1, Math.round((todayStartMs - earliestDayMs) / 86_400_000) + 1),
        )
      : daysInMonthElapsed;

  return {
    dailyAverage: Math.round(safeMonthTotal / trackedDays),
    trackedDays,
    activeDays: activeDayKeys.size,
    last7DaysAverage,
  };
}

export function SummaryCards({
  last7DaysTotal,
  monthTotal,
  plannedTotal,
  plannedCount,
  monthEntries = [],
  loading = false,
  now,
}: SummaryCardsProps) {
  if (loading) {
    return (
      <section className="summary-grid" aria-label="Tổng hợp chi tiêu" aria-busy="true">
        <div className="summary-card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-line wide" />
        </div>
        <div className="summary-card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-line wide" />
        </div>
        <div className="summary-card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-line wide" />
        </div>
      </section>
    );
  }

  const avgStats = computeDailySpendAverage(monthTotal, last7DaysTotal, monthEntries, now);

  return (
    <section className="summary-grid" aria-label="Tổng hợp chi tiêu">
      <article className="summary-card">
        <span className="summary-label">7 ngày:</span>
        <strong className="summary-value">{formatVnd(last7DaysTotal)}</strong>
        <span className="summary-hint">Đã ăn trong 7 ngày qua</span>
      </article>

      <article className="summary-card">
        <span className="summary-label">Tháng này:</span>
        <strong className="summary-value">{formatVnd(monthTotal)}</strong>
        <span className="summary-hint">Tổng đã ăn tháng hiện tại</span>
      </article>

      <article className="summary-card">
        <span className="summary-label">Trung bình / ngày:</span>
        <strong className="summary-value">{`${formatVnd(avgStats.dailyAverage)}/ngày`}</strong>
        <span className="summary-hint">
          {avgStats.trackedDays > 0
            ? `${avgStats.trackedDays} ngày tháng này${
                avgStats.last7DaysAverage > 0
                  ? ` · 7 ngày TB ${formatCompactVnd(avgStats.last7DaysAverage)}/ngày`
                  : ''
              }`
            : 'Chưa có chi tiêu tháng này'}
        </span>
      </article>

      {plannedCount > 0 && (
        <article className="summary-card summary-card-planned">
          <span className="summary-label">Dự kiến:</span>
          <strong className="summary-value">{formatVnd(plannedTotal)}</strong>
          <span className="summary-hint">{plannedCount} món sắp ăn</span>
        </article>
      )}
    </section>
  );
}
