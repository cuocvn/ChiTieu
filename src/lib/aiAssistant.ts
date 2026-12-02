import { normalizeFoodText, VIETNAMESE_FOOD_DATABASE } from './foodDatabase';
import type { HealthMetrics } from './health';
import { toHistoryDateKey } from './historyFilterSort';
import { formatVnd, type ExpenseCategory } from './parser';
import type { FoodEntry } from '../services/entries';
import type { HealthProfileRecord } from '../services/health';

export interface AiQuickEntrySuggestion {
  label: string;
  name: string;
  amount: number;
  calories: number;
  category: ExpenseCategory;
}

export interface AiReplyResult {
  title: string;
  bullets: string[];
  summaryNote?: string;
  quickEntries?: AiQuickEntrySuggestion[];
  navigateTo?: { label: string; to: string };
}

export interface AiAssistantContextInput {
  displayName?: string;
  allUniqueEntries: FoodEntry[];
  todayEatenEntries: FoodEntry[];
  todayPlannedEntries: FoodEntry[];
  last7DaysEntries: FoodEntry[];
  monthEntries: FoodEntry[];
  todayTotal: number;
  todayCalories: number;
  last7DaysTotal: number;
  monthTotal: number;
  monthlyBudget: number;
  healthProfile: HealthProfileRecord | null;
  bmiMetrics: HealthMetrics | null;
  now?: Date;
}

export const AI_QUICK_PROMPTS: ReadonlyArray<string> = [
  'Hôm nay ăn gì hợp túi tiền?',
  'Nhận xét chi tiêu tháng này',
  'Đánh giá sức khoẻ & Calo',
  'Món nào tốn tiền nhất?',
  'Mẹo tiết kiệm ăn uống',
  'Hướng dẫn dùng app nhanh',
];

const DEFAULT_SUGGESTED_MEAL_PRICES: Record<string, number> = {
  'gỏi cuốn': 25_000,
  'bánh mì': 25_000,
  'cháo gà': 35_000,
  'bánh cuốn': 35_000,
  'phở gà': 45_000,
  'phở bò': 50_000,
  'bún riêu': 40_000,
  'bún cá': 40_000,
  'hủ tiếu': 40_000,
  'cơm bình dân': 35_000,
  'cơm gà': 45_000,
  'cơm tấm': 45_000,
  'bún chả': 45_000,
  'bún bò huế': 50_000,
  'xôi mặn': 30_000,
  'sữa chua': 20_000,
  'trà đá': 5_000,
};

const POPULAR_MEAL_NAMES = [
  'gỏi cuốn',
  'bánh mì',
  'cháo gà',
  'bánh cuốn',
  'cơm bình dân',
  'bún riêu',
  'bún cá',
  'hủ tiếu',
  'phở gà',
  'cơm gà',
  'cơm tấm',
  'bún chả',
  'phở bò',
  'bún bò huế',
] as const;

export function extractBudgetHintFromQuestion(question: string): number | null {
  const lower = question.toLowerCase();
  const kMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan)\b/);
  if (kMatch) {
    const val = Number(kMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      return Math.round(val * 1_000);
    }
  }

  const trMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu)\b/);
  if (trMatch) {
    const val = Number(trMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      return Math.round(val * 1_000_000);
    }
  }

  const vndMatch = lower.match(/(\d{4,9})\s*(?:đ|d|vnđ|vnd)?\b/);
  if (vndMatch) {
    const val = Number(vndMatch[1]);
    if (Number.isFinite(val) && val >= 5_000) {
      return Math.round(val);
    }
  }

  return null;
}

function buildHistoricalPriceMap(entries: FoodEntry[]): Map<string, number> {
  const sumMap = new Map<string, { sum: number; count: number }>();
  for (const item of entries) {
    if (item.status !== 'eaten' || item.amount <= 0) continue;
    const key = normalizeFoodText(item.name);
    if (!key) continue;
    const current = sumMap.get(key) ?? { sum: 0, count: 0 };
    current.sum += item.amount;
    current.count += 1;
    sumMap.set(key, current);
  }

  const priceMap = new Map<string, number>();
  for (const [k, v] of sumMap.entries()) {
    priceMap.set(k, Math.round(v.sum / v.count));
  }
  return priceMap;
}

