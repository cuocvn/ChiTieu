import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HealthProfileRecord } from '../services/health';
import { HealthPage } from './HealthPage';

const { saveUserHealthProfileMock, healthState } = vi.hoisted(() => ({
  saveUserHealthProfileMock: vi.fn().mockResolvedValue(undefined),
  healthState: {
    healthProfile: null as HealthProfileRecord | null,
    todayCalories: 1200,
    loading: false,
  },
}));

vi.mock('../contexts/AppDataContext', () => ({
  useAppData: () => ({
    ...healthState,
    saveUserHealthProfile: saveUserHealthProfileMock,
  }),
}));

describe('HealthPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    healthState.healthProfile = {
      gender: 'male',
      heightCm: 175,
      weightKg: 70,
      birthYear: 1996,
      activityLevel: 'moderate',
      updatedAt: new Date(2026, 11, 1),
    };
    healthState.todayCalories = 1200;
  });

  it('hiển thị BMI, TDEE, tiến trình Đã nạp kcal và mở Modal khi bấm Cập nhật sức khoẻ', async () => {
    const user = userEvent.setup();
    render(<HealthPage />);

    expect(screen.getByText('Chỉ số BMI: 22.9 (Bình thường)')).toBeInTheDocument();
    expect(screen.getByText('Calo khuyến nghị: 2560 kcal/ngày')).toBeInTheDocument();
    expect(screen.getByText('Đã nạp: 1200 / 2560 kcal')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cập nhật sức khoẻ' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cập nhật sức khoẻ' }));
    expect(saveUserHealthProfileMock).toHaveBeenCalledTimes(1);
  });
});
