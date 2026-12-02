import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ThemeSwitcher } from './ThemeSwitcher';

describe('ThemeSwitcher', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('hiển thị đủ 4 giao diện màu để chọn và cập nhật theme khi click', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Đổi giao diện màu' }));

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(screen.getByRole('radio', { name: /Tối · Cam Đêm/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Sáng · Trắng Cam/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Matcha · Xanh Bơ/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Biển Đêm · Xanh Lam/i })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Matcha · Xanh Bơ/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('matcha');
    expect(window.localStorage.getItem('appchitieu:theme')).toBe('matcha');
    expect(screen.getByRole('button', { name: 'Đổi giao diện màu' })).toHaveTextContent('Matcha');

    // Chuyển tiếp sang Biển Đêm
    await user.click(screen.getByRole('button', { name: 'Đổi giao diện màu' }));
    await user.click(screen.getByRole('radio', { name: /Biển Đêm · Xanh Lam/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
  });
});
