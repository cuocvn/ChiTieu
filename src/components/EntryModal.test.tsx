import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { EntryModal } from './EntryModal';

const sampleEntry: FoodEntry = {
  id: 'entry-1',
  name: 'bún bò',
  amount: 50000,
  eatenAt: new Date(2026, 11, 1, 12, 0, 0, 0),
  status: 'eaten',
  category: 'Ăn uống',
  calories: 520,
  note: 'không hành',
  createdAt: new Date(2026, 11, 1, 12, 0, 0, 0),
  monthKey: '2026-12',
  fromCache: false,
  hasPendingWrites: false,
};

describe('EntryModal', () => {
  it('cho phép chỉnh sửa thông tin món ăn và lưu thay đổi', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EntryModal entry={sampleEntry} onClose={onClose} onSave={onSave} onDelete={vi.fn()} />,
    );

    const nameInput = screen.getByLabelText('Tên món');
    const amountInput = screen.getByLabelText('Số tiền (VND)');
    expect(nameInput).toHaveValue('bún bò');
    expect(amountInput).toHaveValue(50000);

    await user.clear(nameInput);
    await user.type(nameInput, 'bún bò đặc biệt');
    await user.clear(amountInput);
    await user.type(amountInput, '65000');
    await user.selectOptions(screen.getByLabelText('Danh mục'), 'Mua sắm');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(onSave).toHaveBeenCalledWith(
      'entry-1',
      expect.objectContaining({
        name: 'bún bò đặc biệt',
        amount: 65000,
        category: 'Mua sắm',
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('cho phép xoá entry sau khi xác nhận trong modal', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EntryModal entry={sampleEntry} onClose={onClose} onSave={vi.fn()} onDelete={onDelete} />,
    );

    await user.click(screen.getByRole('button', { name: 'Xoá' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận xoá' }));

    expect(onDelete).toHaveBeenCalledWith('entry-1');
    expect(onClose).toHaveBeenCalled();
  });
});
