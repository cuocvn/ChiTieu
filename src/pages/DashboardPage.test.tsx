import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntriesSnapshotMeta, FoodEntry } from '../services/entries';
import { DashboardPage } from './DashboardPage';

const {
  addEntryMock,
  updateEntryMock,
  deleteEntryMock,
  subscribe7DaysMock,
  subscribeMonthMock,
  subscribePlannedMock,
} = vi.hoisted(() => ({
  addEntryMock: vi.fn(),
  updateEntryMock: vi.fn(),
  deleteEntryMock: vi.fn(),
  subscribe7DaysMock: vi.fn(),
  subscribeMonthMock: vi.fn(),
  subscribePlannedMock: vi.fn(),
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'user-123', displayName: 'Quốc', email: 'q@example.com', providerData: [] } as unknown as User,
    profileSyncWarning: null,
    signOut: vi.fn(),
  }),
}));

vi.mock('../services/entries', () => ({
  addEntry: addEntryMock,
  updateEntry: updateEntryMock,
  deleteEntry: deleteEntryMock,
  computeMonthKey: () => '2026-12',
  subscribeLast7DaysEntries: subscribe7DaysMock,
  subscribeMonthEntries: subscribeMonthMock,
  subscribePlannedEntries: subscribePlannedMock,
}));

function makeEntry(overrides: Partial<FoodEntry>): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 1, 12, 0);
  return {
    id: 'id-1',
    name: 'cơm gà',
    amount: 30000,
    eatenAt: date,
    status: 'eaten',
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
    ...overrides,
  };
}

describe('DashboardPage', () => {
  let emit7Days: (items: FoodEntry[], meta: EntriesSnapshotMeta) => void;
  let emitMonth: (items: FoodEntry[], meta: EntriesSnapshotMeta) => void;
  let emitPlanned: (items: FoodEntry[], meta: EntriesSnapshotMeta) => void;

  beforeEach(() => {
    vi.clearAllMocks();
    subscribe7DaysMock.mockImplementation((_uid, onData) => {
      emit7Days = onData;
      return vi.fn();
    });
    subscribeMonthMock.mockImplementation((_uid, _monthKey, onData) => {
      emitMonth = onData;
      return vi.fn();
    });
    subscribePlannedMock.mockImplementation((_uid, onData) => {
      emitPlanned = onData;
      return vi.fn();
    });
  });

  it('hiển thị skeleton ban đầu và cập nhật realtime SummaryCards + EntryList từ Firestore', () => {
    render(<DashboardPage />);

    expect(screen.getByLabelText('Tổng hợp chi tiêu')).toHaveAttribute('aria-busy', 'true');

    const eatenToday = makeEntry({ id: 'e1', name: 'cơm gà', amount: 30000, status: 'eaten' });
    const eatenPrevMonth = makeEntry({
      id: 'e2',
      name: 'xăng',
      amount: 100000,
      eatenAt: new Date(2026, 10, 29, 9, 0),
      monthKey: '2026-11',
      status: 'eaten',
    });
    const plannedItem = makeEntry({
      id: 'p1',
      name: 'trà sữa',
      amount: 35000,
      eatenAt: new Date(2026, 11, 2, 15, 0),
      status: 'planned',
    });

    act(() => {
      emit7Days([eatenToday, eatenPrevMonth], { fromCache: false, hasPendingWrites: false });
      emitMonth([eatenToday], { fromCache: false, hasPendingWrites: false });
      emitPlanned([plannedItem], { fromCache: false, hasPendingWrites: false });
    });

    expect(screen.getByText('130.000 đ')).toBeInTheDocument(); // 7 ngày
    expect(screen.getByText('30.000 đ', { selector: '.summary-value' })).toBeInTheDocument(); // Tháng này
    expect(screen.getByText('35.000 đ', { selector: '.summary-value' })).toBeInTheDocument(); // Dự kiến
    expect(screen.getByText('cơm gà')).toBeInTheDocument();
    expect(screen.getByText('trà sữa')).toBeInTheDocument();
    expect(screen.getByText('Sắp ăn', { selector: '.status-badge' })).toBeInTheDocument();
  });

  it('cho phép thêm qua QuickInput, sửa qua EntryModal và lọc theo trạng thái', async () => {
    const user = userEvent.setup();
    addEntryMock.mockResolvedValueOnce('new-id');
    updateEntryMock.mockResolvedValueOnce(undefined);
    deleteEntryMock.mockResolvedValueOnce(undefined);

    render(<DashboardPage />);

    const eatenEntry = makeEntry({ id: 'e1', name: 'phở', amount: 45000, status: 'eaten' });
    const plannedEntry = makeEntry({
      id: 'p1',
      name: 'bún chả',
      amount: 40000,
      eatenAt: new Date(2026, 11, 2, 12, 0),
      status: 'planned',
    });

    act(() => {
      emit7Days([eatenEntry], { fromCache: false, hasPendingWrites: false });
      emitMonth([eatenEntry], { fromCache: false, hasPendingWrites: false });
      emitPlanned([plannedEntry], { fromCache: false, hasPendingWrites: false });
    });

    // Thêm mới qua QuickInput
    await user.type(screen.getByLabelText('Nhập nhanh chi tiêu đồ ăn'), 'cơm tấm 35k');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(addEntryMock).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({ name: 'cơm tấm', amount: 35000, status: 'eaten' }),
    );

    // Lọc chỉ xem Sắp ăn
    await user.click(screen.getByRole('button', { name: 'Sắp ăn' }));
    expect(screen.queryByText('phở')).not.toBeInTheDocument();
    expect(screen.getByText('bún chả')).toBeInTheDocument();

    // Mở EntryModal để sửa
    await user.click(screen.getByRole('button', { name: 'Sửa bún chả' }));
    const nameInput = screen.getByLabelText('Tên món');
    await user.clear(nameInput);
    await user.type(nameInput, 'bún chả Hà Nội');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(updateEntryMock).toHaveBeenCalledWith(
      'user-123',
      'p1',
      expect.objectContaining({ name: 'bún chả Hà Nội' }),
    );

    // Xoá trực tiếp trên EntryList
    await user.click(screen.getByRole('button', { name: 'Xoá bún chả' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận xoá bún chả' }));
    expect(deleteEntryMock).toHaveBeenCalledWith('user-123', 'p1');
  });
});
