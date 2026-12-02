import { estimateCaloriesForExpense } from './foodDatabase';

export type EntryStatus = 'eaten' | 'planned';

export const EXPENSE_CATEGORIES = [
  'Ăn uống',
  'Đi lại',
  'Mua sắm',
  'Hoá đơn',
  'Khác',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const DEFAULT_CATEGORY: ExpenseCategory = 'Ăn uống';

export function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return typeof value === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

export interface ParsedExpenseInput {
  name: string;
  amount: number;
  eatenAt: Date;
  status: EntryStatus;
  category: ExpenseCategory;
  calories: number;
}

interface DateResolution {
  year: number;
  month: number; // 0-indexed (0..11)
  day: number;
  hasExplicitDate: boolean;
}

interface TimeResolution {
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  hasExplicitTime: boolean;
}

const RELATIVE_DAY_OFFSETS: ReadonlyArray<{ pattern: RegExp; offsetDays: number }> = [
  {
    pattern: /(?:^|[\s,])(?:vào\s+|ngày\s+)?(hôm\s+qua|hom\s+qua)(?=$|[\s,])/i,
    offsetDays: -1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|ngày\s+)?(hôm\s+nay|hom\s+nay)(?=$|[\s,])/i,
    offsetDays: 0,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|ngày\s+)?(ngày\s+mai|ngay\s+mai)(?=$|[\s,])/i,
    offsetDays: 1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|ngày\s+)?(ngày\s+kia|ngày\s+mốt|ngay\s+kia|ngay\s+mot)(?=$|[\s,])/i,
    offsetDays: 2,
  },
];

const TIME_OF_DAY_PHRASES: ReadonlyArray<{
  pattern: RegExp;
  defaultHour: number;
  offsetDays?: number;
}> = [
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(tối\s+qua|toi\s+qua)(?=$|[\s,])/i,
    defaultHour: 19,
    offsetDays: -1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(sáng\s+qua|sang\s+qua)(?=$|[\s,])/i,
    defaultHour: 8,
    offsetDays: -1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(trưa\s+qua|trua\s+qua)(?=$|[\s,])/i,
    defaultHour: 12,
    offsetDays: -1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(chiều\s+qua|chieu\s+qua)(?=$|[\s,])/i,
    defaultHour: 16,
    offsetDays: -1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(sáng\s+nay|sang\s+nay)(?=$|[\s,])/i,
    defaultHour: 8,
    offsetDays: 0,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(trưa\s+nay|trua\s+nay)(?=$|[\s,])/i,
    defaultHour: 12,
    offsetDays: 0,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(chiều\s+nay|chieu\s+nay)(?=$|[\s,])/i,
    defaultHour: 16,
    offsetDays: 0,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(tối\s+nay|toi\s+nay)(?=$|[\s,])/i,
    defaultHour: 19,
    offsetDays: 0,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(đêm\s+nay|khuya\s+nay)(?=$|[\s,])/i,
    defaultHour: 22,
    offsetDays: 0,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(sáng\s+mai|sang\s+mai)(?=$|[\s,])/i,
    defaultHour: 8,
    offsetDays: 1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(trưa\s+mai|trua\s+mai)(?=$|[\s,])/i,
    defaultHour: 12,
    offsetDays: 1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(chiều\s+mai|chieu\s+mai)(?=$|[\s,])/i,
    defaultHour: 16,
    offsetDays: 1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(tối\s+mai|toi\s+mai)(?=$|[\s,])/i,
    defaultHour: 19,
    offsetDays: 1,
  },
  {
    pattern: /(?:^|[\s,])(?:vào\s+|lúc\s+)?(sáng|trưa|chiều|tối)(?=[\s,]+\d{1,2}\s*(?:h|g|:))/i,
    defaultHour: 8,
  },
];

function stripMatchedSpan(source: string, start: number, length: number): string {
  const before = source.slice(0, start);
  const after = source.slice(start + length);
  return `${before} ${after}`;
}

