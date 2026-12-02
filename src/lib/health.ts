export type Gender = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type BmiCategory = 'Gầy' | 'Bình thường' | 'Thừa cân' | 'Béo phì';

export type BmiTone = 'underweight' | 'normal' | 'overweight' | 'obese';

export interface ActivityOption {
  value: ActivityLevel;
  label: string;
  multiplier: number;
  description: string;
}

export interface HealthProfileInput {
  gender: Gender;
  heightCm: number;
  weightKg: number;
  birthYear: number;
  activityLevel: ActivityLevel;
}

export interface HealthMetrics {
  age: number;
  bmi: number;
  bmiCategory: BmiCategory;
  bmiTone: BmiTone;
  bmr: number;
  tdee: number;
  activityMultiplier: number;
  activityLabel: string;
}

export const HEIGHT_MIN_CM = 130;
export const HEIGHT_MAX_CM = 210;
export const WEIGHT_MIN_KG = 30;
export const WEIGHT_MAX_KG = 150;
export const BIRTH_YEAR_MIN = 1950;
export const BIRTH_YEAR_MAX = 2010;

export const ACTIVITY_OPTIONS: ReadonlyArray<ActivityOption> = [
  {
    value: 'sedentary',
    label: 'Ít vận động',
    multiplier: 1.2,
    description: 'Ngồi nhiều, làm việc văn phòng, ít tập thể dục',
  },
  {
    value: 'light',
    label: 'Vận động nhẹ',
    multiplier: 1.375,
    description: 'Tập thể dục nhẹ 1–3 ngày/tuần',
  },
  {
    value: 'moderate',
    label: 'Vận động vừa',
    multiplier: 1.55,
    description: 'Tập thể dục vừa phải 3–5 ngày/tuần',
  },
  {
    value: 'active',
    label: 'Vận động nhiều',
    multiplier: 1.725,
    description: 'Tập luyện cường độ cao 6–7 ngày/tuần',
  },
];

export const ACTIVITY_OPTION_MAP: Record<ActivityLevel, ActivityOption> = {
  sedentary: ACTIVITY_OPTIONS[0],
  light: ACTIVITY_OPTIONS[1],
  moderate: ACTIVITY_OPTIONS[2],
  active: ACTIVITY_OPTIONS[3],
};

export const DEFAULT_HEALTH_INPUT: HealthProfileInput = {
  gender: 'male',
  heightCm: 168,
  weightKg: 60,
  birthYear: 1996,
  activityLevel: 'moderate',
};

export const BIRTH_YEARS_DESC: ReadonlyArray<number> = Array.from(
  { length: BIRTH_YEAR_MAX - BIRTH_YEAR_MIN + 1 },
  (_, index) => BIRTH_YEAR_MAX - index,
);

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeHealthProfileInput(raw: Partial<HealthProfileInput>): HealthProfileInput {
  const gender: Gender = raw.gender === 'female' ? 'female' : 'male';
  const activityLevel: ActivityLevel =
    raw.activityLevel && raw.activityLevel in ACTIVITY_OPTION_MAP
      ? raw.activityLevel
      : DEFAULT_HEALTH_INPUT.activityLevel;

  return {
    gender,
    heightCm: clampInt(raw.heightCm ?? DEFAULT_HEALTH_INPUT.heightCm, HEIGHT_MIN_CM, HEIGHT_MAX_CM),
    weightKg: clampInt(raw.weightKg ?? DEFAULT_HEALTH_INPUT.weightKg, WEIGHT_MIN_KG, WEIGHT_MAX_KG),
    birthYear: clampInt(
      raw.birthYear ?? DEFAULT_HEALTH_INPUT.birthYear,
      BIRTH_YEAR_MIN,
      BIRTH_YEAR_MAX,
    ),
    activityLevel,
  };
}

