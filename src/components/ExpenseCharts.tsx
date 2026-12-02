import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCategoryMeta } from '../lib/categories';
import { DEFAULT_CATEGORY, formatVnd, type ExpenseCategory } from '../lib/parser';
import type { FoodEntry } from '../services/entries';

export interface ExpenseChartsProps {
  last7DaysEntries: FoodEntry[];
  monthEntries: FoodEntry[];
  loading?: boolean;
  now?: Date;
}

export interface DailySpendPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  total: number;
}

export interface CategoryBreakdownPoint {
  name: ExpenseCategory;
  value: number;
  percentage: number;
  color: string;
  icon: string;
  count: number;
}

function toLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function buildLast7DaysChartData(
  entries: FoodEntry[],
  now: Date = new Date(),
): DailySpendPoint[] {
  const totalsByDay = new Map<string, number>();

  for (const entry of entries) {
    if (entry.status !== 'eaten') continue;
    const key = toLocalDateKey(entry.eatenAt);
    totalsByDay.set(key, (totalsByDay.get(key) ?? 0) + entry.amount);
  }

  const points: DailySpendPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = toLocalDateKey(dayDate);
    const shortDate = dayDate.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
    });
    const fullDate = dayDate.toLocaleDateString('vi-VN', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    });

    points.push({
      dateKey: key,
      label: offset === 0 ? 'Nay' : shortDate,
      fullDate: offset === 0 ? `Hôm nay (${shortDate})` : fullDate,
      total: totalsByDay.get(key) ?? 0,
    });
  }

  return points;
}

export function buildMonthlyCategoryChartData(entries: FoodEntry[]): CategoryBreakdownPoint[] {
  const totals = new Map<ExpenseCategory, { value: number; count: number }>();
  let grandTotal = 0;

  for (const entry of entries) {
    if (entry.status !== 'eaten') continue;
    const category = entry.category ?? DEFAULT_CATEGORY;
    const current = totals.get(category) ?? { value: 0, count: 0 };
    current.value += entry.amount;
    current.count += 1;
    totals.set(category, current);
    grandTotal += entry.amount;
  }

  if (grandTotal <= 0) {
    return [];
  }

  return Array.from(totals.entries())
    .map(([category, stats]) => {
      const meta = getCategoryMeta(category);
      return {
        name: category,
        value: stats.value,
        percentage: Math.round((stats.value / grandTotal) * 100),
        color: meta.color,
        icon: meta.icon,
        count: stats.count,
      };
    })
    .sort((a, b) => b.value - a.value);
}

function formatCompactAxisVnd(value: number): string {
  if (value === 0) return '0';
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return String(value);
}

interface TooltipPayloadEntry<T> {
  payload?: T;
}

function DailyBarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadEntry<DailySpendPoint>>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{point.fullDate}</div>
      <div className="chart-tooltip-value">{formatVnd(point.total)}</div>
    </div>
  );
}

function CategoryPieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadEntry<CategoryBreakdownPoint>>;
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">
        {item.icon} {item.name} ({item.percentage}%)
      </div>
      <div className="chart-tooltip-value">
        {formatVnd(item.value)} · {item.count} khoản
      </div>
    </div>
  );
}

export function ExpenseCharts({
  last7DaysEntries,
  monthEntries,
  loading = false,
  now,
}: ExpenseChartsProps) {
  const dailyData = useMemo(
    () => buildLast7DaysChartData(last7DaysEntries, now),
    [last7DaysEntries, now],
  );
  const categoryData = useMemo(
    () => buildMonthlyCategoryChartData(monthEntries),
    [monthEntries],
  );

  const sevenDayTotal = useMemo(
    () => dailyData.reduce((sum, item) => sum + item.total, 0),
    [dailyData],
  );
  const dailyAverage = Math.round(sevenDayTotal / 7);

  if (loading) {
    return (
      <section className="charts-grid" aria-label="Biểu đồ thống kê chi tiêu" aria-busy="true">
        <div className="chart-card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-chart-box" />
        </div>
        <div className="chart-card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-chart-box" />
        </div>
      </section>
    );
  }

  return (
    <section className="charts-grid" aria-label="Biểu đồ thống kê chi tiêu">
      <article className="chart-card">
        <header className="chart-card-header">
          <div>
            <h3>Chi tiêu 7 ngày gần nhất</h3>
            <p className="subtitle">Trung bình {formatVnd(dailyAverage)}/ngày</p>
          </div>
          <span className="chart-total-pill">{formatVnd(sevenDayTotal)}</span>
        </header>

        <div className="chart-canvas">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactAxisVnd}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                content={<DailyBarTooltip />}
                cursor={{ fill: 'var(--accent-soft)' }}
              />
              <Bar dataKey="total" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>

      <article className="chart-card">
        <header className="chart-card-header">
          <div>
            <h3>Tỷ lệ danh mục tháng này</h3>
            <p className="subtitle">Phân bổ theo loại chi tiêu đã ghi</p>
          </div>
        </header>

        {categoryData.length === 0 ? (
          <div className="chart-empty-state">
            <p className="subtitle">Chưa có khoản chi tiêu nào trong tháng này để vẽ biểu đồ.</p>
          </div>
        ) : (
          <div className="pie-layout">
            <div className="pie-canvas">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {categoryData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CategoryPieTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <ul className="category-legend" aria-label="Chi tiết tỷ lệ danh mục">
              {categoryData.map((item) => (
                <li key={item.name} className="category-legend-item">
                  <div className="category-legend-left">
                    <span
                      className="legend-dot"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="legend-name">
                      {item.icon} {item.name}
                    </span>
                  </div>
                  <div className="category-legend-right">
                    <span className="legend-percent">{item.percentage}%</span>
                    <strong className="legend-amount">{formatVnd(item.value)}</strong>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </section>
  );
}
