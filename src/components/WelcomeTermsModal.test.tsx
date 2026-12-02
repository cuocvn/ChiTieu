import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasAcceptedTerms } from '../lib/termsConsent';
import { WelcomeTermsModal } from './WelcomeTermsModal';

describe('WelcomeTermsModal', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('bắt buộc tích chọn điều khoản mới cho bấm Bắt đầu sử dụng miễn phí và mở được chi tiết', async () => {
    const user = userEvent.setup();
    const onAccepted = vi.fn();

    render(<WelcomeTermsModal onAccepted={onAccepted} />);

    const startBtn = screen.getByRole('button', { name: 'Bắt đầu sử dụng miễn phí' });
    expect(startBtn).toBeDisabled();

    // Xem chi tiết điều khoản
    await user.click(screen.getByRole('button', { name: /Xem chi tiết/i }));
    expect(screen.getByText(/Điều khoản sử dụng \(Miễn phí cộng đồng\)/i)).toBeInTheDocument();

    // Tích chọn đồng ý
    const checkbox = screen.getByRole('checkbox');
    await user.click(checkbox);
    expect(startBtn).toBeEnabled();

    await user.click(startBtn);
    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(hasAcceptedTerms()).toBe(true);
  });
});
