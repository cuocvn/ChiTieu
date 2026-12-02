import { describe, expect, it } from 'vitest';
import { formatCompactVnd, formatVnd, parseInput, parseMultiInput } from './parser';

// Mốc thời gian cố định: 2026-12-01 12:00:00 (giờ local)
const FIXED_NOW = new Date(2026, 11, 1, 12, 0, 0, 0);

describe('parseInput', () => {
  it('1. parse ví dụ cơ bản "cơm gà 30k" dùng now và status eaten', () => {
    const result = parseInput('cơm gà 30k', FIXED_NOW);
    expect(result.name).toBe('cơm gà');
    expect(result.amount).toBe(30000);
    expect(result.eatenAt.getTime()).toBe(FIXED_NOW.getTime());
    expect(result.status).toBe('eaten');
  });

  it('2. parse ví dụ "phở 45k 12h30 25/12" ra đúng năm hiện tại và status planned khi sau now', () => {
    const result = parseInput('phở 45k 12h30 25/12', FIXED_NOW);
    expect(result.name).toBe('phở');
    expect(result.amount).toBe(45000);
    expect(result.eatenAt).toEqual(new Date(2026, 11, 25, 12, 30, 0, 0));
    expect(result.status).toBe('planned');
  });

  it('3. parse "phở 45k 12h30 25/12" thành eaten khi now đã qua 25/12', () => {
    const afterChristmas = new Date(2026, 11, 26, 9, 0, 0, 0);
    const result = parseInput('phở 45k 12h30 25/12', afterChristmas);
    expect(result.eatenAt).toEqual(new Date(2026, 11, 25, 12, 30, 0, 0));
    expect(result.status).toBe('eaten');
  });

  it('4. parse ví dụ "trà sữa 35k mai 15h" thành planned vào ngày mai 15:00', () => {
    const result = parseInput('trà sữa 35k mai 15h', FIXED_NOW);
    expect(result.name).toBe('trà sữa');
    expect(result.amount).toBe(35000);
    expect(result.eatenAt).toEqual(new Date(2026, 11, 2, 15, 0, 0, 0));
    expect(result.status).toBe('planned');
  });

  it('5. parse ví dụ "xăng 100k hôm qua" thành eaten vào ngày hôm qua', () => {
    const result = parseInput('xăng 100k hôm qua', FIXED_NOW);
    expect(result.name).toBe('xăng');
    expect(result.amount).toBe(100000);
    expect(result.eatenAt.getFullYear()).toBe(2026);
    expect(result.eatenAt.getMonth()).toBe(10); // Tháng 11
    expect(result.eatenAt.getDate()).toBe(30);
    expect(result.status).toBe('eaten');
  });

  it('6. hỗ trợ tiền viết hoa K, nghìn, ngàn', () => {
    expect(parseInput('bún bò 50K', FIXED_NOW)).toMatchObject({
      name: 'bún bò',
      amount: 50000,
    });
    expect(parseInput('bánh cuốn 35 nghìn', FIXED_NOW)).toMatchObject({
      name: 'bánh cuốn',
      amount: 35000,
    });
    expect(parseInput('cà phê 25 ngàn', FIXED_NOW)).toMatchObject({
      name: 'cà phê',
      amount: 25000,
    });
  });

  it('7. hỗ trợ đơn vị triệu: "1tr5", "1.5tr", "1,5tr", "2tr"', () => {
    expect(parseInput('tiệc sinh nhật 1tr5', FIXED_NOW)).toMatchObject({
      name: 'tiệc sinh nhật',
      amount: 1500000,
    });
    expect(parseInput('buffet hải sản 1.5tr', FIXED_NOW)).toMatchObject({
      name: 'buffet hải sản',
      amount: 1500000,
    });
    expect(parseInput('liên hoan 1,5tr', FIXED_NOW)).toMatchObject({
      name: 'liên hoan',
      amount: 1500000,
    });
    expect(parseInput('đặt bàn 2tr', FIXED_NOW)).toMatchObject({
      name: 'đặt bàn',
      amount: 2000000,
    });
  });

  it('8. hỗ trợ đơn vị trăm: "2 trăm", "2trăm", "2 trăm rưỡi", "5 trăm nghìn"', () => {
    expect(parseInput('lẩu thái 2 trăm', FIXED_NOW)).toMatchObject({
      name: 'lẩu thái',
      amount: 200000,
    });
    expect(parseInput('nướng BBQ 2trăm', FIXED_NOW)).toMatchObject({
      name: 'nướng BBQ',
      amount: 200000,
    });
    expect(parseInput('ốc 2 trăm rưỡi', FIXED_NOW)).toMatchObject({
      name: 'ốc',
      amount: 250000,
    });
    expect(parseInput('hải sản 5 trăm nghìn', FIXED_NOW)).toMatchObject({
      name: 'hải sản',
      amount: 500000,
    });
  });

  it('9. hỗ trợ phân tách hàng nghìn bằng dấu chấm và khoảng trắng: "30.000", "45 000", "1.250.000"', () => {
    expect(parseInput('cơm tấm 30.000', FIXED_NOW)).toMatchObject({
      name: 'cơm tấm',
      amount: 30000,
    });
    expect(parseInput('bún chả 45 000', FIXED_NOW)).toMatchObject({
      name: 'bún chả',
      amount: 45000,
    });
    expect(parseInput('tiệc nhóm 1.250.000đ', FIXED_NOW)).toMatchObject({
      name: 'tiệc nhóm',
      amount: 1250000,
    });
  });

  it('10. hỗ trợ số lẻ dạng "30k5" và số nguyên lớn "35000" / "500đ"', () => {
    expect(parseInput('mì cay 30k5', FIXED_NOW)).toMatchObject({
      name: 'mì cay',
      amount: 30500,
    });
    expect(parseInput('hủ tiếu 35000', FIXED_NOW)).toMatchObject({
      name: 'hủ tiếu',
      amount: 35000,
    });
    expect(parseInput('kẹo cao su 500đ', FIXED_NOW)).toMatchObject({
      name: 'kẹo cao su',
      amount: 500,
    });
  });

  it('11. parse định dạng giờ "12:30", "15h", "8h tối" trong ngày hiện tại', () => {
    const pastTime = parseInput('bánh mì 20k 07:30', FIXED_NOW);
    expect(pastTime.eatenAt).toEqual(new Date(2026, 11, 1, 7, 30, 0, 0));
    expect(pastTime.status).toBe('eaten');

    const futureTime = parseInput('trà chanh 15k 15h', FIXED_NOW);
    expect(futureTime.eatenAt).toEqual(new Date(2026, 11, 1, 15, 0, 0, 0));
    expect(futureTime.status).toBe('planned');

    const eveningTime = parseInput('bún riêu 40k 8h tối', FIXED_NOW);
    expect(eveningTime.eatenAt).toEqual(new Date(2026, 11, 1, 20, 0, 0, 0));
    expect(eveningTime.status).toBe('planned');
  });

  it('12. parse định dạng ngày dấu gạch ngang "25-12" và có năm "05-11-2026"', () => {
    const res1 = parseInput('gà rán 90k 25-12', FIXED_NOW);
    expect(res1.name).toBe('gà rán');
    expect(res1.eatenAt.getMonth()).toBe(11);
    expect(res1.eatenAt.getDate()).toBe(25);
    expect(res1.status).toBe('planned');

    const res2 = parseInput('bún đậu 65k 05-11-2026 11:45', FIXED_NOW);
    expect(res2.eatenAt).toEqual(new Date(2026, 10, 5, 11, 45, 0, 0));
    expect(res2.status).toBe('eaten');
  });

  it('13. parse thời gian tương đối "sáng nay", "tối nay", "tối qua"', () => {
    const morning = parseInput('xôi mặn 20k sáng nay', FIXED_NOW);
    expect(morning.name).toBe('xôi mặn');
    expect(morning.eatenAt).toEqual(new Date(2026, 11, 1, 8, 0, 0, 0));
    expect(morning.status).toBe('eaten');

    const tonight = parseInput('bánh tráng trộn 25k tối nay', FIXED_NOW);
    expect(tonight.name).toBe('bánh tráng trộn');
    expect(tonight.eatenAt).toEqual(new Date(2026, 11, 1, 19, 0, 0, 0));
    expect(tonight.status).toBe('planned');

    const lastNight = parseInput('cháo vịt 40k tối qua', FIXED_NOW);
    expect(lastNight.name).toBe('cháo vịt');
    expect(lastNight.eatenAt).toEqual(new Date(2026, 10, 30, 19, 0, 0, 0));
    expect(lastNight.status).toBe('eaten');
  });

  it('14. kết hợp từ nối "lúc", "ngày" và đổi thứ tự số tiền đứng đầu', () => {
    const res = parseInput('45k phở bò lúc 18h30 ngày 02/12', FIXED_NOW);
    expect(res.name).toBe('phở bò');
    expect(res.amount).toBe(45000);
    expect(res.eatenAt).toEqual(new Date(2026, 11, 2, 18, 30, 0, 0));
    expect(res.status).toBe('planned');
  });

  it('15. không nhầm "phô mai" là ngày mai, "cơm tối" là giờ và "7up" là tiền', () => {
    const cheeseBread = parseInput('bánh mì phô mai 25k', FIXED_NOW);
    expect(cheeseBread.name).toBe('bánh mì phô mai');
    expect(cheeseBread.amount).toBe(25000);
    expect(cheeseBread.eatenAt.getTime()).toBe(FIXED_NOW.getTime());
    expect(cheeseBread.status).toBe('eaten');

    const dinner = parseInput('cơm tối 30k', FIXED_NOW);
    expect(dinner.name).toBe('cơm tối');
    expect(dinner.amount).toBe(30000);
    expect(dinner.eatenAt.getTime()).toBe(FIXED_NOW.getTime());

    const sevenUp = parseInput('7up 15k', FIXED_NOW);
    expect(sevenUp.name).toBe('7up');
    expect(sevenUp.amount).toBe(15000);
  });

  it('16. xử lý an toàn input rỗng hoặc chưa có số tiền', () => {
    const empty = parseInput('   ', FIXED_NOW);
    expect(empty.name).toBe('');
    expect(empty.amount).toBe(0);
    expect(empty.status).toBe('eaten');

    const noAmount = parseInput('cơm sườn bì chả', FIXED_NOW);
    expect(noAmount.name).toBe('cơm sườn bì chả');
    expect(noAmount.amount).toBe(0);
  });

  it('17. formatVnd hiển thị chuẩn dấu phân tách Việt Nam', () => {
    expect(formatVnd(30000)).toBe('30.000 đ');
    expect(formatVnd(1500000)).toBe('1.500.000 đ');
  });

  it('18. tự nhận diện category: mặc định Ăn uống, xăng/grab -> Đi lại, mua/shopee -> Mua sắm, hoá đơn -> Hoá đơn', () => {
    expect(parseInput('cơm gà 30k', FIXED_NOW).category).toBe('Ăn uống');
    expect(parseInput('nước mía 15k', FIXED_NOW).category).toBe('Ăn uống');
    expect(parseInput('xăng 100k hôm qua', FIXED_NOW).category).toBe('Đi lại');
    expect(parseInput('grab 45k', FIXED_NOW).category).toBe('Đi lại');
    expect(parseInput('mua áo khoác 250k', FIXED_NOW).category).toBe('Mua sắm');
    expect(parseInput('shopee 150k', FIXED_NOW).category).toBe('Mua sắm');
    expect(parseInput('tiền điện 450k', FIXED_NOW).category).toBe('Hoá đơn');
  });

  it('19. parseMultiInput tách nhiều món cách bằng dấu phẩy và giữ nguyên món có dấu phẩy thời gian/tiền', () => {
    const multi = parseMultiInput('cơm gà 30k, trà đá 5k, xăng 50k', FIXED_NOW);
    expect(multi).toHaveLength(3);
    expect(multi[0]).toMatchObject({ name: 'cơm gà', amount: 30000, category: 'Ăn uống' });
    expect(multi[1]).toMatchObject({ name: 'trà đá', amount: 5000, category: 'Ăn uống' });
    expect(multi[2]).toMatchObject({ name: 'xăng', amount: 50000, category: 'Đi lại' });

    const singleWithDateComma = parseMultiInput('phở 45k, 12h30 25/12', FIXED_NOW);
    expect(singleWithDateComma).toHaveLength(1);
    expect(singleWithDateComma[0]).toMatchObject({ name: 'phở', amount: 45000 });

    const singleDecimal = parseMultiInput('tiệc 1,5tr', FIXED_NOW);
    expect(singleDecimal).toHaveLength(1);
    expect(singleDecimal[0].amount).toBe(1_500_000);

    expect(formatCompactVnd(30_000)).toBe('30k');
    expect(formatCompactVnd(1_500_000)).toBe('1,5tr');
  });

  it('20. tự động ước tính calories qua fuzzy search và fallback 300 kcal', () => {
    expect(parseInput('cơm gà 30k', FIXED_NOW).calories).toBe(600);
    expect(parseInput('phở bò 45k', FIXED_NOW).calories).toBe(450);
    expect(parseInput('món siêu lạ 25k', FIXED_NOW).calories).toBe(300);
  });
});
