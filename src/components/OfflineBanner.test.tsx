import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { OfflineBanner } from './OfflineBanner';

describe('OfflineBanner', () => {
  beforeEach(() => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('ẩn khi đang online bình thường, hiện banner góc màn hình khi mất mạng hoặc đang đồng bộ', () => {
    const { rerender, container } = render(
      <OfflineBanner snapshotMeta={{ fromCache: false, hasPendingWrites: false }} />,
    );
    expect(container).toBeEmptyDOMElement();

    // Đang có pending writes khi online -> hiện Đang đồng bộ
    rerender(<OfflineBanner snapshotMeta={{ fromCache: false, hasPendingWrites: true }} />);
    expect(screen.getByText(/Đang đồng bộ lên đám mây/i)).toBeInTheDocument();

    // Mất mạng -> hiện thông báo offline rõ ràng
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new Event('offline'));
    });

    expect(screen.getByText('Đang offline - Thay đổi sẽ đồng bộ khi có mạng')).toBeInTheDocument();
  });
});