function resolveMealPrice(name: string, historyPrices: Map<string, number>): number {
  const normalized = normalizeFoodText(name);
  const fromHistory = historyPrices.get(normalized);
  if (fromHistory && fromHistory > 0) return fromHistory;
  return DEFAULT_SUGGESTED_MEAL_PRICES[name] ?? 40_000;
}

function buildFoodSuggestionReply(
  question: string,
  normQ: string,
  ctx: AiAssistantContextInput,
  now: Date,
): AiReplyResult {
  const historyPrices = buildHistoricalPriceMap(ctx.allUniqueEntries);
  const explicitBudget = extractBudgetHintFromQuestion(question);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);
  const remainingMonthBudget = Math.max(0, ctx.monthlyBudget - ctx.monthTotal);
  const recommendedDailyBudget = Math.round(remainingMonthBudget / remainingDays);
  const targetMealBudget =
    explicitBudget ??
    Math.min(70_000, Math.max(30_000, Math.round((recommendedDailyBudget || 120_000) / 2.5)));

  const targetTdee = ctx.bmiMetrics?.tdee ?? 2_000;
  const remainingKcal = targetTdee - ctx.todayCalories;
  const wantsLightMeal =
    normQ.includes('giam can') ||
    normQ.includes('it calo') ||
    normQ.includes('nhe') ||
    (ctx.bmiMetrics ? ctx.bmiMetrics.bmi >= 23 : false) ||
    remainingKcal <= 450;

  const foodMap = new Map(VIETNAMESE_FOOD_DATABASE.map((f) => [f.name, f.calories]));

  const candidates = POPULAR_MEAL_NAMES.map((mealName) => {
    const calories = foodMap.get(mealName) ?? 420;
    const price = resolveMealPrice(mealName, historyPrices);
    return { name: mealName, calories, price };
  })
    .filter((item) => (explicitBudget ? item.price <= explicitBudget : item.price <= targetMealBudget + 10_000))
    .sort((a, b) => {
      if (wantsLightMeal) return a.calories - b.calories;
      const targetMealKcal = Math.min(600, Math.max(350, remainingKcal));
      return Math.abs(a.calories - targetMealKcal) - Math.abs(b.calories - targetMealKcal);
    });

  const picked = (candidates.length > 0 ? candidates : [
    { name: 'bánh mì', calories: 350, price: resolveMealPrice('bánh mì', historyPrices) },
    { name: 'cháo gà', calories: 340, price: resolveMealPrice('cháo gà', historyPrices) },
    { name: 'cơm bình dân', calories: 550, price: resolveMealPrice('cơm bình dân', historyPrices) },
  ]).slice(0, 3);

  const bullets: string[] = [
    explicitBudget
      ? `Ngân sách bạn đặt: dưới ${formatVnd(explicitBudget)}.`
      : `Ngân sách tháng còn ${formatVnd(remainingMonthBudget)} cho ${remainingDays} ngày → gợi ý khoảng ${formatVnd(targetMealBudget)}/bữa.`,
    `Hôm nay bạn đã nạp ${ctx.todayCalories} / ${targetTdee} kcal (${
      remainingKcal >= 0 ? `còn dư ${remainingKcal} kcal` : `đang vượt ${Math.abs(remainingKcal)} kcal`
    }).`,
    ...picked.map(
      (item, idx) =>
        `Gợi ý ${idx + 1}: ${item.name} (~${formatVnd(item.price)} · ${item.calories} kcal)`,
    ),
  ];

  return {
    title: wantsLightMeal
      ? 'Gợi ý món ăn gọn nhẹ, ít calo & hợp ví'
      : 'Gợi ý món ăn cân bằng dinh dưỡng hôm nay',
    bullets,
    summaryNote: 'Bấm nút "+ Ghi món" bên dưới nếu bạn chọn ăn ngay để lưu nhanh vào Nhật ký.',
    quickEntries: picked.map((item) => ({
      label: `+ Ghi ${item.name} (${formatVnd(item.price)})`,
      name: item.name,
      amount: item.price,
      calories: item.calories,
      category: 'Ăn uống',
    })),
  };
}

