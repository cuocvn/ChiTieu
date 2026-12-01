import { useEffect, useState, type FormEvent } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { mapFirebaseAuthError, type MappedAuthError } from '../lib/authErrors';

type AuthTabId = 'email' | 'phone' | 'google' | 'facebook';

interface AuthTabOption {
  id: AuthTabId;
  label: string;
}

const AUTH_TABS: readonly AuthTabOption[] = [
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Số điện thoại' },
  { id: 'google', label: 'Google' },
  { id: 'facebook', label: 'Facebook' },
];

const RECAPTCHA_CONTAINER_ID = 'recaptcha-container';

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3 4.7 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.5-2.1 3.2l2.9 2.4c1.7-1.6 2.9-4 2.9-7.9z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.1C24 5.4 18.6 0 12 0S0 5.4 0 12.1C0 18.1 4.4 23.1 10.1 24v-8.4H7.1v-3.5h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9v2.3h3.4l-.5 3.5h-2.9V24C19.6 23.1 24 18.1 24 12.1z"
      />
    </svg>
  );
}

export function LoginPage() {
  const {
    user,
    loading,
    isConfigured,
    missingEnvVars,
    sessionMessage,
    clearSessionMessage,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    signInWithGoogle,
    signInWithFacebook,
    sendPhoneOtp,
    confirmPhoneOtp,
    resetPhoneRecaptcha,
  } = useAuth();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState<AuthTabId>('email');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<MappedAuthError | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Email/Password state
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phone OTP state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  if (!loading && user) {
    const state = location.state as LocationState | null;
    const redirectPath = state?.from?.pathname
      ? `${state.from.pathname}${state.from.search ?? ''}`
      : '/';
    return <Navigate to={redirectPath} replace />;
  }

  const clearFeedback = () => {
    setAuthError(null);
    setInfoMessage(null);
    clearSessionMessage?.();
  };

  const handleTabChange = (tabId: AuthTabId) => {
    setActiveTab(tabId);
    clearFeedback();
  };

  const runAuthAction = async (action: () => Promise<void>) => {
    clearFeedback();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAuthError({
        message: 'Đang mất kết nối Internet. Vui lòng kết nối mạng để đăng nhập.',
        code: 'auth/network-request-failed',
        isUnauthorizedDomain: false,
      });
      return;
    }
    setSubmitting(true);
    try {
      await action();
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runAuthAction(async () => {
      if (!email.trim()) {
        throw new Error('Vui lòng nhập địa chỉ email.');
      }
      if (password.length < 6) {
        throw new Error('Mật khẩu cần có ít nhất 6 ký tự.');
      }

      if (isRegisterMode) {
        await signUpWithEmail(email, password, displayName);
      } else {
        await signInWithEmail(email, password);
      }
    });
  };

  const handleResetPassword = () => {
    void runAuthAction(async () => {
      if (!email.trim()) {
        throw new Error('Hãy nhập email ở ô phía trên để nhận link đặt lại mật khẩu.');
      }
      await resetPassword(email);
      setInfoMessage('Đã gửi email đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (và mục Spam).');
    });
  };

  const handleSendOtp = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runAuthAction(async () => {
      const confirmation = await sendPhoneOtp(phoneNumber, RECAPTCHA_CONTAINER_ID);
      setConfirmationResult(confirmation);
      setOtpCode('');
      setInfoMessage('Đã gửi mã OTP qua SMS. Vui lòng nhập mã gồm 6 chữ số.');
    });
  };

  const handleConfirmOtp = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!confirmationResult) {
      return;
    }
    void runAuthAction(async () => {
      await confirmPhoneOtp(confirmationResult, otpCode);
    });
  };

  const handleResetPhoneFlow = () => {
    clearFeedback();
    setConfirmationResult(null);
    setOtpCode('');
    resetPhoneRecaptcha();
  };

  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const isPhoneDomainRisk =
    typeof window !== 'undefined' &&
    window.location.protocol !== 'https:' &&
    hostname !== 'localhost';

  return (
    <main className="page-center auth-page">
      <section className="auth-card" aria-labelledby="auth-heading">
        <header className="auth-header">
          <div className="brand-badge" aria-hidden="true">
            🍜
          </div>
          <div>
            <h1 id="auth-heading">ĂnGìChiTiêu</h1>
            <p className="subtitle">Ghi chi tiêu đồ ăn nhanh chóng, đồng bộ đa thiết bị</p>
          </div>
        </header>

        {!isOnline && (
          <div className="alert alert-warning" role="alert">
            Bạn đang ngoại tuyến. Cần kết nối Internet để đăng nhập hoặc nhận mã OTP.
          </div>
        )}

        {sessionMessage && (
          <div className="alert alert-warning" role="alert">
            {sessionMessage}
          </div>
        )}

        {!isConfigured && (
          <div className="alert alert-warning" role="alert">
            <strong>Chưa cấu hình Firebase!</strong>
            <p>
              Hãy tạo file <code>.env.local</code> từ <code>.env.example</code> và bổ sung các biến:
            </p>
            <p className="code-list">{missingEnvVars.join(', ')}</p>
          </div>
        )}

        <div className="tab-list" role="tablist" aria-label="Phương thức đăng nhập">
          {AUTH_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.id)}
              disabled={submitting}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {authError && (
          <div className="alert alert-error" role="alert">
            <p>{authError.message}</p>
            {authError.isUnauthorizedDomain && (
              <p className="hint-text">
                Cách sửa: Mở <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>, bấm{' '}
                <strong>Add domain</strong> và thêm <code>{hostname}</code>.
              </p>
            )}
          </div>
        )}

        {infoMessage && (
          <div className="alert alert-info" role="status">
            {infoMessage}
          </div>
        )}

        {activeTab === 'email' && (
          <div role="tabpanel" id="panel-email" aria-labelledby="tab-email" className="tab-panel">
            <div className="mode-switch">
              <button
                type="button"
                aria-pressed={!isRegisterMode}
                className={!isRegisterMode ? 'active' : ''}
                onClick={() => {
                  setIsRegisterMode(false);
                  clearFeedback();
                }}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                aria-pressed={isRegisterMode}
                className={isRegisterMode ? 'active' : ''}
                onClick={() => {
                  setIsRegisterMode(true);
                  clearFeedback();
                }}
              >
                Tạo tài khoản
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="auth-form" noValidate>
              {isRegisterMode && (
                <label className="field">
                  <span>Tên hiển thị (tuỳ chọn)</span>
                  <input
                    type="text"
                    name="displayName"
                    autoComplete="name"
                    placeholder="VD: Hoàng Quốc"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={submitting || !isConfigured}
                  />
                </label>
              )}

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  placeholder="ban@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting || !isConfigured}
                />
              </label>

              <label className="field">
                <span>Mật khẩu</span>
                <div className="password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                    placeholder="Ít nhất 6 ký tự"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting || !isConfigured}
                  />
                  <button
                    type="button"
                    className="ghost-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                className="primary-btn"
                disabled={submitting || !isConfigured}
              >
                {submitting
                  ? 'Đang xử lý...'
                  : isRegisterMode
                    ? 'Đăng ký tài khoản'
                    : 'Đăng nhập bằng Email'}
              </button>

              {!isRegisterMode && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={handleResetPassword}
                  disabled={submitting || !isConfigured}
                >
                  Quên mật khẩu?
                </button>
              )}
            </form>
          </div>
        )}

        {activeTab === 'phone' && (
          <div role="tabpanel" id="panel-phone" aria-labelledby="tab-phone" className="tab-panel">
            {!confirmationResult ? (
              <form onSubmit={handleSendOtp} className="auth-form" noValidate>
                <label className="field">
                  <span>Số điện thoại</span>
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="0912345678 hoặc +84912345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    disabled={submitting || !isConfigured}
                  />
                </label>

                <p className="helper-note">
                  Sử dụng reCAPTCHA ẩn (invisible). Trên môi trường web production cần chạy trên domain đã được
                  cấp phép trong Firebase Console.
                </p>

                {isPhoneDomainRisk && (
                  <p className="alert alert-warning hint-text" role="note">
                    Lưu ý: Bạn đang mở qua <code>{window.location.origin}</code>. Phone Auth thực tế chỉ chạy ổn
                    định trên <code>localhost</code> (cùng số test) hoặc domain HTTPS đã thêm vào{' '}
                    <strong>Authorized domains</strong>.
                  </p>
                )}

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={submitting || !isConfigured}
                >
                  {submitting ? 'Đang gửi OTP...' : 'Gửi mã OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmOtp} className="auth-form" noValidate>
                <p className="helper-note">
                  Đang xác thực cho số <strong>{phoneNumber}</strong>
                </p>

                <label className="field">
                  <span>Mã OTP (6 chữ số)</span>
                  <input
                    type="text"
                    name="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    disabled={submitting}
                  />
                </label>

                <button type="submit" className="primary-btn" disabled={submitting}>
                  {submitting ? 'Đang xác nhận...' : 'Xác nhận OTP'}
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleResetPhoneFlow}
                  disabled={submitting}
                >
                  Đổi số / Gửi lại mã
                </button>
              </form>
            )}
          </div>
        )}

        {activeTab === 'google' && (
          <div role="tabpanel" id="panel-google" aria-labelledby="tab-google" className="tab-panel oauth-panel">
            <p className="helper-note">
              Đăng nhập nhanh bằng tài khoản Google. Hệ thống sẽ tự tạo hồ sơ nếu đây là lần đầu bạn sử dụng.
            </p>
            <button
              type="button"
              className="oauth-btn"
              onClick={() => void runAuthAction(signInWithGoogle)}
              disabled={submitting || !isConfigured}
            >
              <GoogleIcon />
              <span>{submitting ? 'Đang kết nối Google...' : 'Đăng nhập bằng Google'}</span>
            </button>
          </div>
        )}

        {activeTab === 'facebook' && (
          <div
            role="tabpanel"
            id="panel-facebook"
            aria-labelledby="tab-facebook"
            className="tab-panel oauth-panel"
          >
            <p className="helper-note">
              Đăng nhập bằng tài khoản Facebook (yêu cầu đã cấu hình Facebook App ID &amp; App Secret trong
              Firebase Console).
            </p>
            <button
              type="button"
              className="oauth-btn"
              onClick={() => void runAuthAction(signInWithFacebook)}
              disabled={submitting || !isConfigured}
            >
              <FacebookIcon />
              <span>{submitting ? 'Đang kết nối Facebook...' : 'Đăng nhập bằng Facebook'}</span>
            </button>
          </div>
        )}

        <div id={RECAPTCHA_CONTAINER_ID} aria-hidden="true" />
      </section>
    </main>
  );
}
