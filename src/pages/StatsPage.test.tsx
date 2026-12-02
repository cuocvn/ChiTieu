import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { StatsPage } from './StatsPage';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 400, height: 210 }}>{children}</div>
    ),
  };
});

const today = new Date();
const mockEaten: FoodEntry = {
  id: 'e1',
  name: 'cơm gà',
  amount: 30000,
  eatenAt: today,
  status: 'eaten',
  category: 'Ăn uống',
  calories: 600,
  createdAt: today,
  monthKey: '2026-12',
  fromCache: false,
  hasPendingWrites: false,
};

vi.mock('../contexts/AppDataContext', () => ({
  useAppData: () => ({
    last7DaysEntries: [mockEaten],
    monthEntries: [mockEaten],
    plannedEntries: [],
    allUniqueEntries: [mockEaten],
    last7DaysTotal: 30000,
    monthTotal: 30000,
    plannedTotal: 0,
    todayTotal: 30000,
    todayCount: 1,
    preferences: { monthlyBudget: 3_000_000, reminderEnabled: false },
    loading: false,
    updateMonthlyBudget: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe('StatsPage', () => {
  it('hiển thị SummaryCards, Hạn mức tháng, Bản đồ 6 tháng và Biểu đồ thống kê', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/stats']}>
        <Routes>
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/history" element={<div>Trang Lịch sử chi tiết</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('Tổng hợp chi tiêu')).toBeInTheDocument();
    expect(screen.getByText('7 ngày:')).toBeInTheDocument();
    expect(screen.getByText('Tháng này:')).toBeInTheDocument();
    expect(screen.getByText('Trung bình / ngày:')).toBeInTheDocument();

    expect(screen.getByLabelText('Hạn mức chi tiêu')).toBeInTheDocument();
    expect(screen.getByLabelText('Bản đồ chi tiêu 6 tháng')).toBeInTheDocument();
    expect(screen.getByLabelText('Biểu đồ thống kê chi tiêu')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nhập nhanh chi tiêu đồ ăn')).not.toBeInTheDocument();

    // Ấn lần 1 vào ô hôm nay -> hiện ngày + số tiền, chưa chuyển trang
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayCell = screen.getByRole('button', {
      name: new RegExp(`ngày ${dd}/${mm}/${yyyy}`),
    });
    await user.click(todayCell);
    expect(screen.queryByText('Trang Lịch sử chi tiết')).not.toBeInTheDocument();

    // Ấn lần 2 vào ô hôm nay -> chuyển sang chi tiết ngày trên Lịch sử
    await user.click(todayCell);
    expect(screen.getByText('Trang Lịch sử chi tiết')).toBeInTheDocument();
  });
});
