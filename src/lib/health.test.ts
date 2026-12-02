import { describe, expect, it } from 'vitest';
import {
  BIRTH_YEARS_DESC,
  calculateAge,
  calculateBmi,
  calculateBmr,
  calculateTdee,
  classifyBmi,
  computeHealthMetrics,
  isValidHealthProfileInput,
} from './health';

describe('health calculations (BMI & Mifflin-St Jeor TDEE)', () => {
  it('tính tuổi đúng theo năm hiện tại và tạo đủ năm sinh từ 1950 đến 2010', () => {
    const now2026 = new Date(2026, 5, 1);
    expect(calculateAge(1996, now2026)).toBe(30);
    expect(BIRTH_YEARS_DESC[0]).toBe(2010);
    expect(BIRTH_YEARS_DESC[BIRTH_YEARS_DESC.length - 1]).toBe(1950);
    expect(BIRTH_YEARS_DESC).toHaveLength(61);
  });

  it('tính BMI làm tròn 1 chữ số thập phân và phân loại đúng 4 ngưỡng', () => {
    expect(calculateBmi(50, 170)).toBe(17.3);
    expect(classifyBmi(18.4)).toEqual({ category: 'Gầy', tone: 'underweight' });
    expect(classifyBmi(18.5)).toEqual({ category: 'Bình thường', tone: 'normal' });
    expect(classifyBmi(24.9)).toEqual({ category: 'Bình thường', tone: 'normal' });
    expect(classifyBmi(25.0)).toEqual({ category: 'Thừa cân', tone: 'overweight' });
    expect(classifyBmi(29.9)).toEqual({ category: 'Thừa cân', tone: 'overweight' });
    expect(classifyBmi(30.0)).toEqual({ category: 'Béo phì', tone: 'obese' });
  });

  it('tính BMR Mifflin-St Jeor cho Nam và Nữ rồi quy đổi TDEE làm tròn hàng chục', () => {
    const bmrMale = calculateBmr({ gender: 'male', weightKg: 70, heightCm: 175 }, 30);
    // 10*70 + 6.25*175 - 5*30 + 5 = 700 + 1093.75 - 150 + 5 = 1648.75
    expect(bmrMale).toBe(1648.75);
    expect(calculateTdee(bmrMale, 'sedentary')).toBe(1980); // 1978.5 -> 1980
    expect(calculateTdee(bmrMale, 'moderate')).toBe(2560); // 2555.5625 -> 2560
    expect(calculateTdee(bmrMale, 'active')).toBe(2840); // 2844.09375 -> 2840

    const bmrFemale = calculateBmr({ gender: 'female', weightKg: 55, heightCm: 160 }, 26);
    // 10*55 + 6.25*160 - 5*26 - 161 = 550 + 1000 - 130 - 161 = 1259
    expect(bmrFemale).toBe(1259);
    expect(calculateTdee(bmrFemale, 'light')).toBe(1730); // 1731.125 -> 1730
  });

  it('computeHealthMetrics trả về kết quả tổng hợp nhất quán và kiểm tra bounds', () => {
    const metrics = computeHealthMetrics(
      {
        gender: 'male',
        heightCm: 175,
        weightKg: 70,
        birthYear: 1996,
        activityLevel: 'moderate',
      },
      new Date(2026, 0, 1),
    );

    expect(metrics).toEqual({
      age: 30,
      bmi: 22.9,
      bmiCategory: 'Bình thường',
      bmiTone: 'normal',
      bmr: 1649,
      tdee: 2560,
      activityMultiplier: 1.55,
      activityLabel: 'Vận động vừa',
    });

    expect(
      isValidHealthProfileInput({
        gender: 'female',
        heightCm: 160,
        weightKg: 55,
        birthYear: 2000,
        activityLevel: 'light',
      }),
    ).toBe(true);
    expect(
      isValidHealthProfileInput({
        gender: 'female',
        heightCm: 120,
        weightKg: 55,
        birthYear: 2000,
        activityLevel: 'light',
      }),
    ).toBe(false);
  });
});