function isValidCalendarDate(year: number, monthIndex: number, day: number): boolean {
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(year, monthIndex, day);
  return (
    probe.getFullYear() === year &&
    probe.getMonth() === monthIndex &&
    probe.getDate() === day
  );
}

function addDays(base: Date, offsetDays: number): DateResolution {
  const shifted = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays);
  return {
    year: shifted.getFullYear(),
    month: shifted.getMonth(),
    day: shifted.getDate(),
    hasExplicitDate: true,
  };
}

function extractDateAndTime(raw: string, now: Date): {
  remaining: string;
  eatenAt: Date;
} {
  let working = raw;
  let dateRes: DateResolution = {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
    hasExplicitDate: false,
  };
  let timeRes: TimeResolution = {
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
    milliseconds: now.getMilliseconds(),
    hasExplicitTime: false,
  };

  // 1. Ngày dạng dd/mm hoặc dd-mm (tuỳ chọn /yyyy)
  const explicitDateRegex = /(?:^|[\s,])(?:(?:vào|ngày)\s+)?(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?(?=$|[\s,])/i;
  const dateMatch = explicitDateRegex.exec(working);
  if (dateMatch) {
    const day = Number(dateMatch[1]);
    const month = Number(dateMatch[2]) - 1;
    let year = now.getFullYear();
    if (dateMatch[3]) {
      const rawYear = Number(dateMatch[3]);
      year = dateMatch[3].length === 2 ? 2000 + rawYear : rawYear;
    }

    if (isValidCalendarDate(year, month, day)) {
      dateRes = { year, month, day, hasExplicitDate: true };
      working = stripMatchedSpan(working, dateMatch.index, dateMatch[0].length);
    }
  }

  // 2. Cụm buổi trong ngày ("tối nay", "sáng nay", "tối qua", "sáng mai"...)
  //    Chỉ chạy cụm đứng trước giờ ("tối 20h") nếu không đứng ngay sau giờ ("8h tối")
  let periodDefaultHour: number | null = null;
  for (const phrase of TIME_OF_DAY_PHRASES) {
    const match = phrase.pattern.exec(working);
    if (!match) continue;

    const word = match[1].toLowerCase();
    if (phrase.offsetDays !== undefined && !dateRes.hasExplicitDate) {
      dateRes = addDays(now, phrase.offsetDays);
    }

    if (word.startsWith('sáng') || word.startsWith('sang')) periodDefaultHour = 8;
    else if (word.startsWith('trưa') || word.startsWith('trua')) periodDefaultHour = 12;
    else if (word.startsWith('chiều') || word.startsWith('chieu')) periodDefaultHour = 16;
    else if (word.startsWith('tối') || word.startsWith('toi')) periodDefaultHour = 19;
    else periodDefaultHour = phrase.defaultHour;

    working = stripMatchedSpan(working, match.index, match[0].length);
    break;
  }

  // 3. Ngày tương đối ("hôm qua", "hôm nay", "ngày mai", "mai" - tránh nhầm "phô mai")
  if (!dateRes.hasExplicitDate) {
    for (const rel of RELATIVE_DAY_OFFSETS) {
      const match = rel.pattern.exec(working);
      if (match) {
        dateRes = addDays(now, rel.offsetDays);
        working = stripMatchedSpan(working, match.index, match[0].length);
        break;
      }
    }
  }

  if (!dateRes.hasExplicitDate) {
    const standaloneMaiRegex = /(?:^|[\s,])(?:vào\s+|ngày\s+)?(mai)(?=$|[\s,])/gi;
    let maiMatch: RegExpExecArray | null;
    while ((maiMatch = standaloneMaiRegex.exec(working)) !== null) {
      const prefix = working.slice(0, maiMatch.index).trimEnd().toLowerCase();
      if (prefix.endsWith('phô') || prefix.endsWith('pho')) {
        continue;
      }
      dateRes = addDays(now, 1);
      working = stripMatchedSpan(working, maiMatch.index, maiMatch[0].length);
      break;
    }
  }

  // 4. Giờ phút cụ thể ("12h30", "12:30", "15h", "7g30", "8h tối", "2h chiều")
  const hourMinuteRegex =
    /(?:^|[\s,])(?:(?:vào|lúc)\s+)?(\d{1,2})\s*(?:h|g|:)\s*(\d{2})(?:\s*(sáng|trưa|chiều|tối))?(?=$|[\s,.;!?])/i;
  const hmMatch = hourMinuteRegex.exec(working);
  if (hmMatch) {
    let hours = Number(hmMatch[1]);
    const minutes = Number(hmMatch[2]);
    const period = hmMatch[3]?.toLowerCase();
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      if (period && hours >= 1 && hours <= 11 && (period === 'chiều' || period === 'tối' || (period === 'trưa' && hours < 11))) {
        hours += 12;
      }
      timeRes = {
        hours,
        minutes,
        seconds: 0,
        milliseconds: 0,
        hasExplicitTime: true,
      };
      working = stripMatchedSpan(working, hmMatch.index, hmMatch[0].length);
    }
  } else {
    const hourOnlyRegex =
      /(?:^|[\s,])(?:(?:vào|lúc)\s+)?(\d{1,2})\s*(?:h|g)(?:\s*(sáng|trưa|chiều|tối))?(?=$|[\s,.;!?])/i;
    const hMatch = hourOnlyRegex.exec(working);
    if (hMatch) {
      let hours = Number(hMatch[1]);
      const period = hMatch[2]?.toLowerCase();
      if (hours >= 0 && hours <= 23) {
        if (period && hours >= 1 && hours <= 11 && (period === 'chiều' || period === 'tối' || (period === 'trưa' && hours < 11))) {
          hours += 12;
        }
        timeRes = {
          hours,
          minutes: 0,
          seconds: 0,
          milliseconds: 0,
          hasExplicitTime: true,
        };
        working = stripMatchedSpan(working, hMatch.index, hMatch[0].length);
      }
    }
  }

  // Áp dụng giờ mặc định theo buổi nếu không có giờ cụ thể ("sáng nay" -> 8h, "tối nay" -> 19h)
  if (!timeRes.hasExplicitTime && periodDefaultHour !== null) {
    timeRes = {
      hours: periodDefaultHour,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
      hasExplicitTime: true,
    };
  }

  const eatenAt = new Date(
    dateRes.year,
    dateRes.month,
    dateRes.day,
    timeRes.hours,
    timeRes.minutes,
    timeRes.seconds,
    timeRes.milliseconds,
  );

  return { remaining: working, eatenAt };
}

