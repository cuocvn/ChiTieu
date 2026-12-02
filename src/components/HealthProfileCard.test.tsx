import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HealthProfileCard } from './HealthProfileCard';

describe('HealthProfileCard', () => {
  const fixedNow = new Date(2026, 11, 2, 10, 0);

  it('hiển thị nút "Hồ sơ sức khoẻ" khi người dùng chưa thiết lập profile', async () => {
    const user = userEvent.setup();
    const onOpenModal = vi.fn();

    render(<HealthProfileCard profile={null} onOpenModal={onOpenModal} now={fixedNow} />);

    const btn = screen.getByRole('button', { name: 'Hồ sơ sức khoẻ' });
    await user.click(btn);
    expect(onOpenModal).toHaveBeenCalledTimes(1);
  });

  it('hiển thị BMI, TDEE, thanh tiến trình calo và chuyển đỏ khi vượt TDEE', async () => {
    const user = userEvent.setup();
    const onOpenModal = vi.fn();

    const { rerender } = render(
      <HealthProfileCard
        profile={{
          gender: 'male',
          heightCm: 175,
          weightKg: 70,
          birthYear: 1996,
          activityLevel: 'moderate',
          updatedAt: new Date(2026, 11, 1),
        }}
        todayCalories={1200}
        onOpenModal={onOpenModal}
        now={fixedNow}
      />,
    );

    expect(screen.getByText('Chỉ số BMI: 22.9 (Bình thường)')).toBeInTheDocument();
    expect(screen.getByText('Calo khuyến nghị: 2560 kcal/ngày')).toBeInTheDocument();
    expect(screen.getByText('Đã nạp: 1200 / 2560 kcal')).toBeInTheDocument();
    const fillNormal = document.querySelector('.calorie-progress-fill');
    expect(fillNormal).toHaveClass('status-ok');

    rerender(
      <HealthProfileCard
        profile={{
          gender: 'male',
          heightCm: 175,
          weightKg: 70,
          birthYear: 1996,
          activityLevel: 'moderate',
          updatedAt: new Date(2026, 11, 1),
        }}
        todayCalories={2800}
        onOpenModal={onOpenModal}
        now={fixedNow}
      />,
    );

    expect(screen.getByText('Đã nạp: 2800 / 2560 kcal')).toBeInTheDocument();
    const fillOver = document.querySelector('.calorie-progress-fill');
    expect(fillOver).toHaveClass('status-over');
    expect(screen.getByText(/Đã vượt mục tiêu 240 kcal hôm nay/i)).toBeInTheDocument();

    const updateBtn = screen.getByRole('button', { name: 'Cập nhật sức khoẻ' });
    expect(screen.queryByRole('button', { name: 'Hồ sơ sức khoẻ' })).not.toBeInTheDocument();
    await user.click(updateBtn);
    expect(onOpenModal).toHaveBeenCalledTimes(1);
  });
});