function buildSpendingAnalysisReply(ctx: AiAssistantContextInput, now: Date): AiReplyResult {
  const daysElapsed = Math.max(1, now.getDate());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyAvgMonth = Math.round(ctx.monthTotal / daysElapsed);
  const projectedMonth = dailyAvgMonth * daysInMonth;
  const pctUsed =
    ctx.monthlyBudget > 0 ? Math.round((ctx.monthTotal / ctx.monthlyBudget) * 100) : 0;
  const remaining = ctx.monthlyBudget - ctx.monthTotal;

  const categoryTotals = new Map<ExpenseCategory, number>();
  for (const item of ctx.monthEntries) {
    if (item.status !== 'eaten') continue;
    categoryTotals.set(item.category, (categoryTotals.get(item.category) ?? 0) + item.amount);
  }
  const topCat = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])[0];

  const bullets: string[] = [
    `Hôm nay bạn đã chi ${formatVnd(ctx.todayTotal)} (${ctx.todayEatenEntries.length} món).`,
    `Tháng này đã chi ${formatVnd(ctx.monthTotal)} / ${formatVnd(ctx.monthlyBudget)} (${pctUsed}% hạn mức).`,
    `Trung bình mỗi ngày từ đầu tháng: ${formatVnd(dailyAvgMonth)}/ngày.`,
    projectedMonth > ctx.monthlyBudget
      ? `Cảnh báo nhẹ: với tốc độ này, dự kiến cuối tháng đạt ~${formatVnd(projectedMonth)} (vượt ${formatVnd(projectedMonth - ctx.monthlyBudget)}).`
      : `Nhịp chi tiêu ổn định: dự kiến cuối tháng khoảng ${formatVnd(projectedMonth)}, ${
          remaining >= 0
            ? `còn dư ${formatVnd(remaining)}.`
            : `đang vượt ${formatVnd(Math.abs(remaining))}.`
        }`,
  ];

  if (topCat) {
    const share = ctx.monthTotal > 0 ? Math.round((topCat[1] / ctx.monthTotal) * 100) : 0;
    bullets.push(`Danh mục chi nhiều nhất tháng: ${topCat[0]} (${formatVnd(topCat[1])} · ${share}%).`);
  }

  return {
    title: 'Phân tích chi tiêu & dự báo tháng này',
    bullets,
    navigateTo: { label: 'Mở tab Thống kê', to: '/stats' },
  };
}