function parseDecimalNumber(raw: string): number {
  return Number(raw.replace(',', '.'));
}

function parseCompoundAmount(whole: string, fraction: string, multiplier: number): number {
  return Math.round(Number(`${whole}.${fraction}`) * multiplier);
}

interface AmountMatcher {
  regex: RegExp;
  compute: (match: RegExpExecArray) => number;
}

const AMOUNT_MATCHERS: readonly AmountMatcher[] = [
  // "1tr5", "1tr25", "1 triệu 5"
  {
    regex: /(?:^|[\s,])(\d+)\s*(?:tr|triệu)\s*(\d+)(?:\s*(?:đ|vnđ|vnd))?(?=$|[\s,.;!?])/i,
    compute: (m) => parseCompoundAmount(m[1], m[2], 1_000_000),
  },
  // "1.5tr", "1,5tr", "2tr", "2 triệu"
  {
    regex: /(?:^|[\s,])(\d+(?:[.,]\d+)?)\s*(?:tr|triệu)(?:\s*(?:đ|vnđ|vnd))?(?=$|[\s,.;!?])/i,
    compute: (m) => Math.round(parseDecimalNumber(m[1]) * 1_000_000),
  },
  // "2trăm5", "2 trăm 5"
  {
    regex: /(?:^|[\s,])(\d+)\s*trăm(?:\s*(?:nghìn|ngàn|k))?\s*(\d+)(?:\s*(?:đ|vnđ|vnd))?(?=$|[\s,.;!?])/i,
    compute: (m) => parseCompoundAmount(m[1], m[2], 100_000),
  },
  // "2 trăm", "2trăm", "1.5 trăm", "2 trăm rưỡi", "5 trăm nghìn"
  {
    regex:
      /(?:^|[\s,])(\d+(?:[.,]\d+)?)\s*trăm(?:\s*(rưỡi|nghìn|ngàn|k))?(?:\s*(?:đ|vnđ|vnd))?(?=$|[\s,.;!?])/i,
    compute: (m) => {
      const base = parseDecimalNumber(m[1]);
      const hasHalf = m[2]?.toLowerCase() === 'rưỡi';
      return Math.round((base + (hasHalf ? 0.5 : 0)) * 100_000);
    },
  },
  // "30k5", "4K5" (không dấu cách sau k để tránh nuốt số lượng phía sau như "30k 2")
  {
    regex: /(?:^|[\s,])(\d+)[kK](\d+)(?:\s*(?:đ|vnđ|vnd))?(?=$|[\s,.;!?])/,
    compute: (m) => parseCompoundAmount(m[1], m[2], 1_000),
  },
  // "30k", "30K", "30.5k", "45 nghìn", "45 ngàn"
  {
    regex:
      /(?:^|[\s,])(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngàn)(?:\s*(?:đ|vnđ|vnd))?(?=$|[\s,.;!?])/i,
    compute: (m) => Math.round(parseDecimalNumber(m[1]) * 1_000),
  },
  // "30.000", "45 000", "1.250.000", "20,000đ"
  {
    regex: /(?:^|[\s,])(\d{1,3}(?:[.\s,]\d{3})+)(?:\s*(?:đ|d|vnđ|vnd))?(?=$|[\s,.;!?])/i,
    compute: (m) => Number(m[1].replace(/[.\s,]/g, '')),
  },
  // "500đ", "30000đ", "30000 vnd"
  {
    regex: /(?:^|[\s,])(\d+)\s*(?:đ|vnđ|vnd)(?=$|[\s,.;!?])/i,
    compute: (m) => Number(m[1]),
  },
  // Số nguyên >= 1000 không kèm đơn vị (VD: "cơm gà 30000")
  {
    regex: /(?:^|[\s,])(\d{4,})(?=$|[\s,.;!?])/,
    compute: (m) => Number(m[1]),
  },
];

