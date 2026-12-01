import { formatVnd } from '../lib/parser';

export interface SummaryCardsProps {
  last7DaysTotal: number;
  monthTotal: number;
  plannedTotal: number;
  plannedCount: number;
  loading?: boolean;
}

export function SummaryCards({
  last7DaysTotal,
  monthTotal,
  plannedTotal,
  plannedCount,
  loading = false,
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
      </section>
    );
  }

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
