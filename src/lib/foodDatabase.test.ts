import { describe, expect, it } from 'vitest';
import {
  DEFAULT_UNKNOWN_CALORIES,
  VIETNAMESE_FOOD_DATABASE,
  estimateCaloriesForExpense,
  findFoodCalorieMatch,
} from './foodDatabase';

describe('foodDatabase & fuzzy search calories', () => {
  it('chứa ít nhất 50 món ăn Việt Nam phổ biến và ước tính đúng các món mẫu', () => {
    expect(VIETNAMESE_FOOD_DATABASE.length).toBeGreaterThanOrEqual(50);

    expect(estimateCaloriesForExpense('cơm gà')).toBe(600);
    expect(estimateCaloriesForExpense('phở bò')).toBe(450);
    expect(estimateCaloriesForExpense('bánh mì')).toBe(350);
    expect(estimateCaloriesForExpense('trà sữa')).toBe(400);
    expect(estimateCaloriesForExpense('hủ tiếu')).toBe(400);
    expect(estimateCaloriesForExpense('xôi mặn')).toBe(500);
    expect(estimateCaloriesForExpense('cà phê sữa')).toBe(150);
  });

  it('hỗ trợ fuzzy search không dấu / sai chính tả nhẹ và fallback 300 kcal cho món chưa biết', () => {
    expect(findFoodCalorieMatch('com ga nuong mat ong')?.calories).toBe(600);
    expect(findFoodCalorieMatch('pho boo')?.calories).toBe(450);
    expect(findFoodCalorieMatch('cafe sua da')?.calories).toBe(150);
    expect(findFoodCalorieMatch('tra sua tran chau duong den')?.calories).toBe(400);

    // Không có trong database -> mặc định 300
    expect(findFoodCalorieMatch('món bí mậtxyz')).toBeNull();
    expect(estimateCaloriesForExpense('món bí mậtxyz')).toBe(DEFAULT_UNKNOWN_CALORIES);

    // Khoản chi không phải đồ ăn (Đi lại / Mua sắm / Hoá đơn) không cộng 300 kcal
    expect(estimateCaloriesForExpense('đổ xăng', 'Đi lại')).toBe(0);
    expect(estimateCaloriesForExpense('shopee', 'Mua sắm')).toBe(0);
  });
});
