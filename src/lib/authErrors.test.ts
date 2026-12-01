import { describe, expect, it } from 'vitest';
import { mapFirebaseAuthError, normalizeVietnamPhoneNumber } from './authErrors';

describe('normalizeVietnamPhoneNumber', () => {
  it('chuẩn hóa số bắt đầu bằng 0 sang +84', () => {
    expect(normalizeVietnamPhoneNumber('0912345678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneNumber('091 234 5678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneNumber('091-234-5678')).toBe('+84912345678');
  });

  it('chuẩn hóa số bắt đầu bằng 84 hoặc +84', () => {
    expect(normalizeVietnamPhoneNumber('84912345678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneNumber('+84912345678')).toBe('+84912345678');
  });

  it('ném lỗi rõ ràng khi số điện thoại rỗng hoặc sai định dạng', () => {
    expect(() => normalizeVietnamPhoneNumber('')).toThrow(/nhập số điện thoại/i);
    expect(() => normalizeVietnamPhoneNumber('123')).toThrow(/không hợp lệ/i);
    expect(() => normalizeVietnamPhoneNumber('abc')).toThrow(/không hợp lệ/i);
  });
});

describe('mapFirebaseAuthError', () => {
  it('đánh dấu isUnauthorizedDomain cho lỗi auth/unauthorized-domain', () => {
    const mapped = mapFirebaseAuthError({ code: 'auth/unauthorized-domain' });
    expect(mapped.isUnauthorizedDomain).toBe(true);
    expect(mapped.code).toBe('auth/unauthorized-domain');
    expect(mapped.message).toMatch(/Authorized domains/i);
  });

  it('map chính xác lỗi OTP sai và hết hạn', () => {
    const wrongOtp = mapFirebaseAuthError({ code: 'auth/invalid-verification-code' });
    expect(wrongOtp.message).toMatch(/OTP không đúng/i);
    expect(wrongOtp.isUnauthorizedDomain).toBe(false);

    const expiredOtp = mapFirebaseAuthError({ code: 'auth/code-expired' });
    expect(expiredOtp.message).toMatch(/hết hạn/i);
  });

  it('map lỗi email/password và OAuth', () => {
    expect(mapFirebaseAuthError({ code: 'auth/invalid-credential' }).message).toMatch(
      /không chính xác/i,
    );
    expect(mapFirebaseAuthError({ code: 'auth/email-already-in-use' }).message).toMatch(
      /đã được đăng ký/i,
    );
    expect(
      mapFirebaseAuthError({ code: 'auth/account-exists-with-different-credential' }).message,
    ).toMatch(/phương thức khác/i);
    expect(mapFirebaseAuthError({ code: 'auth/popup-blocked' }).message).toMatch(/popup/i);
  });

  it('fallback an toàn với lỗi không có mã Firebase', () => {
    const fromError = mapFirebaseAuthError(new Error('Lỗi tuỳ chỉnh'));
    expect(fromError.message).toBe('Lỗi tuỳ chỉnh');

    const unknown = mapFirebaseAuthError('unexpected');
    expect(unknown.message).toMatch(/thử lại/i);
  });
});
