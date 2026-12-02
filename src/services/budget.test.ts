import { describe, expect, it } from 'vitest';
import { computeDailyAllowanceSummary } from './budget';

describe('computeDailyAllowanceSummary', () => {
  it('tính đúng hạn mức ngày và số tiền hôm nay còn lại cho tháng 30 ngày', () => {
    // Tháng 11 có 30 ngày -> 3.000.000 / 30 = 100.000 đ/ngày
    const novDate = new Date(2026, 10, 15, 12, 0);
    const summary = computeDailyAllowanceSummary(3_000_000, 1_200_000, 30_000, novDate);

    expect(summary.daysInMonth).toBe(30);
    expect(summary.dailyLimit).toBe(100_000);
    expect(summary.todayRemaining).toBe(70_000);
    expect(summary.monthPercent).toBe(40);
    expect(summary.status).toBe('ok');
  });

  it('trả về warning khi tiêu >= 80% và danger khi vượt > 100%', () => {
    const date = new Date(2026, 10, 15, 12, 0);
    const warn = computeDailyAllowanceSummary(3_000_000, 2_400_000, 0, date);
    expect(warn.monthPercent).toBe(80);
    expect(warn.status).toBe('warning');

    const over = computeDailyAllowanceSummary(3_000_000, 3_300_000, 120_000, date);
    expect(over.monthPercent).toBe(110);
    expect(over.status).toBe('danger');
    expect(over.todayRemaining).toBe(-20_000);
  });
});