function extractAmount(source: string): { remaining: string; amount: number } {
  for (const matcher of AMOUNT_MATCHERS) {
    const match = matcher.regex.exec(source);
    if (!match) continue;

    const amount = matcher.compute(match);
    if (Number.isFinite(amount) && amount > 0) {
      return {
        remaining: stripMatchedSpan(source, match.index, match[0].length),
        amount,
      };
    }
  }

  return { remaining: source, amount: 0 };
}

function cleanExpenseName(rawRemaining: string): string {
  return rawRemaining
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s,\-–—·:]+|[\s,\-–—·:]+$/g, '')
    .trim();
}

const CATEGORY_RULES: ReadonlyArray<{ category: ExpenseCategory; patterns: readonly RegExp[] }> = [
  {
    category: 'Đi lại',
    patterns: [
      /(?:^|[\s,])(xăng|đổ\s+xăng|grab|xanh\s+sm|gojek|taxi|xe\s+ôm|gửi\s+xe|giữ\s+xe|vé\s+xe|rửa\s+xe|sửa\s+xe|thay\s+nhớt|cầu\s+đường|be|xe\s+be|đặt\s+be)(?=$|[\s,.;!?])/i,
    ],
  },
  {
    category: 'Mua sắm',
    patterns: [
      /(?:^|[\s,])(mua|shopee|lazada|tiki|tiktok\s+shop|sắm|siêu\s+thị|winmart|coopmart|quần|áo|giày|dép|túi|mỹ\s+phẩm|đồ\s+dùng)(?=$|[\s,.;!?])/i,
    ],
  },
  {
    category: 'Hoá đơn',
    patterns: [
      /(?:^|[\s,])(hoá\s+đơn|hóa\s+đơn|tiền\s+điện|tiền\s+nước|điện\s+nước|internet|wifi|tiền\s+mạng|tiền\s+nhà|tiền\s+trọ|thuê\s+nhà|cước|4g|nạp\s+thẻ|nạp\s+điện\s+thoại)(?=$|[\s,.;!?])/i,
    ],
  },
];

