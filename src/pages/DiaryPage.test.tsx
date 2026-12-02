import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { DiaryPage } from './DiaryPage';

const {
  saveQuickEntryMock,
  saveQuickEntriesMock,
  saveEditedEntryMock,
  deleteSingleEntryMock,
  deleteDayEntriesMock,
  mockState,
} = vi.hoisted(() => ({
  saveQuickEntryMock: vi.fn().mockResolvedValue(undefined),
  saveQuickEntriesMock: vi.fn().mockResolvedValue(undefined),
  saveEditedEntryMock: vi.fn().mockResolvedValue(undefined),
  deleteSingleEntryMock: vi.fn().mockResolvedValue(undefined),
  deleteDayEntriesMock: vi.fn().mockResolvedValue(undefined),
  mockState: {
    allUniqueEntries: [] as FoodEntry[],
    todayEatenEntries: [] as FoodEntry[],
    todayPlannedEntries: [] as FoodEntry[],
    todayTotal: 0,
    loading: false,
  },
}));

vi.mock('../contexts/AppDataContext', () => ({
  useAppData: () => ({
    ...mockState,
    deletingId: null,
    saveQuickEntry: saveQuickEntryMock,
    saveQuickEntries: saveQuickEntriesMock,
    saveEditedEntry: saveEditedEntryMock,
    deleteSingleEntry: deleteSingleEntryMock,
    deleteDayEntries: deleteDayEntriesMock,
  }),
}));

function makeEntry(overrides: Partial<FoodEntry>): FoodEntry {
  const date = overrides.eatenAt ?? new Date();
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

describe('DiaryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const eatenToday = makeEntry({ id: 'e1', name: 'cơm gà', amount: 30000, status: 'eaten' });
    const plannedToday = makeEntry({
      id: 'p1',
      name: 'trà sữa tối',
      amount: 35000,
      calories: 400,
      status: 'planned',
    });
    const historyFrequent = makeEntry({ id: 'h1', name: 'cơm gà', amount: 30000, status: 'eaten' });

    mockState.allUniqueEntries = [eatenToday, plannedToday, historyFrequent];
    mockState.todayEatenEntries = [eatenToday];
    mockState.todayPlannedEntries = [plannedToday];
    mockState.todayTotal = 30000;
    mockState.loading = false;
  });

  it('hiển thị QuickInput, Món quen và chia danh sách hôm nay thành 2 mục Đã ăn / Sắp ăn (không có biểu đồ hay BMI)', async () => {
    const user = userEvent.setup();
    render(<DiaryPage />);

    // QuickInput & Món quen
    expect(screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cơm gà \(30k\)/i })).toBeInTheDocument();

    // 2 mục Đã ăn & Sắp ăn riêng biệt
    const eatenSection = screen.getByRole('region', { name: 'Đã ăn hôm nay' });
    expect(within(eatenSection).getByText('Đã ăn (1)')).toBeInTheDocument();
    expect(within(eatenSection).getByText('cơm gà')).toBeInTheDocument();
    expect(within(eatenSection).queryByText('trà sữa tối')).not.toBeInTheDocument();

    const plannedSection = screen.getByRole('region', { name: 'Sắp ăn hôm nay' });
    expect(within(plannedSection).getByText('Sắp ăn (1)')).toBeInTheDocument();
    expect(within(plannedSection).getByText('trà sữa tối')).toBeInTheDocument();
    expect(within(plannedSection).queryByText('cơm gà')).not.toBeInTheDocument();

    // Tuyệt đối không chứa biểu đồ hay thẻ Hồ sơ sức khoẻ / BMI
    expect(screen.queryByLabelText('Biểu đồ thống kê chi tiêu')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Hồ sơ sức khoẻ')).not.toBeInTheDocument();
    expect(screen.queryByText(/Chỉ số BMI:/i)).not.toBeInTheDocument();

    // Thêm món mới từ QuickInput
    await user.type(screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn'), 'phở bò 45k{Enter}');
    expect(saveQuickEntryMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'phở bò', amount: 45000, calories: 450 }),
    );
  });

  it('hiển thị empty state khi hôm nay chưa có món nào', () => {
    mockState.todayEatenEntries = [];
    mockState.todayPlannedEntries = [];
    mockState.todayTotal = 0;

    render(<DiaryPage />);
    expect(screen.getByText(/Hôm nay ăn gì chưa ghi ta/i)).toBeInTheDocument();
  });
});