function buildHealthReply(ctx: AiAssistantContextInput): AiReplyResult {
  if (!ctx.bmiMetrics || !ctx.healthProfile) {
    return {
      title: 'Bạn chưa cập nhật hồ sơ sức khoẻ',
      bullets: [
        `Hôm nay bạn đã ghi nhận ${ctx.todayCalories} kcal từ ${ctx.todayEatenEntries.length} món.`,
        'Hãy cập nhật chiều cao, cân nặng, giới tính và năm sinh để app tính chính xác BMI, BMR và Calo mục tiêu (TDEE) mỗi ngày.',
        'Sau khi có TDEE, Trợ lý AI sẽ tư vấn thực đơn tăng/giảm cân chuẩn hơn.',
      ],
      navigateTo: { label: 'Cập nhật Sức khoẻ ngay', to: '/health' },
    };
  }

  const diff = ctx.bmiMetrics.tdee - ctx.todayCalories;
  const pctCal = Math.min(200, Math.round((ctx.todayCalories / ctx.bmiMetrics.tdee) * 100));

  let advice = 'Lượng Calo nạp hôm nay đang ở mức cân bằng tốt.';
  if (diff > 500) {
    advice = `Bạn vẫn còn dư khoảng ${diff} kcal cho các bữa tiếp theo trong ngày.`;
  } else if (diff < 0) {
    advice = `Hôm nay bạn đã nạp vượt ${Math.abs(diff)} kcal so với TDEE; bữa tới nên ưu tiên món luộc/ít đường hoặc đi bộ nhẹ.`;
  }

  return {
    title: `Đánh giá sức khoẻ & Calo của ${ctx.displayName || 'bạn'}`,
    bullets: [
      `BMI hiện tại: ${ctx.bmiMetrics.bmi} (${ctx.bmiMetrics.bmiCategory}) · ${ctx.healthProfile.heightCm} cm / ${ctx.healthProfile.weightKg} kg.`,
      `Chuyển hoá cơ bản (BMR): ${ctx.bmiMetrics.bmr} kcal/ngày · Khuyến nghị (TDEE): ${ctx.bmiMetrics.tdee} kcal/ngày.`,
      `Đã nạp hôm nay: ${ctx.todayCalories} / ${ctx.bmiMetrics.tdee} kcal (${pctCal}%).`,
      advice,
    ],
    summaryNote: 'Chỉ số chỉ mang tính tham khảo dinh dưỡng hàng ngày.',
    navigateTo: { label: 'Xem tab Sức khoẻ', to: '/health' },
  };
}

function buildTopExpensesReply(ctx: AiAssistantContextInput): AiReplyResult {
  const eatenAll = ctx.allUniqueEntries.filter((item) => item.status === 'eaten');
  if (eatenAll.length === 0) {
    return {
      title: 'Chưa có dữ liệu món ăn / chi tiêu',
      bullets: [
        'Bạn chưa ghi khoản chi nào. Thử gõ "cơm gà 30k" ở tab Nhật ký để bắt đầu nhé!',
      ],
      navigateTo: { label: 'Về Nhật ký', to: '/' },
    };
  }

  const freqMap = new Map<string, { label: string; count: number; total: number }>();
  const dayTotalMap = new Map<string, number>();

  for (const item of eatenAll) {
    const key = normalizeFoodText(item.name);
    const prev = freqMap.get(key) ?? { label: item.name, count: 0, total: 0 };
    prev.count += 1;
    prev.total += item.amount;
    freqMap.set(key, prev);

    const dk = toHistoryDateKey(item.eatenAt);
    dayTotalMap.set(dk, (dayTotalMap.get(dk) ?? 0) + item.amount);
  }

  const topFrequent = [...freqMap.values()].sort((a, b) => b.count - a.count || b.total - a.total)[0];
  const topCostly = [...freqMap.values()].sort((a, b) => b.total - a.total)[0];
  const topSingleEntry = [...eatenAll].sort((a, b) => b.amount - a.amount)[0];
  const topDay = [...dayTotalMap.entries()].sort((a, b) => b[1] - a[1])[0];

  const bullets: string[] = [
    `7 ngày qua bạn chi ${formatVnd(ctx.last7DaysTotal)} qua ${ctx.last7DaysEntries.length} lần ghi.`,
  ];
  if (topFrequent) {
    bullets.push(`Món quen hay gọi nhất: "${topFrequent.label}" (${topFrequent.count} lần · tổng ${formatVnd(topFrequent.total)}).`);
  }
  if (topCostly) {
    bullets.push(`Nhóm ngốn ngân sách nhiều nhất: "${topCostly.label}" (tổng ${formatVnd(topCostly.total)}).`);
  }
  if (topSingleEntry) {
    bullets.push(`Khoản chi đơn lẻ cao nhất: "${topSingleEntry.name}" (${formatVnd(topSingleEntry.amount)}).`);
  }
  if (topDay) {
    const [y, m, d] = topDay[0].split('-');
    bullets.push(`Ngày chi mạnh tay nhất: ${d}/${m}/${y} (${formatVnd(topDay[1])}).`);
  }

  return {
    title: 'Thống kê món quen & khoản tốn tiền nhất',
    bullets,
    navigateTo: { label: 'Xem chi tiết Lịch sử', to: '/history' },
  };
}