export function detectCategory(text: string): ExpenseCategory {
  const normalized = text.trim();
  if (!normalized) {
    return DEFAULT_CATEGORY;
  }
  for (const rule of CATEGORY_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return rule.category;
    }
  }
  return DEFAULT_CATEGORY;
}

export function determineStatus(eatenAt: Date, now: Date = new Date()): EntryStatus {
  return eatenAt.getTime() <= now.getTime() ? 'eaten' : 'planned';
}

/**
 * Phân tích chuỗi nhập nhanh tiếng Việt thành tên món, số tiền (VND), thời điểm, trạng thái, danh mục và calo ước tính.
 */
export function parseInput(raw: string, now: Date = new Date()): ParsedExpenseInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      name: '',
      amount: 0,
      eatenAt: new Date(now.getTime()),
      status: 'eaten',
      category: DEFAULT_CATEGORY,
      calories: 0,
    };
  }

  const { remaining: withoutDateTime, eatenAt } = extractDateAndTime(trimmed, now);
  const { remaining: withoutAmount, amount } = extractAmount(withoutDateTime);
  const name = cleanExpenseName(withoutAmount);
  const status = determineStatus(eatenAt, now);
  const category = detectCategory(name);
  const calories = estimateCaloriesForExpense(name, category);

  return {
    name,
    amount,
    eatenAt,
    status,
    category,
    calories,
  };
}

/**
 * Tách nhiều khoản nhập cách nhau bằng dấu phẩy, chấm phẩy hoặc xuống dòng
 * (không tách dấu phẩy thập phân/hàng nghìn trong số như "1,5tr" hay "20,000").
 */
export function parseMultiInput(raw: string, now: Date = new Date()): ParsedExpenseInput[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  const segments = trimmed
    .split(/(?<!\d),(?!\d)|[;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (segments.length <= 1) {
    return [parseInput(trimmed, now)];
  }

  const parsedSegments = segments.map((segment) => parseInput(segment, now));
  const allValid = parsedSegments.every(
    (item) => item.name.trim().length > 0 && item.amount > 0,
  );

  return allValid ? parsedSegments : [parseInput(trimmed, now)];
}

export function formatCompactVnd(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded >= 1_000_000 && rounded % 100_000 === 0) {
    const m = rounded / 1_000_000;
    return `${Number.isInteger(m) ? m : String(m).replace('.', ',')}tr`;
  }
  if (rounded >= 1_000 && rounded % 1_000 === 0) {
    return `${rounded / 1_000}k`;
  }
  return formatVnd(rounded);
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

export function formatVietnameseDateTime(date: Date, now: Date = new Date()): string {
  const timeText = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayDiff = Math.round((targetDay - today) / 86_400_000);

  if (dayDiff === 0) return `Hôm nay, ${timeText}`;
  if (dayDiff === -1) return `Hôm qua, ${timeText}`;
  if (dayDiff === 1) return `Ngày mai, ${timeText}`;

  const dateText = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
  return `${dateText} ${timeText}`;
}
