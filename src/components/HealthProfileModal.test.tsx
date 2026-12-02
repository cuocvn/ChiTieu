import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HealthProfileModal } from './HealthProfileModal';

describe('HealthProfileModal', () => {
  const fixedNow = new Date(2026, 11, 2, 10, 0);

  it('chỉ dùng Toggle Nam/Nữ, Slider chiều cao/cân nặng và Select năm sinh/vận động', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <HealthProfileModal
        open
        initialProfile={null}
        onClose={onClose}
        onSave={onSave}
        now={fixedNow}
      />,
    );

    expect(document.querySelectorAll('input[type="text"], input[type="number"]')).toHaveLength(0);

    await user.click(screen.getByRole('radio', { name: /Nữ/i }));

    const heightSlider = screen.getByLabelText('Chiều cao (cm)') as HTMLInputElement;
    expect(heightSlider).toHaveAttribute('type', 'range');
    expect(heightSlider).toHaveAttribute('min', '130');
    expect(heightSlider).toHaveAttribute('max', '210');
    fireEvent.change(heightSlider, { target: { value: '160' } });

    const weightSlider = screen.getByLabelText('Cân nặng (kg)') as HTMLInputElement;
    expect(weightSlider).toHaveAttribute('type', 'range');
    expect(weightSlider).toHaveAttribute('min', '30');
    expect(weightSlider).toHaveAttribute('max', '150');
    fireEvent.change(weightSlider, { target: { value: '55' } });

    await user.selectOptions(screen.getByLabelText('Năm sinh'), '2000');
    await user.selectOptions(screen.getByLabelText('Mức độ vận động'), 'light');

    expect(screen.getByText('Chỉ số BMI: 21.5 (Bình thường)')).toBeInTheDocument();
    expect(screen.getByText('Calo khuyến nghị: 1730 kcal/ngày')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ sức khoẻ' }));

    expect(onSave).toHaveBeenCalledWith({
      gender: 'female',
      heightCm: 160,
      weightKg: 55,
      birthYear: 2000,
      activityLevel: 'light',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('nạp sẵn thông tin đã lưu khi mở ở chế độ cập nhật', () => {
    render(
      <HealthProfileModal
        open
        initialProfile={{
          gender: 'male',
          heightCm: 175,
          weightKg: 70,
          birthYear: 1996,
          activityLevel: 'moderate',
          updatedAt: new Date(2026, 11, 1),
        }}
        onClose={vi.fn()}
        onSave={vi.fn()}
        now={fixedNow}
      />,
    );

    expect(screen.getByText('175 cm')).toBeInTheDocument();
    expect(screen.getByText('70 kg')).toBeInTheDocument();
    expect(screen.getByText('Chỉ số BMI: 22.9 (Bình thường)')).toBeInTheDocument();
    expect(screen.getByText('Calo khuyến nghị: 2560 kcal/ngày')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cập nhật sức khoẻ' })).toBeInTheDocument();
  });
});
