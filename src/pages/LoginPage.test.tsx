import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ConfirmationResult, User } from 'firebase/auth';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '../contexts/AuthContext';
import { LoginPage } from './LoginPage';

const mockAuth: AuthContextValue = {
  user: null,
  loading: false,
  isConfigured: true,
  missingEnvVars: [],
  profileSyncWarning: null,
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  resetPassword: vi.fn(),
  signInWithGoogle: vi.fn(),
  signInWithFacebook: vi.fn(),
  sendPhoneOtp: vi.fn(),
  confirmPhoneOtp: vi.fn(),
  resetPhoneRecaptcha: vi.fn(),
  signOut: vi.fn(),
};

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

function renderLoginPage(initialPath = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.user = null;
    mockAuth.loading = false;
    mockAuth.isConfigured = true;
    mockAuth.missingEnvVars = [];
  });

  it('hiển thị đủ 4 tab phương thức đăng nhập', () => {
    renderLoginPage();

    expect(screen.getByRole('tab', { name: 'Email' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Số điện thoại' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Google' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Facebook' })).toBeInTheDocument();
  });

  it('cho phép đăng nhập, đăng ký và quên mật khẩu bằng Email/Password', async () => {
    const user = userEvent.setup();
    vi.mocked(mockAuth.signInWithEmail).mockResolvedValueOnce(undefined);
    vi.mocked(mockAuth.signUpWithEmail).mockResolvedValueOnce(undefined);
    vi.mocked(mockAuth.resetPassword).mockResolvedValueOnce(undefined);
    renderLoginPage();

    await user.type(screen.getByLabelText('Email', { selector: 'input' }), 'food@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập bằng Email' }));

    expect(mockAuth.signInWithEmail).toHaveBeenCalledWith('food@example.com', 'secret123');

    await user.click(screen.getByRole('button', { name: 'Quên mật khẩu?' }));
    expect(mockAuth.resetPassword).toHaveBeenCalledWith('food@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent(/đặt lại mật khẩu/i);

    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await user.type(screen.getByLabelText(/Tên hiển thị/i), 'Hoàng Quốc');
    await user.click(screen.getByRole('button', { name: 'Đăng ký tài khoản' }));
    expect(mockAuth.signUpWithEmail).toHaveBeenCalledWith(
      'food@example.com',
      'secret123',
      'Hoàng Quốc',
    );
  });

  it('hỗ trợ gửi OTP và xác nhận OTP qua Số điện thoại', async () => {
    const user = userEvent.setup();
    const fakeConfirmation = { verificationId: 'v1', confirm: vi.fn() } as unknown as ConfirmationResult;
    vi.mocked(mockAuth.sendPhoneOtp).mockResolvedValueOnce(fakeConfirmation);
    vi.mocked(mockAuth.confirmPhoneOtp).mockResolvedValueOnce(undefined);
    renderLoginPage();

    await user.click(screen.getByRole('tab', { name: 'Số điện thoại' }));
    await user.type(screen.getByLabelText('Số điện thoại', { selector: 'input' }), '0912345678');
    await user.click(screen.getByRole('button', { name: 'Gửi mã OTP' }));

    expect(mockAuth.sendPhoneOtp).toHaveBeenCalledWith('0912345678', 'recaptcha-container');
    expect(await screen.findByLabelText(/Mã OTP/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Mã OTP/i), '654321');
    await user.click(screen.getByRole('button', { name: 'Xác nhận OTP' }));

    expect(mockAuth.confirmPhoneOtp).toHaveBeenCalledWith(fakeConfirmation, '654321');
  });

  it('hiển thị hướng dẫn sửa lỗi khi gặp auth/unauthorized-domain và OTP sai', async () => {
    const user = userEvent.setup();
    vi.mocked(mockAuth.sendPhoneOtp).mockRejectedValueOnce({ code: 'auth/unauthorized-domain' });
    renderLoginPage();

    await user.click(screen.getByRole('tab', { name: 'Số điện thoại' }));
    await user.type(screen.getByLabelText('Số điện thoại', { selector: 'input' }), '0912345678');
    await user.click(screen.getByRole('button', { name: 'Gửi mã OTP' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Authorized domains/i);
    expect(alert).toHaveTextContent(/Add domain/i);

    const fakeConfirmation = { verificationId: 'v2', confirm: vi.fn() } as unknown as ConfirmationResult;
    vi.mocked(mockAuth.sendPhoneOtp).mockResolvedValueOnce(fakeConfirmation);
    vi.mocked(mockAuth.confirmPhoneOtp).mockRejectedValueOnce({
      code: 'auth/invalid-verification-code',
    });

    await user.click(screen.getByRole('button', { name: 'Gửi mã OTP' }));
    await user.type(await screen.findByLabelText(/Mã OTP/i), '000000');
    await user.click(screen.getByRole('button', { name: 'Xác nhận OTP' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/OTP không đúng/i);
  });

  it('gọi đăng nhập Google và Facebook trên tab tương ứng', async () => {
    const user = userEvent.setup();
    vi.mocked(mockAuth.signInWithGoogle).mockResolvedValueOnce(undefined);
    vi.mocked(mockAuth.signInWithFacebook).mockResolvedValueOnce(undefined);
    renderLoginPage();

    await user.click(screen.getByRole('tab', { name: 'Google' }));
    await user.click(screen.getByRole('button', { name: 'Đăng nhập bằng Google' }));
    expect(mockAuth.signInWithGoogle).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('tab', { name: 'Facebook' }));
    await user.click(screen.getByRole('button', { name: 'Đăng nhập bằng Facebook' }));
    expect(mockAuth.signInWithFacebook).toHaveBeenCalledTimes(1);
  });

  it('tự chuyển hướng khỏi /login khi user đã đăng nhập', () => {
    mockAuth.user = { uid: 'signed-in' } as User;
    renderLoginPage();

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});
