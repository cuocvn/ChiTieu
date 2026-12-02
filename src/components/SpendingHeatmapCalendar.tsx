import { CalendarDays, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatVnd } from '../lib/parser';
import {
  buildSixMonthHeatmapGrid,
  formatHeatmapFullDate,
  HEATMAP_COLOR_TIERS,
  HEATMAP_DAY_ROW_LABELS,
  type HeatmapDayCell,
} from '../lib/spendingHeatmap';
import type { FoodEntry } from '../services/entries';

export interface SpendingHeatmapCalendarProps {
  entries: FoodEntry[];
  loading?: boolean;
  activeDateKey?: string | null;
  onOpenDayDetail: (dateKey: string) => void;
  now?: Date;
}

export function SpendingHeatmapCalendar({
  entries,
  loading = false,
  activeDateKey = null,
  onOpenDayDetail,
  now,
}: SpendingHeatmapCalendarProps) {
  const [previewDateKey, setPreviewDateKey] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const heatmap = useMemo(
    () => buildSixMonthHeatmapGrid(entries, now),
    [entries, now],
  );

  const monthLabelMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of heatmap.monthLabels) {
      map.set(item.columnIndex, item.label);
    }
    return map;
  }, [heatmap.monthLabels]);

  const previewCell: HeatmapDayCell | null =
    previewDateKey && heatmap.cellMap[previewDateKey]
      ? heatmap.cellMap[previewDateKey]
      : null;

  // Cuộn về mép phải (tuần gần nhất) khi tải xong trên màn hình nhỏ
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || loading) return;
    el.scrollLeft = el.scrollWidth;
  }, [loading, heatmap.columns.length]);

  const handleCellClick = (cell: HeatmapDayCell) => {
    if (!cell.inRange) return;
    if (previewDateKey === cell.dateKey) {
      onOpenDayDetail(cell.dateKey);
      return;
    }
    setPreviewDateKey(cell.dateKey);
  };

  if (loading) {
    return (
      <section className="heatmap-card" aria-label="Bản đồ chi tiêu 6 tháng" aria-busy="true">
        <div className="heatmap-header">
          <div className="skeleton-line short" />
        </div>
        <div className="heatmap-skeleton-box skeleton-line" />
      </section>
    );
  }

  return (
    <section className="heatmap-card" aria-label="Bản đồ chi tiêu 6 tháng">
      <div className="heatmap-header">
        <div className="heatmap-title-group">
          <h2 className="heatmap-title">
            <CalendarDays size={18} aria-hidden="true" />
            <span>Điểm danh chi tiêu 6 tháng</span>
          </h2>
          <p className="summary-hint">
            {`${heatmap.activeDaysCount}/${heatmap.totalDaysCount} ngày có chi · Tổng ${formatVnd(
              heatmap.totalSpent6Months,
            )}`}
          </p>
        </div>
      </div>

      <div ref={scrollContainerRef} className="heatmap-scroll-container">
        <div className="heatmap-matrix" role="grid" aria-label="Lưới chi tiêu 6 tháng theo thứ">
          <div className="heatmap-weekdays" aria-hidden="true">
            <span className="heatmap-month-cell" />
            {HEATMAP_DAY_ROW_LABELS.map((label) => (
              <span key={label} className="heatmap-weekday-label">
                {label}
              </span>
            ))}
          </div>

          <div className="heatmap-columns-wrap">
            {heatmap.columns.map((col) => {
              const monthLabel = monthLabelMap.get(col.weekIndex) ?? '';
              return (
                <div key={col.weekIndex} className="heatmap-week-col" role="rowgroup">
                  <span className="heatmap-month-cell" aria-hidden="true">
                    {monthLabel}
                  </span>
                  {col.days.map((cell) => {
                    if (!cell.inRange) {
                      return (
                        <span
                          key={cell.dateKey}
                          className="heatmap-cell heatmap-cell-spacer"
                          aria-hidden="true"
                        />
                      );
                    }

                    const tier = HEATMAP_COLOR_TIERS[cell.level];
                    const isPreviewed = previewDateKey === cell.dateKey;
                    const isActiveDetail = activeDateKey === cell.dateKey;
                    const fullDateText = formatHeatmapFullDate(cell.date);
                    const cellLabel = `${fullDateText} · ${formatVnd(cell.eatenTotal)}`;

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        className={`heatmap-cell${isPreviewed ? ' is-previewed' : ''}${
                          isActiveDetail ? ' is-active-detail' : ''
                        }${cell.isToday ? ' is-today' : ''}`}
                        style={{
                          backgroundColor: tier.color,
                          borderColor: tier.borderColor,
                        }}
                        data-level={cell.level}
                        data-date-key={cell.dateKey}
                        aria-pressed={isPreviewed}
                        aria-label={cellLabel}
                        title={cellLabel}
                        onClick={() => handleCellClick(cell)}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="heatmap-footer">
        <div className="heatmap-preview-banner" aria-live="polite">
          {previewCell ? (
            <>
              <div className="heatmap-preview-info">
                <strong className="heatmap-preview-date">
                  {formatHeatmapFullDate(previewCell.date)}
                </strong>
                <span className="heatmap-preview-amount">
                  {previewCell.eatenTotal > 0
                    ? `${formatVnd(previewCell.eatenTotal)} · ${previewCell.eatenCount} món`
                    : '0đ · Chưa chi tiêu'}
                  {previewCell.plannedCount > 0 ? ` · ${previewCell.plannedCount} sắp ăn` : ''}
                </span>
                <span className="heatmap-preview-hint">
                  Ấn thêm 1 lần vào ô này để vào chi tiết sài gì
                </span>
              </div>
              <button
                type="button"
                className="secondary-btn compact heatmap-detail-btn"
                onClick={() => onOpenDayDetail(previewCell.dateKey)}
              >
                <span>Xem chi tiết</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </>
          ) : (
            <span className="summary-hint">
              Ấn vào 1 ô để xem ngày bao nhiêu · Ấn thêm 1 lần nữa để xem chi tiết ngày đó sài gì
            </span>
          )}
        </div>

        <div className="heatmap-legend" aria-label="Thang màu mức chi tiêu">
          <span className="heatmap-legend-edge">Ít</span>
          {HEATMAP_COLOR_TIERS.map((tier) => (
            <span
              key={tier.level}
              className="heatmap-legend-item"
              title={tier.rangeDescription}
            >
              <span
                className="heatmap-legend-swatch"
                style={{
                  backgroundColor: tier.color,
                  borderColor: tier.borderColor,
                }}
                aria-hidden="true"
              />
              <span className="heatmap-legend-label">{tier.label}</span>
            </span>
          ))}
          <span className="heatmap-legend-edge">Nhiều</span>
        </div>
      </div>
    </section>
  );
}
