import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfilePage } from './ProfilePage';

const {
  signOutMock,
  changePasswordMock,
  linkPasswordMock,
  resetPasswordMock,
  toggleReminderMock,
  toggleSoundMock,
  saveUserPersonalInfoMock,
  authMockState,
  appDataMockState,
} = vi.hoisted(() => ({
  signOutMock: vi.fn().mockResolvedValue(undefined),
  changePasswordMock: vi.fn().mockResolvedValue(undefined),
  linkPasswordMock: vi.fn().mockResolvedValue(undefined),
  resetPasswordMock: vi.fn().mockResolvedValue(undefined),
  toggleReminderMock: vi.fn().mockResolvedValue(undefined),
  toggleSoundMock: vi.fn(),
  saveUserPersonalInfoMock: vi.fn().mockResolvedValue(undefined),
  authMockState: {
    user: {
      uid: 'u1',
      displayName: 'Hoàng Quốc',
      email: 'quoc@example.com',
      phoneNumber: '+84901234567',
      photoURL: null,
      providerData: [{ providerId: 'password' }],
    } as unknown as User,
  },
  appDataMockState: {
    preferences: { monthlyBudget: 3_000_000, reminderEnabled: false },
    soundEnabled: true,
    personalInfo: { displayName: 'Hoàng Quốc', birthDate: '1998-05-14' as string | null },
    healthProfile: null,
  },
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: authMockState.user,
    signOut: signOutMock,
    changePassword: changePasswordMock,
    linkPassword: linkPasswordMock,
    resetPassword: resetPasswordMock,
  }),
}));

vi.mock('../contexts/AppDataContext', () => ({
  useAppData: () => ({
    ...appDataMockState,
    toggleReminder: toggleReminderMock,
    toggleSound: toggleSoundMock,
    saveUserPersonalInfo: saveUserPersonalInfoMock,
  }),
}));

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMockState.user = {
      uid: 'u1',
      displayName: 'Hoàng Quốc',
      email: 'quoc@example.com',
      phoneNumber: '+84901234567',
      photoURL: null,
      providerData: [{ providerId: 'password' }],
    } as unknown as User;
    appDataMockState.personalInfo = { displayName: 'Hoàng Quốc', birthDate: '1998-05-14' };
    appDataMockState.healthProfile = null;
  });

  it('hiển thị thông tin User, số tuổi hiện tại, cho chỉnh ngày sinh/tuổi và đổi mật khẩu', async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    expect(screen.getByText('Hoàng Quốc')).toBeInTheDocument();
    expect(screen.getByText('quoc@example.com')).toBeInTheDocument();
    expect(screen.getByText('+84901234567')).toBeInTheDocument();
    expect(screen.getByText('28 tuổi')).toBeInTheDocument();
    expect(screen.getByText(/Sinh ngày 14\/05\/1998/)).toBeInTheDocument();

    // Chỉnh sửa tên & ngày sinh / tuổi
    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa thông tin' }));
    const nameInput = screen.getByLabelText('Họ và tên');
    await user.clear(nameInput);
    await user.type(nameInput, 'Minh Quốc');

    const ageInput = screen.getByLabelText('Tuổi hiện tại');
    await user.clear(ageInput);
    await user.type(ageInput, '25');
    expect(screen.getByLabelText('Ngày sinh')).toHaveValue('2001-05-14');

    await user.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
    expect(saveUserPersonalInfoMock).toHaveBeenCalledWith({
      displayName: 'Minh Quốc',
      birthDate: '2001-05-14',
    });

    // Đổi mật khẩu
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'oldpass123');
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'newpass123');
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'mismatch');
    await user.click(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Xác nhận mật khẩu mới chưa khớp/i);

    const confirmInput = screen.getByLabelText('Xác nhận mật khẩu mới');
    await user.clear(confirmInput);
    await user.type(confirmInput, 'newpass123');
    await user.click(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }));
    expect(changePasswordMock).toHaveBeenCalledWith('oldpass123', 'newpass123');

    // Công tắc nhắc nhở, âm thanh & Đăng xuất
    await user.click(screen.getByRole('switch', { name: 'Bật tắt nhắc nhở 21:00' }));
    expect(toggleReminderMock).toHaveBeenCalledWith(true);

    await user.click(screen.getByRole('switch', { name: 'Bật tắt âm thanh khi lưu' }));
    expect(toggleSoundMock).toHaveBeenCalledWith(false);

    expect(screen.getByRole('button', { name: 'Đổi giao diện màu' })).toBeInTheDocument();

    // Xem Thông tin, Hướng dẫn & Điều khoản ứng dụng ngay trên trang Cá nhân
    await user.click(screen.getByRole('button', { name: 'Hướng dẫn sử dụng' }));
    expect(screen.getByText(/1\. Nhập nhanh chi tiêu trong 3 giây/i)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Điều khoản' }));
    expect(screen.getByText(/Điều khoản sử dụng \(Miễn phí cộng đồng\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đóng thông tin ứng dụng' }));

    await user.click(screen.getByRole('button', { name: /Đăng xuất/i }));
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it('cho phép tài khoản Google tạo thêm mật khẩu đăng nhập qua Email', async () => {
    const user = userEvent.setup();
    authMockState.user = {
      uid: 'u-google',
      displayName: 'Google User',
      email: 'g@example.com',
      phoneNumber: null,
      photoURL: null,
      providerData: [{ providerId: 'google.com' }],
    } as unknown as User;
    appDataMockState.personalInfo = { displayName: 'Google User', birthDate: null };

    render(<ProfilePage />);
    await user.click(screen.getByRole('button', { name: 'Tạo mật khẩu' }));
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'secret123');
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Lưu mật khẩu mới' }));

    expect(linkPasswordMock).toHaveBeenCalledWith('secret123');
  });
});
