import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { SummaryCards, computeDailySpendAverage } from './SummaryCards';

function makeMonthEntry(day: number, amount: number, status: 'eaten' | 'planned' = 'eaten'): FoodEntry {
  const date = new Date(2026, 11, day, 12, 0);
  return {
    id: `e-${day}-${amount}`,
    name: 'cơm gà',
    amount,
    eatenAt: date,
    status,
    category: 'Ăn uống',
    calories: 600,
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
  };
}

describe('SummaryCards', () => {
  it('hiển thị card 7 ngày, Tháng này, Trung bình / ngày và ẩn Dự kiến khi không có planned', () => {
    const fixedNow = new Date(2026, 11, 15, 12, 0);
    render(
      <SummaryCards
        last7DaysTotal={140000}
        monthTotal={450000}
        plannedTotal={0}
        plannedCount={0}
        now={fixedNow}
      />,
    );

    expect(screen.getByText('7 ngày:')).toBeInTheDocument();
    expect(screen.getByText('140.000 đ')).toBeInTheDocument();
    expect(screen.getByText('Tháng này:')).toBeInTheDocument();
    expect(screen.getByText('450.000 đ')).toBeInTheDocument();
    expect(screen.getByText('Trung bình / ngày:')).toBeInTheDocument();
    expect(screen.getByText('30.000 đ/ngày')).toBeInTheDocument();
    expect(screen.queryByText('Dự kiến:')).not.toBeInTheDocument();
  });

  it('tính đúng trung bình mỗi ngày từ ngày đầu có chi tiêu trong tháng đến hôm nay', () => {
    const fixedNow = new Date(2026, 11, 10, 12, 0); // 10/12
    const statsFromDay8 = computeDailySpendAverage(
      180_000,
      180_000,
      [makeMonthEntry(8, 120_000), makeMonthEntry(10, 60_000)],
      fixedNow,
    );

    // Từ 08/12 đến 10/12 là 3 ngày -> 180.000 / 3 = 60.000 đ/ngày
    expect(statsFromDay8.trackedDays).toBe(3);
    expect(statsFromDay8.activeDays).toBe(2);
    expect(statsFromDay8.dailyAverage).toBe(60_000);

    const zeroStats = computeDailySpendAverage(0, 0, [], fixedNow);
    expect(zeroStats.dailyAverage).toBe(0);
    expect(zeroStats.trackedDays).toBe(0);
  });

  it('hiển thị thêm card Dự kiến khi có món planned', () => {
    render(
      <SummaryCards
        last7DaysTotal={120000}
        monthTotal={450000}
        plannedTotal={80000}
        plannedCount={2}
      />,
    );

    expect(screen.getByText('Dự kiến:')).toBeInTheDocument();
    expect(screen.getByText('80.000 đ')).toBeInTheDocument();
    expect(screen.getByText('2 món sắp ăn')).toBeInTheDocument();
  });

  it('hiển thị skeleton khi loading = true', () => {
    render(
      <SummaryCards
        last7DaysTotal={0}
        monthTotal={0}
        plannedTotal={0}
        plannedCount={0}
        loading
      />,
    );

    expect(screen.getByLabelText('Tổng hợp chi tiêu')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('7 ngày:')).not.toBeInTheDocument();
  });
});
