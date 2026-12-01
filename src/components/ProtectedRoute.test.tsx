import { render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '../contexts/AuthContext';
import { ProtectedRoute } from './ProtectedRoute';

const mockUseAuth = vi.fn<() => Partial<AuthContextValue>>();

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('ProtectedRoute', () => {
  it('hiển thị trạng thái chờ khi đang kiểm tra session', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Trang chủ</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Trang đăng nhập</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/đang kiểm tra/i);
    expect(screen.queryByText('Trang chủ')).not.toBeInTheDocument();
    expect(screen.queryByText('Trang đăng nhập')).not.toBeInTheDocument();
  });

  it('redirect về /login khi chưa đăng nhập', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Trang chủ</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Trang đăng nhập</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Trang đăng nhập')).toBeInTheDocument();
    expect(screen.queryByText('Trang chủ')).not.toBeInTheDocument();
  });

  it('hiển thị nội dung bảo vệ khi đã đăng nhập', () => {
    mockUseAuth.mockReturnValue({
      user: { uid: 'abc' } as User,
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Trang chủ</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Trang đăng nhập</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Trang chủ')).toBeInTheDocument();
  });
});
