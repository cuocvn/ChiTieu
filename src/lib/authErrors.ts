export interface MappedAuthError {
  message: string;
  code?: string;
  isUnauthorizedDomain: boolean;
}

const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

/**
 * Chuẩn hóa số điện thoại Việt Nam (0xxx -> +84xxx) hoặc E.164 (+...).
 */
export function normalizeVietnamPhoneNumber(rawInput: string): string {
  const cleaned = rawInput.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) {
    throw new Error('Vui lòng nhập số điện thoại.');
  }

  let normalized = cleaned;
  if (cleaned.startsWith('0')) {
    normalized = `+84${cleaned.slice(1)}`;
  } else if (cleaned.startsWith('84') && !cleaned.startsWith('+')) {
    normalized = `+${cleaned}`;
  }

  if (!E164_PHONE_REGEX.test(normalized)) {
    throw new Error('Số điện thoại không hợp lệ. Ví dụ hợp lệ: 0912345678 hoặc +84912345678.');
  }

  return normalized;
}

function getCurrentHostname(): string {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname;
  }
  return 'domain hiện tại';
}

const AUTH_ERROR_MESSAGES: Record<string, string | ((host: string) => string)> = {
  'auth/invalid-email': 'Địa chỉ email không đúng định dạng.',
  'auth/user-disabled': 'Tài khoản này đã bị vô hiệu hóa.',
  'auth/user-not-found': 'Email hoặc mật khẩu không chính xác.',
  'auth/wrong-password': 'Email hoặc mật khẩu không chính xác.',
  'auth/invalid-credential': 'Thông tin đăng nhập không chính xác hoặc đã hết hạn.',
  'auth/email-already-in-use': 'Email này đã được đăng ký. Vui lòng chuyển sang chế độ Đăng nhập.',
  'auth/weak-password': 'Mật khẩu quá yếu. Vui lòng dùng ít nhất 6 ký tự.',
  'auth/missing-password': 'Vui lòng nhập mật khẩu.',
  'auth/invalid-phone-number':
    'Số điện thoại không hợp lệ. Vui lòng nhập dạng 0912345678 hoặc +84912345678.',
  'auth/missing-phone-number': 'Vui lòng nhập số điện thoại.',
  'auth/invalid-verification-code': 'Mã OTP không đúng. Vui lòng kiểm tra lại 6 chữ số.',
  'auth/code-expired': 'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
  'auth/missing-verification-code': 'Vui lòng nhập mã OTP.',
  'auth/session-expired': 'Phiên xác thực OTP đã hết hạn. Vui lòng gửi lại mã mới.',
  'auth/captcha-check-failed':
    'Xác thực reCAPTCHA thất bại. Hãy kiểm tra kết nối mạng hoặc tải lại trang.',
  'auth/invalid-app-credential':
    'Không thể xác thực reCAPTCHA cho ứng dụng. Kiểm tra Authorized domains và cấu hình Phone Auth trên Firebase Console.',
  'auth/quota-exceeded': 'Đã vượt giới hạn gửi SMS OTP của dự án Firebase. Vui lòng thử lại sau.',
  'auth/unauthorized-domain': (host) =>
    `Domain "${host}" chưa được cấp phép trong Firebase Console (Authentication → Settings → Authorized domains).`,
  'auth/operation-not-allowed':
    'Phương thức đăng nhập này chưa được bật trong Firebase Console (Authentication → Sign-in method).',
  'auth/popup-blocked':
    'Trình duyệt đã chặn cửa sổ đăng nhập popup. Vui lòng cho phép popup cho trang web này.',
  'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.',
  'auth/cancelled-popup-request': 'Yêu cầu đăng nhập popup trước đó đã bị hủy.',
  'auth/account-exists-with-different-credential':
    'Email này đã được đăng ký bằng phương thức khác (ví dụ Google hoặc Email/Mật khẩu). Hãy dùng phương thức cũ để đăng nhập.',
  'auth/too-many-requests':
    'Quá nhiều yêu cầu hoặc thử sai liên tiếp. Vui lòng đợi vài phút rồi thử lại.',
  'auth/network-request-failed': 'Không thể kết nối mạng tới Firebase. Vui lòng kiểm tra Internet.',
  'auth/user-token-expired': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'auth/invalid-user-token': 'Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.',
  'auth/requires-recent-login': 'Vui lòng đăng nhập lại để thực hiện thao tác bảo mật này.',
  'auth/credential-already-in-use': 'Thông tin xác thực này đã được liên kết với một tài khoản khác.',
};

const TOKEN_EXPIRED_CODES = new Set([
  'auth/user-token-expired',
  'auth/invalid-user-token',
  'auth/user-disabled',
  'unauthenticated',
]);

export function isTokenExpiredError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  return TOKEN_EXPIRED_CODES.has(code);
}

export function mapFirebaseAuthError(error: unknown): MappedAuthError {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : undefined;

  const isUnauthorizedDomain = code === 'auth/unauthorized-domain';
  if (code && code in AUTH_ERROR_MESSAGES) {
    const entry = AUTH_ERROR_MESSAGES[code];
    const message = typeof entry === 'function' ? entry(getCurrentHostname()) : entry;
    return { message, code, isUnauthorizedDomain };
  }

  if (error instanceof Error && error.message) {
    return {
      message: error.message,
      code,
      isUnauthorizedDomain,
    };
  }

  return {
    message: 'Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại.',
    code,
    isUnauthorizedDomain: false,
  };
}
