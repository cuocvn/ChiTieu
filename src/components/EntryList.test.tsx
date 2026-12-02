import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { EntryList, groupEntriesByDay } from './EntryList';

function makeEntry(overrides: Partial<FoodEntry> = {}): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 1, 12, 30, 0, 0);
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

describe('EntryList', () => {
  it('nhóm entries theo ngày và tính subtotal chỉ cho món eaten', () => {
    const now = new Date(2026, 11, 1, 14, 0, 0, 0);
    const groups = groupEntriesByDay(
      [
        makeEntry({ id: '1', name: 'cơm gà', amount: 30000, eatenAt: new Date(2026, 11, 1, 12, 0) }),
        makeEntry({
          id: '2',
          name: 'trà sữa',
          amount: 35000,
          eatenAt: new Date(2026, 11, 1, 19, 0),
          status: 'planned',
        }),
        makeEntry({ id: '3', name: 'xăng', amount: 100000, eatenAt: new Date(2026, 10, 30, 9, 15) }),
      ],
      now,
    );

    expect(groups).toHaveLength(2);
    expect(groups[0].title).toMatch(/Hôm nay/);
    expect(groups[0].eatenSubtotal).toBe(30000);
    expect(groups[1].title).toMatch(/Hôm qua/);
    expect(groups[1].eatenSubtotal).toBe(100000);
  });

  it('hiển thị badge "Sắp ăn" cho planned, nút Sửa và xác nhận Xoá', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const plannedEntry = makeEntry({
      id: 'p1',
      name: 'phở tối',
      amount: 45000,
      calories: 450,
      status: 'planned',
      eatenAt: new Date(2026, 11, 2, 19, 0),
    });

    render(<EntryList entries={[plannedEntry]} onEdit={onEdit} onDelete={onDelete} />);

    expect(screen.getByText('phở tối')).toBeInTheDocument();
    expect(screen.getByText('Sắp ăn')).toBeInTheDocument();
    expect(screen.getByText('45.000 đ')).toBeInTheDocument();
    expect(screen.getByText('450 kcal')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sửa phở tối' }));
    expect(onEdit).toHaveBeenCalledWith(plannedEntry);

    await user.click(screen.getByRole('button', { name: 'Xoá phở tối' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận xoá phở tối' }));
    expect(onDelete).toHaveBeenCalledWith(plannedEntry);
  });

  it('hiển thị empty state vui vẻ khi chưa có dữ liệu, skeleton khi đang tải và hỗ trợ xoá cả ngày', async () => {
    const user = userEvent.setup();
    const onDeleteDay = vi.fn();
    const { rerender } = render(<EntryList entries={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/hôm nay ăn gì chưa ghi ta/i)).toBeInTheDocument();

    rerender(<EntryList entries={[]} loading onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByLabelText('Danh sách chi tiêu')).toHaveAttribute('aria-busy', 'true');

    rerender(
      <EntryList
        entries={[makeEntry({ id: '1', name: 'cơm gà' })]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onDeleteDay={onDeleteDay}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Xoá cả ngày/i }));
    expect(onDeleteDay).toHaveBeenCalledTimes(1);
  });
});
