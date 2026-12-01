import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SummaryCards } from './SummaryCards';

describe('SummaryCards', () => {
  it('hiển thị card 7 ngày và Tháng này, ẩn Dự kiến khi không có planned', () => {
    render(
      <SummaryCards last7DaysTotal={120000} monthTotal={450000} plannedTotal={0} plannedCount={0} />,
    );

    expect(screen.getByText('7 ngày:')).toBeInTheDocument();
    expect(screen.getByText('120.000 đ')).toBeInTheDocument();
    expect(screen.getByText('Tháng này:')).toBeInTheDocument();
    expect(screen.getByText('450.000 đ')).toBeInTheDocument();
    expect(screen.queryByText('Dự kiến:')).not.toBeInTheDocument();
  });

  it('hiển thị thêm card Dự kiến khi có món planned', () => {
    render(
      <SummaryCards
        last7DaysTotal={120000}
        monthTotal={450000}
        plannedTotal={80000}
        plannedCount={2}
      />,
    );

    expect(screen.getByText('Dự kiến:')).toBeInTheDocument();
    expect(screen.getByText('80.000 đ')).toBeInTheDocument();
    expect(screen.getByText('2 món sắp ăn')).toBeInTheDocument();
  });

  it('hiển thị skeleton khi loading = true', () => {
    render(
      <SummaryCards
        last7DaysTotal={0}
        monthTotal={0}
        plannedTotal={0}
        plannedCount={0}
        loading
      />,
    );

    expect(screen.getByLabelText('Tổng hợp chi tiêu')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('7 ngày:')).not.toBeInTheDocument();
  });
});
