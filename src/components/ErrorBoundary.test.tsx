import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function Bomb({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Crash thử nghiệm');
  }
  return <div>Nội dung bình thường</div>;
}

describe('ErrorBoundary', () => {
  it('bắt lỗi render và cho phép thử lại khi lỗi được khắc phục', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { rerender } = render(
      <ErrorBoundary>
        <Bomb shouldThrow />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/đã xảy ra lỗi hiển thị/i);
    expect(screen.getByText('Crash thử nghiệm')).toBeInTheDocument();

    rerender(
      <ErrorBoundary>
        <Bomb shouldThrow={false} />
      </ErrorBoundary>,
    );

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(screen.getByText('Nội dung bình thường')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
