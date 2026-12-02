import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { QuickInput } from './QuickInput';

function makeHistoryEntry(
  id: string,
  name: string,
  amount: number,
  calories = 300,
): FoodEntry {
  const date = new Date(2026, 11, 1, 12, 0);
  return {
    id,
    name,
    amount,
    eatenAt: date,
    status: 'eaten',
    category: 'Ăn uống',
    calories,
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
  };
}

describe('QuickInput', () => {
  it('hiển thị preview đúng khi nhập "cơm gà 30k" và bấm Enter là lưu ngay', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuickInput onSave={onSave} />);

    const input = screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn');
    await user.type(input, 'cơm gà 30k{Enter}');

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      name: 'cơm gà',
      amount: 30000,
      status: 'eaten',
      rawInput: 'cơm gà 30k',
    });
    expect(input).toHaveValue('');
  });

  it('hiển thị trạng thái "Sắp ăn" với input tương lai và vô hiệu hoá Lưu khi thiếu số tiền', async () => {
    const user = userEvent.setup();
    render(<QuickInput onSave={vi.fn()} />);

    const input = screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn');
    await user.type(input, 'trà sữa');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();

    await user.clear(input);
    await user.type(input, 'trà sữa 35k mai 15h');

    const preview = screen.getByRole('region', { name: 'Xem trước chi tiêu' });
    expect(preview).toHaveTextContent('Sắp ăn');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  it('cho phép bấm "Sửa" để chỉnh tên món và số tiền trước khi Lưu', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuickInput onSave={onSave} />);

    await user.type(screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn'), 'phở 45k');
    await user.click(screen.getByRole('button', { name: 'Sửa' }));

    const nameInput = screen.getByLabelText('Tên món');
    const amountInput = screen.getByLabelText('Số tiền (VND)');

    await user.clear(nameInput);
    await user.type(nameInput, 'phở đặc biệt');
    await user.clear(amountInput);
    await user.type(amountInput, '60000');

    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'phở đặc biệt',
        amount: 60000,
      }),
    );
  });

  it('tách nhiều món khi gõ "cơm gà 30k, trà đá 5k" và gọi onSaveMany', async () => {
    const user = userEvent.setup();
    const onSaveMany = vi.fn().mockResolvedValue(undefined);
    render(<QuickInput onSave={vi.fn()} onSaveMany={onSaveMany} />);

    await user.type(screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn'), 'cơm gà 30k, trà đá 5k');
    const preview = screen.getByRole('region', { name: 'Xem trước chi tiêu' });
    expect(preview).toHaveTextContent('Tách được 2 khoản');

    await user.click(screen.getByRole('button', { name: 'Lưu 2 món' }));
    expect(onSaveMany).toHaveBeenCalledTimes(1);
    expect(onSaveMany.mock.calls[0][0]).toHaveLength(2);
  });

  it('hiển thị nút Món quen thuộc 1 chạm và Autocomplete dropdown từ lịch sử', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const history = [
      makeHistoryEntry('1', 'cơm gà', 30000),
      makeHistoryEntry('2', 'cơm gà', 30000),
      makeHistoryEntry('3', 'phở bò', 45000),
    ];

    render(<QuickInput onSave={onSave} historyEntries={history} />);

    // Bấm 1 chạm Món quen thuộc
    await user.click(screen.getByRole('button', { name: /cơm gà \(30k\)/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'cơm gà', amount: 30000, status: 'eaten' }),
    );

    // Gõ "ph" -> Autocomplete hiện "phở bò"
    const input = screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn');
    await user.type(input, 'ph');
    const listbox = screen.getByRole('listbox', { name: 'Gợi ý từ lịch sử' });
    expect(listbox).toHaveTextContent('phở bò');
  });

  it('hiển thị calo ước tính trên Preview Card và cho phép click sửa inline', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuickInput onSave={onSave} />);

    await user.type(screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn'), 'cơm gà 30k');
    const calBtn = screen.getByRole('button', { name: /Sửa calo \(~600 kcal\)/i });
    expect(calBtn).toHaveTextContent('~600 kcal');

    await user.click(calBtn);
    const calInput = screen.getByLabelText('Chỉnh sửa lượng calo (kcal)');
    await user.clear(calInput);
    await user.type(calInput, '750{Enter}');

    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'cơm gà',
        amount: 30000,
        calories: 750,
      }),
    );
  });
});
