import { describe, expect, it } from 'vitest';
import {
  extractBudgetHintFromQuestion,
  generateAiAssistantReply,
  type AiAssistantContextInput,
} from './aiAssistant';
import { computeHealthMetrics } from './health';
import type { FoodEntry } from '../services/entries';

function makeEntry(overrides: Partial<FoodEntry>): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 2, 11, 30);
  return {
    id: 'e1',
    name: 'cơm gà',
    amount: 45_000,
    eatenAt: date,
    status: 'eaten',
    category: 'Ăn uống',
    calories: 600,
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
    ...overrides,
  };
}

function makeBaseContext(): AiAssistantContextInput {
  const entries: FoodEntry[] = [
    makeEntry({ id: '1', name: 'cơm gà', amount: 45_000, calories: 600 }),
    makeEntry({ id: '2', name: 'trà sữa', amount: 55_000, category: 'Ăn uống', calories: 400 }),
    makeEntry({ id: '3', name: 'phở gà', amount: 40_000, calories: 400 }),
  ];
  const metrics = computeHealthMetrics({
    gender: 'male',
    heightCm: 170,
    weightKg: 65,
    birthYear: 1998,
    activityLevel: 'moderate',
  });

  return {
    displayName: 'Quốc',
    allUniqueEntries: entries,
    todayEatenEntries: entries.slice(0, 2),
    todayPlannedEntries: [],
    last7DaysEntries: entries,
    monthEntries: entries,
    todayTotal: 100_000,
    todayCalories: 1_000,
    last7DaysTotal: 140_000,
    monthTotal: 140_000,
    monthlyBudget: 3_000_000,
    healthProfile: {
      gender: 'male',
      heightCm: 170,
      weightKg: 65,
      birthYear: 1998,
      activityLevel: 'moderate',
      updatedAt: new Date(2026, 11, 1),
    },
    bmiMetrics: metrics,
    now: new Date(2026, 11, 2, 12, 0),
  };
}

describe('aiAssistant', () => {
  it('tách được số tiền ngân sách từ câu hỏi tiếng Việt', () => {
    expect(extractBudgetHintFromQuestion('Tôi còn 45k tối nay ăn gì?')).toBe(45_000);
    expect(extractBudgetHintFromQuestion('Ngân sách 1.5tr')).toBe(1_500_000);
    expect(extractBudgetHintFromQuestion('7 ngày qua chi sao?')).toBeNull();
  });

  it('gợi ý món ăn phù hợp ngân sách & calo kèm nút ghi nhanh từ lịch sử người dùng', () => {
    const reply = generateAiAssistantReply('Còn 40k hôm nay ăn gì?', makeBaseContext());
    expect(reply.bullets.some((b) => b.includes('40.000'))).toBe(true);
    expect(reply.quickEntries && reply.quickEntries.length > 0).toBe(true);
    expect(reply.quickEntries?.every((item) => item.amount <= 40_000)).toBe(true);
  });

  it('phân tích chi tiêu tháng, sức khoẻ BMI/Calo và thống kê món tốn tiền nhất', () => {
    const ctx = makeBaseContext();

    const spendReply = generateAiAssistantReply('Nhận xét chi tiêu tháng này', ctx);
    expect(spendReply.bullets.some((b) => b.includes('140.000'))).toBe(true);
    expect(spendReply.navigateTo?.to).toBe('/stats');

    const healthReply = generateAiAssistantReply('Đánh giá BMI & Calo hôm nay', ctx);
    expect(healthReply.bullets.some((b) => b.includes(String(ctx.bmiMetrics?.bmi)))).toBe(true);
    expect(healthReply.bullets.some((b) => b.includes('1000'))).toBe(true);

    const topReply = generateAiAssistantReply('Món nào tốn tiền nhất?', ctx);
    expect(topReply.bullets.some((b) => b.includes('trà sữa'))).toBe(true);
  });
});
