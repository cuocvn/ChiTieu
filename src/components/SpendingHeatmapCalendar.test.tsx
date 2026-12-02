import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { SpendingHeatmapCalendar } from './SpendingHeatmapCalendar';

function makeEntry(overrides: Partial<FoodEntry>): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 1, 12, 0);
  return {
    id: 'e1',
    name: 'Cơm tấm',
    amount: 50_000,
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

describe('SpendingHeatmapCalendar', () => {
  it('hiển thị thứ hàng dọc T2..CN, thang màu 0k..300k+ và cơ chế ấn 2 lần mở chi tiết ngày', async () => {
    const user = userEvent.setup();
    const now = new Date(2026, 11, 2, 10, 0); // Thứ 4, 02/12/2026
    const onOpenDayDetail = vi.fn();

    render(
      <SpendingHeatmapCalendar
        entries={[
          makeEntry({
            id: 'dec1-a',
            amount: 120_000,
            eatenAt: new Date(2026, 11, 1, 8, 30),
          }),
          makeEntry({
            id: 'dec1-b',
            amount: 80_000,
            eatenAt: new Date(2026, 11, 1, 19, 0),
          }),
        ]}
        now={now}
        onOpenDayDetail={onOpenDayDetail}
      />,
    );

    // Hàng dọc thứ từ T2 đến CN
    for (const dayLabel of ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']) {
      expect(screen.getByText(dayLabel)).toBeInTheDocument();
    }

    // Thang màu 0k, 50k, 100k, 150k, 200k, 300k+
    for (const tierLabel of ['0k', '50k', '100k', '150k', '200k', '300k+']) {
      expect(screen.getByText(tierLabel)).toBeInTheDocument();
    }

    const dec1Button = screen.getByRole('button', {
      name: /Thứ 3, ngày 01\/12\/2026/i,
    });
    expect(dec1Button).toHaveAttribute('data-level', '4'); // 200.000đ

    // Lần 1: Chỉ hiển thị ngày bao nhiêu & tổng chi, chưa mở chi tiết
    await user.click(dec1Button);
    expect(screen.getByText('Thứ 3, ngày 01/12/2026')).toBeInTheDocument();
    expect(screen.getByText(/200\.000\s*[đ₫]\s*·\s*2 món/)).toBeInTheDocument();
    expect(onOpenDayDetail).not.toHaveBeenCalled();

    // Lần 2 trên cùng ô ngày đó: Mở chi tiết ngày đó sài gì
    await user.click(dec1Button);
    expect(onOpenDayDetail).toHaveBeenCalledTimes(1);
    expect(onOpenDayDetail).toHaveBeenCalledWith('2026-12-01');
  });
});
