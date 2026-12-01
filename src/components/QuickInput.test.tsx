import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QuickInput } from './QuickInput';

describe('QuickInput', () => {
  it('hiển thị preview đúng khi nhập "cơm gà 30k" và gọi onSave khi bấm Lưu', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuickInput onSave={onSave} />);

    const input = screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn');
    await user.type(input, 'cơm gà 30k');

    const preview = screen.getByRole('region', { name: 'Xem trước chi tiêu' });
    expect(preview).toHaveTextContent('cơm gà');
    expect(preview).toHaveTextContent('30.000 đ');
    expect(preview).toHaveTextContent('Đã ăn');

    await user.click(screen.getByRole('button', { name: 'Lưu' }));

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
});
