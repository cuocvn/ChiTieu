import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { HistoryPage } from './HistoryPage';

const { saveEditedEntryMock, deleteSingleEntryMock, historyState } = vi.hoisted(() => ({
  saveEditedEntryMock: vi.fn().mockResolvedValue(undefined),
  deleteSingleEntryMock: vi.fn().mockResolvedValue(undefined),
  historyState: {
    allUniqueEntries: [] as FoodEntry[],
    loading: false,
  },
}));

vi.mock('../contexts/AppDataContext', () => ({
  useAppData: () => ({
    ...historyState,
    deletingId: null,
    saveEditedEntry: saveEditedEntryMock,
    deleteSingleEntry: deleteSingleEntryMock,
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

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 18, 0);
    const tenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 10, 10, 0);

    historyState.allUniqueEntries = [
      makeEntry({ id: 'today-1', name: 'Bánh mì', amount: 20000, eatenAt: now }),
      makeEntry({
        id: 'yest-1',
        name: 'Áo thun',
        amount: 200000,
        category: 'Mua sắm',
        calories: 0,
        eatenAt: yesterday,
      }),
      makeEntry({
        id: 'old-1',
        name: 'Phở bò',
        amount: 50000,
        eatenAt: tenDaysAgo,
      }),
    ];
    historyState.loading = false;
  });

  it('xoay vòng sắp xếp Giá (tăng dần -> giảm dần -> mặc định) và lọc 7 ngày / chọn ngày', async () => {
    const user = userEvent.setup();
    render(<HistoryPage />);

    const list = screen.getByRole('list');
    // Mặc định: mới nhất trước -> today-1 (Bánh mì 20k), yest-1 (Áo thun 200k), old-1 (Phở bò 50k)
    let names = within(list)
      .getAllByText(/Bánh mì|Áo thun|Phở bò/)
      .map((el) => el.textContent);
    expect(names).toEqual(['Bánh mì', 'Áo thun', 'Phở bò']);

    // Click Giá lần 1: Tăng dần -> 20k, 50k, 200k
    const sortPriceBtn = screen.getByRole('button', { name: 'Sắp xếp theo Giá' });
    await user.click(sortPriceBtn);
    expect(screen.getByText('Giá: Tăng dần')).toBeInTheDocument();
    names = within(screen.getByRole('list'))
      .getAllByText(/Bánh mì|Áo thun|Phở bò/)
      .map((el) => el.textContent);
    expect(names).toEqual(['Bánh mì', 'Phở bò', 'Áo thun']);

    // Click Giá lần 2: Giảm dần -> 200k, 50k, 20k
    await user.click(sortPriceBtn);
    expect(screen.getByText('Giá: Giảm dần')).toBeInTheDocument();
    names = within(screen.getByRole('list'))
      .getAllByText(/Bánh mì|Áo thun|Phở bò/)
      .map((el) => el.textContent);
    expect(names).toEqual(['Áo thun', 'Phở bò', 'Bánh mì']);

    // Click Giá lần 3: quay về Mặc định
    await user.click(sortPriceBtn);
    expect(screen.getByText('Mặc định (mới nhất trước)')).toBeInTheDocument();

    // Lọc 7 ngày gần nhất -> ẩn món 10 ngày trước (Phở bò)
    await user.click(screen.getByRole('button', { name: '7 ngày gần nhất' }));
    expect(screen.queryByText('Phở bò')).not.toBeInTheDocument();
    expect(screen.getByText('Áo thun')).toBeInTheDocument();

    // Bấm chọn riêng ngày "Hôm qua" trên thanh 7 ngày -> chỉ còn Áo thun
    await user.click(screen.getByRole('button', { name: /Xem ngày Hôm qua/i }));
    expect(screen.getByText('Áo thun')).toBeInTheDocument();
    expect(screen.queryByText('Bánh mì')).not.toBeInTheDocument();

    // Ấn vào ô 10 ngày trước trên bản đồ 6 tháng: lần 1 hiện ngày, lần 2 vào chi tiết ngày đó
    const now = new Date();
    const tenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 10);
    const d10 = String(tenDaysAgo.getDate()).padStart(2, '0');
    const m10 = String(tenDaysAgo.getMonth() + 1).padStart(2, '0');
    const y10 = tenDaysAgo.getFullYear();
    const tenDaysAgoCell = screen.getByRole('button', {
      name: new RegExp(`ngày ${d10}/${m10}/${y10}`),
    });

    await user.click(tenDaysAgoCell);
    expect(screen.queryByText('Phở bò')).not.toBeInTheDocument();

    await user.click(tenDaysAgoCell);
    expect(screen.getByText('Phở bò')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Chi tiết .*${d10}/${m10}/${y10}`))).toBeInTheDocument();
    expect(screen.queryByText('Áo thun')).not.toBeInTheDocument();
  });

  it('mở sẵn chi tiết ngày khi điều hướng tới /history?date=YYYY-MM-DD', () => {
    const now = new Date();
    const tenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 10);
    const key = `${tenDaysAgo.getFullYear()}-${String(tenDaysAgo.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(tenDaysAgo.getDate()).padStart(2, '0')}`;

    render(
      <MemoryRouter initialEntries={[`/history?date=${key}`]}>
        <HistoryPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Phở bò')).toBeInTheDocument();
    expect(screen.queryByText('Bánh mì')).not.toBeInTheDocument();
    expect(screen.queryByText('Áo thun')).not.toBeInTheDocument();
  });
});
