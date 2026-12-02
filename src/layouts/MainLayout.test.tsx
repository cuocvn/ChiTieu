import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'firebase/auth';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MainLayout } from './MainLayout';

const signOutMock = vi.fn().mockResolvedValue(undefined);

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1', displayName: 'Quốc', email: 'q@example.com' } as unknown as User,
    profileSyncWarning: null,
    signOut: signOutMock,
  }),
}));

vi.mock('../contexts/AppDataContext', () => ({
  AppDataProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAppData: () => ({
    isOnline: true,
    snapshotMeta: { fromCache: false, hasPendingWrites: false },
    dataError: null,
    clearDataError: vi.fn(),
    personalInfo: { displayName: 'Quốc', birthDate: null },
  }),
}));

function stubMatchMedia(isDesktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('768px') ? isDesktop : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('MainLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hiển thị Sidebar trên Desktop (>= 768px) và ẩn BottomNav', async () => {
    stubMatchMedia(true);
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<div>Trang Nhật ký</div>} />
            <Route path="/history" element={<div>Trang Lịch sử</div>} />
            <Route path="/stats" element={<div>Trang Thống kê</div>} />
            <Route path="/health" element={<div>Trang Sức khoẻ</div>} />
            <Route path="/profile" element={<div>Trang Cá nhân</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('ĂnGìChiTiêu')).toBeInTheDocument();
    expect(screen.getByLabelText('Điều hướng chính')).toBeInTheDocument();
    expect(screen.queryByLabelText('Điều hướng dưới đáy')).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Nhật ký' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lịch sử' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Lịch sử' }));
    expect(screen.getByText('Trang Lịch sử')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Thống kê' }));
    expect(screen.getByText('Trang Thống kê')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Đăng xuất/i }));
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it('hiển thị Bottom Navigation với class pb-safe trên Mobile (< 768px) và ẩn Sidebar', async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<div>Trang Nhật ký</div>} />
            <Route path="/history" element={<div>Trang Lịch sử</div>} />
            <Route path="/stats" element={<div>Trang Thống kê</div>} />
            <Route path="/health" element={<div>Trang Sức khoẻ</div>} />
            <Route path="/profile" element={<div>Trang Cá nhân</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const bottomNav = screen.getByLabelText('Điều hướng dưới đáy');
    expect(bottomNav).toHaveClass('pb-safe');
    expect(screen.queryByLabelText('Điều hướng chính')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Lịch sử' }));
    expect(screen.getByText('Trang Lịch sử')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Sức khoẻ' }));
    expect(screen.getByText('Trang Sức khoẻ')).toBeInTheDocument();

    // Bấm nút nổi Trợ lý AI trên MainLayout -> mở modal Trợ lý AI
    await user.click(screen.getByRole('button', { name: 'Mở Trợ lý AI' }));
    expect(screen.getByRole('heading', { name: 'Trợ lý AI ĂnGìChiTiêu' })).toBeInTheDocument();
  });
});
