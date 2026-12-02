import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import {
  ExpenseCharts,
  buildLast7DaysChartData,
  buildMonthlyCategoryChartData,
} from './ExpenseCharts';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 400, height: 210 }}>{children}</div>
    ),
  };
});

function makeEntry(overrides: Partial<FoodEntry> = {}): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 1, 12, 0, 0, 0);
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

describe('ExpenseCharts & aggregation helpers', () => {
  it('buildLast7DaysChartData tạo đủ 7 ngày liên tiếp và chỉ tính món eaten', () => {
    const now = new Date(2026, 11, 7, 12, 0, 0, 0);
    const data = buildLast7DaysChartData(
      [
        makeEntry({ id: '1', amount: 30000, eatenAt: new Date(2026, 11, 7, 10, 0) }),
        makeEntry({ id: '2', amount: 25000, eatenAt: new Date(2026, 11, 7, 18, 0) }),
        makeEntry({ id: '3', amount: 100000, eatenAt: new Date(2026, 11, 5, 8, 0) }),
        makeEntry({
          id: '4',
          amount: 45000,
          eatenAt: new Date(2026, 11, 7, 20, 0),
          status: 'planned',
        }),
      ],
      now,
    );

    expect(data).toHaveLength(7);
    expect(data[0].dateKey).toBe('2026-12-01');
    expect(data[0].total).toBe(0);
    expect(data[4].dateKey).toBe('2026-12-05');
    expect(data[4].total).toBe(100000);
    expect(data[6].dateKey).toBe('2026-12-07');
    expect(data[6].label).toBe('Nay');
    expect(data[6].total).toBe(55000);
  });

  it('buildMonthlyCategoryChartData tính tổng, phần trăm và sắp xếp giảm dần theo category', () => {
    const breakdown = buildMonthlyCategoryChartData([
      makeEntry({ id: '1', amount: 150000, category: 'Ăn uống' }),
      makeEntry({ id: '2', amount: 50000, category: 'Ăn uống' }),
      makeEntry({ id: '3', amount: 200000, category: 'Đi lại' }),
      makeEntry({ id: '4', amount: 100000, category: 'Mua sắm' }),
      makeEntry({ id: '5', amount: 999000, category: 'Khác', status: 'planned' }),
    ]);

    expect(breakdown).toHaveLength(3);
    expect(breakdown[0]).toMatchObject({ name: 'Ăn uống', value: 200000, percentage: 40, count: 2 });
    expect(breakdown[1]).toMatchObject({ name: 'Đi lại', value: 200000, percentage: 40, count: 1 });
    expect(breakdown[2]).toMatchObject({ name: 'Mua sắm', value: 100000, percentage: 20, count: 1 });
  });

  it('hiển thị biểu đồ 7 ngày, danh mục tháng và trạng thái skeleton/rỗng', () => {
    const now = new Date(2026, 11, 7, 12, 0, 0, 0);
    const { rerender } = render(<ExpenseCharts last7DaysEntries={[]} monthEntries={[]} loading now={now} />);
    expect(screen.getByLabelText('Biểu đồ thống kê chi tiêu')).toHaveAttribute('aria-busy', 'true');

    rerender(<ExpenseCharts last7DaysEntries={[]} monthEntries={[]} now={now} />);
    expect(screen.getByText('Chi tiêu 7 ngày gần nhất')).toBeInTheDocument();
    expect(screen.getByText(/chưa có khoản chi tiêu nào trong tháng này/i)).toBeInTheDocument();

    const entries = [
      makeEntry({ id: '1', amount: 120000, category: 'Ăn uống', eatenAt: now }),
      makeEntry({ id: '2', amount: 80000, category: 'Đi lại', eatenAt: now }),
    ];
    rerender(<ExpenseCharts last7DaysEntries={entries} monthEntries={entries} now={now} />);

    expect(screen.getByLabelText('Chi tiết tỷ lệ danh mục')).toHaveTextContent('Ăn uống');
    expect(screen.getByLabelText('Chi tiết tỷ lệ danh mục')).toHaveTextContent('60%');
    expect(screen.getByLabelText('Chi tiết tỷ lệ danh mục')).toHaveTextContent('Đi lại');
    expect(screen.getByLabelText('Chi tiết tỷ lệ danh mục')).toHaveTextContent('40%');
  });
});