function buildSavingTipsReply(ctx: AiAssistantContextInput): AiReplyResult {
  const drinkTotal = ctx.monthEntries
    .filter((i) => {
      if (i.status !== 'eaten') return false;
      const n = normalizeFoodText(i.name);
      return (
        n.includes('tra sua') ||
        n.includes('ca phe') ||
        n.includes('bac xiu') ||
        n.includes('matcha') ||
        n.includes('tra dao') ||
        n.includes('sinh to') ||
        n.includes('nuoc ngot')
      );
    })
    .reduce((sum, i) => sum + i.amount, 0);

  const bullets = [
    drinkTotal > 0
      ? `Tháng này đồ uống (trà sữa, cà phê...) đang chiếm ${formatVnd(drinkTotal)}. Giảm 2 ly/tuần có thể tiết kiệm ~240.000đ – 320.000đ/tháng.`
      : 'Bạn đang kiểm soát rất tốt khoản đồ uống (cà phê / trà sữa) trong tháng này!',
    'Lên lịch trước các bữa chính bằng cú pháp "... mai 12h" giúp tránh đặt đồ ăn vặt ngẫu hứng.',
    'Kiểm tra bảng Điểm danh 6 tháng hàng tuần để nhận ra những ngày có ô đỏ đậm (trên 200k) và điều chỉnh 2 ngày tiếp theo xuống mức 50k–100k.',
  ];

  return {
    title: 'Mẹo tiết kiệm thực tế dựa trên dữ liệu của bạn',
    bullets,
    navigateTo: { label: 'Xem Điểm danh 6 tháng', to: '/history' },
  };
}

function buildGuideReply(): AiReplyResult {
  return {
    title: 'Hướng dẫn nhanh ĂnGìChiTiêu (Miễn phí 100%)',
    bullets: [
      'Nhập nhanh: gõ "cơm gà 30k", "phở 45k mai 12h" hoặc nhiều món "bún bò 40k, trà đá 5k" ở tab Nhật ký.',
      'Điểm danh 6 tháng kiểu GitHub: hàng dọc T2 → CN, chạm 1 lần xem ngày nào chi bao nhiêu, chạm 2 lần mở chi tiết món ngày đó.',
      'Tab Lịch sử: tìm món, lọc 7 ngày gần nhất, chọn từng ngày và bấm Tên / Giá / Thời gian để sắp xếp 3 bước.',
      'Đồng bộ realtime trên mọi máy và hoạt động ngay cả khi mất mạng (PWA Offline).',
    ],
    navigateTo: { label: 'Mở trang Giới thiệu & Hướng dẫn', to: '/profile' },
  };
}

