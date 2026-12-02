import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { AiAssistantModal } from './AiAssistantModal';

const saveQuickEntryMock = vi.fn().mockResolvedValue(undefined);

const today = new Date();
const mockEntry: FoodEntry = {
  id: 'e1',
  name: 'phở gà',
  amount: 40_000,
  eatenAt: today,
  status: 'eaten',
  category: 'Ăn uống',
  calories: 400,
  createdAt: today,
  monthKey: '2026-12',
  fromCache: false,
  hasPendingWrites: false,
};

vi.mock('../contexts/AppDataContext', () => ({
  useAppData: () => ({
    allUniqueEntries: [mockEntry],
    todayEatenEntries: [mockEntry],
    todayPlannedEntries: [],
    last7DaysEntries: [mockEntry],
    monthEntries: [mockEntry],
    todayTotal: 40_000,
    todayCalories: 400,
    last7DaysTotal: 40_000,
    monthTotal: 40_000,
    preferences: { monthlyBudget: 3_000_000, reminderEnabled: false },
    healthProfile: null,
    bmiMetrics: null,
    personalInfo: { displayName: 'Quốc', birthDate: null },
    saveQuickEntry: saveQuickEntryMock,
  }),
}));

describe('AiAssistantModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('trả lời câu hỏi nhanh, hỗ trợ nhập câu hỏi tự do và bấm + Ghi món từ gợi ý AI', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<AiAssistantModal onClose={onClose} />);

    expect(screen.getByText(/Xin chào Quốc!/i)).toBeInTheDocument();

    // Hỏi câu tự do về ngân sách ăn uống
    await user.type(screen.getByLabelText('Hỏi Trợ lý AI'), 'Còn 40k ăn gì?');
    await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi cho AI' }));

    expect(screen.getByText(/Ngân sách bạn đặt: dưới 40\.000/i)).toBeInTheDocument();

    // Bấm ghi món từ nút gợi ý AI
    const addDishBtn = screen.getAllByRole('button', { name: /\+ Ghi /i })[0];
    await user.click(addDishBtn);
    expect(saveQuickEntryMock).toHaveBeenCalledTimes(1);

    // Bấm đóng modal
    await user.click(screen.getByRole('button', { name: 'Đóng Trợ lý AI' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