export function isValidHealthProfileInput(value: unknown): value is HealthProfileInput {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const validGender = candidate.gender === 'male' || candidate.gender === 'female';
  const validActivity =
    typeof candidate.activityLevel === 'string' && candidate.activityLevel in ACTIVITY_OPTION_MAP;
  const validHeight =
    typeof candidate.heightCm === 'number' &&
    Number.isInteger(candidate.heightCm) &&
    candidate.heightCm >= HEIGHT_MIN_CM &&
    candidate.heightCm <= HEIGHT_MAX_CM;
  const validWeight =
    typeof candidate.weightKg === 'number' &&
    Number.isInteger(candidate.weightKg) &&
    candidate.weightKg >= WEIGHT_MIN_KG &&
    candidate.weightKg <= WEIGHT_MAX_KG;
  const validBirthYear =
    typeof candidate.birthYear === 'number' &&
    Number.isInteger(candidate.birthYear) &&
    candidate.birthYear >= BIRTH_YEAR_MIN &&
    candidate.birthYear <= BIRTH_YEAR_MAX;

  return validGender && validActivity && validHeight && validWeight && validBirthYear;
}

/**
 * Tuổi = Năm hiện tại - Năm sinh
 */
export function calculateAge(birthYear: number, now: Date = new Date()): number {
  const clampedYear = clampInt(birthYear, BIRTH_YEAR_MIN, BIRTH_YEAR_MAX);
  return Math.max(1, now.getFullYear() - clampedYear);
}

/**
 * BMI = Cân nặng (kg) / (Chiều cao (m) * Chiều cao (m)), làm tròn 1 chữ số thập phân.
 */
export function calculateBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  if (heightM <= 0) return 0;
  const raw = weightKg / (heightM * heightM);
  return Math.round(raw * 10) / 10;
}

/**
 * Phân loại BMI: < 18.5 (Gầy), 18.5 - 24.9 (Bình thường), 25 - 29.9 (Thừa cân), >= 30 (Béo phì).
 */
export function classifyBmi(bmi: number): { category: BmiCategory; tone: BmiTone } {
  if (bmi < 18.5) {
    return { category: 'Gầy', tone: 'underweight' };
  }
  if (bmi < 25) {
    return { category: 'Bình thường', tone: 'normal' };
  }
  if (bmi < 30) {
    return { category: 'Thừa cân', tone: 'overweight' };
  }
  return { category: 'Béo phì', tone: 'obese' };
}

/**
 * BMR theo công thức Mifflin-St Jeor:
 * - Nam: (10 * Cân nặng) + (6.25 * Chiều cao) - (5 * Tuổi) + 5
 * - Nữ: (10 * Cân nặng) + (6.25 * Chiều cao) - (5 * Tuổi) - 161
 */
export function calculateBmr(
  input: Pick<HealthProfileInput, 'gender' | 'weightKg' | 'heightCm'>,
  age: number,
): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * age;
  return input.gender === 'male' ? base + 5 : base - 161;
}

/**
 * TDEE = BMR * Hệ số vận động, làm tròn đến hàng chục.
 */
export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  const multiplier = ACTIVITY_OPTION_MAP[activityLevel].multiplier;
  return Math.round((bmr * multiplier) / 10) * 10;
}

export function computeHealthMetrics(
  input: HealthProfileInput,
  now: Date = new Date(),
): HealthMetrics {
  const safe = sanitizeHealthProfileInput(input);
  const age = calculateAge(safe.birthYear, now);
  const bmi = calculateBmi(safe.weightKg, safe.heightCm);
  const { category: bmiCategory, tone: bmiTone } = classifyBmi(bmi);
  const rawBmr = calculateBmr(safe, age);
  const bmr = Math.round(rawBmr);
  const tdee = calculateTdee(rawBmr, safe.activityLevel);
  const activity = ACTIVITY_OPTION_MAP[safe.activityLevel];

  return {
    age,
    bmi,
    bmiCategory,
    bmiTone,
    bmr,
    tdee,
    activityMultiplier: activity.multiplier,
    activityLabel: activity.label,
  };
}