export function generateAiAssistantReply(
  question: string,
  ctx: AiAssistantContextInput,
): AiReplyResult {
  const trimmed = question.trim();
  const now = ctx.now ?? new Date();
  const normQ = normalizeFoodText(trimmed);

  if (!normQ) {
    return buildGuideReply();
  }

  if (
    normQ.includes('huong dan') ||
    normQ.includes('cach dung') ||
    normQ.includes('nhap nhanh') ||
    normQ.includes('heatmap') ||
    normQ.includes('diem danh') ||
    normQ.includes('giup')
  ) {
    return buildGuideReply();
  }

  if (
    normQ.includes('an gi') ||
    normQ.includes('goi y') ||
    normQ.includes('thuc don') ||
    normQ.includes('trua nay') ||
    normQ.includes('toi nay') ||
    normQ.includes('sang nay') ||
    normQ.includes('doi bung') ||
    extractBudgetHintFromQuestion(trimmed) !== null
  ) {
    return buildFoodSuggestionReply(trimmed, normQ, ctx, now);
  }

  if (
    normQ.includes('ton tien') ||
    normQ.includes('dat nhat') ||
    normQ.includes('mon quen') ||
    normQ.includes('hay an') ||
    normQ.includes('mua nhieu') ||
    normQ.includes('cao nhat')
  ) {
    return buildTopExpensesReply(ctx);
  }

  if (normQ.includes('tiet kiem') || normQ.includes('meo') || normQ.includes('cat giam')) {
    return buildSavingTipsReply(ctx);
  }

  if (
    normQ.includes('suc khoe') ||
    normQ.includes('bmi') ||
    normQ.includes('tdee') ||
    normQ.includes('bmr') ||
    normQ.includes('calo') ||
    normQ.includes('kcal') ||
    normQ.includes('can nang') ||
    normQ.includes('giam can') ||
    normQ.includes('tang can')
  ) {
    return buildHealthReply(ctx);
  }

  if (
    normQ.includes('chi tieu') ||
    normQ.includes('thang nay') ||
    normQ.includes('han muc') ||
    normQ.includes('ngan sach') ||
    normQ.includes('du bao') ||
    normQ.includes('nhan xet') ||
    normQ.includes('bao nhieu') ||
    normQ.includes('7 ngay')
  ) {
    return buildSpendingAnalysisReply(ctx, now);
  }

  // Kiểm tra xem người dùng có hỏi về một món cụ thể trong database món ăn Việt không
  const matchedFood = VIETNAMESE_FOOD_DATABASE.find((food) => {
    const foodNorm = normalizeFoodText(food.name);
    if (normQ.includes(foodNorm)) return true;
    return (food.aliases ?? []).some((al) => normQ.includes(normalizeFoodText(al)));
  });

  if (matchedFood) {
    const historyPrices = buildHistoricalPriceMap(ctx.allUniqueEntries);
    const estPrice = resolveMealPrice(matchedFood.name, historyPrices);
    return {
      title: `Thông tin món "${matchedFood.name}"`,
      bullets: [
        `Năng lượng ước tính: ~${matchedFood.calories} kcal/phần.`,
        `Mức giá tham khảo / thói quen của bạn: ~${formatVnd(estPrice)}.`,
        ctx.bmiMetrics
          ? `Ăn món này sẽ chiếm khoảng ${Math.round(
              (matchedFood.calories / ctx.bmiMetrics.tdee) * 100,
            )}% nhu cầu TDEE trong ngày của bạn.`
          : 'Cập nhật hồ sơ Sức khoẻ để biết món này chiếm bao nhiêu % calo mục tiêu ngày.',
      ],
      quickEntries: [
        {
          label: `+ Ghi ${matchedFood.name} (${formatVnd(estPrice)})`,
          name: matchedFood.name,
          amount: estPrice,
          calories: matchedFood.calories,
          category: 'Ăn uống',
        },
      ],
    };
  }

  // Fallback tổng quan hôm nay
  const pctUsed =
    ctx.monthlyBudget > 0 ? Math.round((ctx.monthTotal / ctx.monthlyBudget) * 100) : 0;
  return {
    title: `Tổng quan nhanh cho ${ctx.displayName || 'bạn'}`,
    bullets: [
      `Hôm nay: đã chi ${formatVnd(ctx.todayTotal)} · ${ctx.todayCalories} kcal (${ctx.todayEatenEntries.length} món đã ăn, ${ctx.todayPlannedEntries.length} sắp ăn).`,
      `Tháng này: ${formatVnd(ctx.monthTotal)} / ${formatVnd(ctx.monthlyBudget)} (${pctUsed}% hạn mức).`,
      'Bạn có thể hỏi tôi: "còn 45k ăn gì?", "nhận xét chi tiêu tháng này", "đánh giá BMI & Calo", hoặc "món nào tốn tiền nhất?".',
    ],
  };
}
