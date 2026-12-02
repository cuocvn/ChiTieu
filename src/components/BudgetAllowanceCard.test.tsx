import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BudgetAllowanceCard } from './BudgetAllowanceCard';

describe('BudgetAllowanceCard', () => {
  it('hiển thị "Hôm nay còn" và thanh progress bar cảnh báo khi vượt 80% / 100%', () => {
    const nov = new Date(2026, 10, 15, 12, 0);
    const { rerender } = render(
      <BudgetAllowanceCard
        monthlyBudget={3_000_000}
        monthTotal={2_550_000}
        todayTotal={30_000}
        todayCount={1}
        reminderEnabled={false}
        soundEnabled
        onUpdateBudget={vi.fn()}
        onToggleReminder={vi.fn()}
        onToggleSound={vi.fn()}
        now={nov}
      />,
    );

    expect(screen.getByText('Hôm nay còn')).toBeInTheDocument();
    expect(screen.getByText('70k')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument();
    expect(screen.getByText(/sắp chạm hạn mức tháng/i)).toBeInTheDocument();

    rerender(
      <BudgetAllowanceCard
        monthlyBudget={3_000_000}
        monthTotal={3_300_000}
        todayTotal={120_000}
        todayCount={3}
        reminderEnabled
        soundEnabled={false}
        onUpdateBudget={vi.fn()}
        onToggleReminder={vi.fn()}
        onToggleSound={vi.fn()}
        now={nov}
      />,
    );

    expect(screen.getByText('Vượt 20k')).toBeInTheDocument();
    expect(screen.getByText(/đã vượt hạn mức tháng/i)).toBeInTheDocument();
  });

  it('cho phép chỉnh hạn mức tháng và bật/tắt nhắc 21h, âm thanh', async () => {
    const user = userEvent.setup();
    const onUpdateBudget = vi.fn().mockResolvedValue(undefined);
    const onToggleReminder = vi.fn().mockResolvedValue(undefined);
    const onToggleSound = vi.fn();

    render(
      <BudgetAllowanceCard
        monthlyBudget={3_000_000}
        monthTotal={500_000}
        todayTotal={30_000}
        todayCount={1}
        reminderEnabled={false}
        soundEnabled
        onUpdateBudget={onUpdateBudget}
        onToggleReminder={onToggleReminder}
        onToggleSound={onToggleSound}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Nhắc 21h/i }));
    expect(onToggleReminder).toHaveBeenCalledWith(true);

    await user.click(screen.getByRole('button', { name: /Ting/i }));
    expect(onToggleSound).toHaveBeenCalledWith(false);

    await user.click(screen.getByRole('button', { name: 'Đặt hạn mức' }));
    const input = screen.getByLabelText('Hạn mức tháng (VND)');
    await user.clear(input);
    await user.type(input, '4500000');
    await user.click(screen.getByRole('button', { name: 'Lưu hạn mức' }));
    expect(onUpdateBudget).toHaveBeenCalledWith(4_500_000);
  });
});
