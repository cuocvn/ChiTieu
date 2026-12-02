import { useEffect, useState, type FormEvent } from 'react';
import {
  Bell,
  BookOpen,
  Cake,
  Edit3,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LogOut,
  Mail,
  Palette,
  Phone,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import { AppInfoSections } from '../components/AppInfoSections';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useAppData } from '../contexts/AppDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { APP_INFO, type AppInfoSectionTab } from '../lib/appContent';
import { mapFirebaseAuthError } from '../lib/authErrors';
import { readTermsConsent } from '../lib/termsConsent';
import {
  calculateAgeFromBirthDate,
  deriveBirthDateFromAge,
  formatBirthDateVi,
  isValidBirthDateString,
} from '../lib/userProfile';

function getTodayIsoDate(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function ProfilePage() {
  const { user, signOut, changePassword, linkPassword, resetPassword } = useAuth();
  const {
    preferences,
    soundEnabled,
    personalInfo,
    healthProfile,
    toggleReminder,
    toggleSound,
    saveUserPersonalInfo,
  } = useAppData();
  const { showToast } = useToast();

  const [signingOut, setSigningOut] = useState(false);
  const [infoModalTab, setInfoModalTab] = useState<AppInfoSectionTab | null>(null);
  const termsConsent = readTermsConsent();

  // Chỉnh sửa thông tin cá nhân (tên, ngày sinh, tuổi)
  const [editingInfo, setEditingInfo] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [birthDateInput, setBirthDateInput] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);

  // Đổi / tạo mật khẩu
  const [passwordFormOpen, setPasswordFormOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const effectiveDisplayName =
    personalInfo?.displayName || user?.displayName || 'Người dùng ĂnGìChiTiêu';
  const effectiveBirthDate = personalInfo?.birthDate ?? null;

  const exactAge = calculateAgeFromBirthDate(effectiveBirthDate);
  const currentAge =
    exactAge ??
    (healthProfile?.birthYear ? Math.max(1, new Date().getFullYear() - healthProfile.birthYear) : null);

  useEffect(() => {
    if (!editingInfo) return;
    setNameInput(personalInfo?.displayName || user?.displayName || '');
    const initialDate =
      effectiveBirthDate ??
      (healthProfile?.birthYear ? `${healthProfile.birthYear}-01-01` : '');
    setBirthDateInput(initialDate);
    const derivedAge = calculateAgeFromBirthDate(initialDate);
    setAgeInput(derivedAge !== null ? String(derivedAge) : '');
    setInfoError(null);
  }, [editingInfo, effectiveBirthDate, healthProfile?.birthYear, personalInfo?.displayName, user?.displayName]);

  const avatarFallback = (effectiveDisplayName || user?.email || user?.phoneNumber || 'A')
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleBirthDateChange = (nextDate: string) => {
    setBirthDateInput(nextDate);
    setInfoError(null);
    const nextAge = calculateAgeFromBirthDate(nextDate);
    setAgeInput(nextAge !== null ? String(nextAge) : '');
  };

  const handleAgeInputChange = (nextAgeStr: string) => {
    setAgeInput(nextAgeStr);
    setInfoError(null);
    if (!nextAgeStr.trim()) return;
    const numericAge = Number(nextAgeStr);
    if (Number.isFinite(numericAge) && numericAge >= 5 && numericAge <= 120) {
      setBirthDateInput(deriveBirthDateFromAge(numericAge, birthDateInput));
    }
  };

  const handleSavePersonalInfo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInfoError(null);

    let resolvedBirthDate: string | null = birthDateInput.trim() || null;
    if (ageInput.trim()) {
      const numericAge = Number(ageInput);
      if (!Number.isFinite(numericAge) || numericAge < 5 || numericAge > 120) {
        setInfoError('Số tuổi hợp lệ từ 5 đến 120.');
        return;
      }
      if (!resolvedBirthDate) {
        resolvedBirthDate = deriveBirthDateFromAge(numericAge);
      }
    }

    if (resolvedBirthDate !== null && !isValidBirthDateString(resolvedBirthDate)) {
      setInfoError('Ngày sinh không hợp lệ.');
      return;
    }

    if (resolvedBirthDate && resolvedBirthDate > getTodayIsoDate()) {
      setInfoError('Ngày sinh không thể ở tương lai.');
      return;
    }

    setSavingInfo(true);
    try {
      await saveUserPersonalInfo({
        displayName: nameInput.trim(),
        birthDate: resolvedBirthDate,
      });
      setEditingInfo(false);
    } catch (err) {
      setInfoError(err instanceof Error ? err.message : 'Không thể cập nhật thông tin.');
    } finally {
      setSavingInfo(false);
    }
  };

  const hasPasswordProvider =
    user?.providerData?.some((provider) => provider.providerId === 'password') ?? false;
  const hasEmail = Boolean(user?.email);

  const handleSubmitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);

    if (hasPasswordProvider && !currentPassword) {
      setPasswordError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới cần có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Xác nhận mật khẩu mới chưa khớp.');
      return;
    }
    if (hasPasswordProvider && currentPassword === newPassword) {
      setPasswordError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    setSavingPassword(true);
    try {
      if (hasPasswordProvider) {
        if (!changePassword) {
          throw new Error('Chức năng đổi mật khẩu chưa sẵn sàng.');
        }
        await changePassword(currentPassword, newPassword);
        showToast({ type: 'success', message: 'Đã đổi mật khẩu thành công!' });
      } else {
        if (!linkPassword) {
          throw new Error('Chức năng tạo mật khẩu chưa sẵn sàng.');
        }
        await linkPassword(newPassword);
        showToast({ type: 'success', message: 'Đã tạo mật khẩu đăng nhập cho Email thành công!' });
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFormOpen(false);
    } catch (err) {
      setPasswordError(mapFirebaseAuthError(err).message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email) return;
    setPasswordError(null);
    try {
      await resetPassword(user.email);
      showToast({
        type: 'info',
        message: `Đã gửi email đặt lại mật khẩu tới ${user.email}.`,
      });
    } catch (err) {
      setPasswordError(mapFirebaseAuthError(err).message);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="tab-page">
      <header className="tab-page-header">
        <h1 className="tab-page-title">Cá nhân</h1>
        <p className="subtitle">Thông tin tài khoản, ngày sinh, bảo mật mật khẩu và tuỳ chọn</p>
      </header>

      <section className="profile-user-section" aria-label="Thông tin người dùng">
        <div className="profile-user-header-row">
          <div className="profile-user-main">
            <div className="profile-avatar-wrap">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={`Ảnh đại diện của ${effectiveDisplayName}`}
                  className="profile-avatar-img"
                />
              ) : (
                <div className="profile-avatar-fallback" aria-hidden="true">
                  {avatarFallback}
                </div>
              )}
            </div>

            <div className="profile-user-details">
              <h2 className="profile-user-name">{effectiveDisplayName}</h2>

              <p className="profile-age-line">
                <Cake size={15} aria-hidden />
                {currentAge !== null ? (
                  <span>
                    <strong>{`${currentAge} tuổi`}</strong>
                    {effectiveBirthDate
                      ? ` · Sinh ngày ${formatBirthDateVi(effectiveBirthDate)}`
                      : healthProfile?.birthYear
                        ? ` · Sinh năm ${healthProfile.birthYear}`
                        : ''}
                  </span>
                ) : (
                  <span className="summary-hint">Chưa cập nhật ngày sinh &amp; tuổi</span>
                )}
              </p>

              {user?.email && (
                <p className="profile-contact-line">
                  <Mail size={15} aria-hidden />
                  <span>{user.email}</span>
                </p>
              )}
              {user?.phoneNumber && (
                <p className="profile-contact-line">
                  <Phone size={15} aria-hidden />
                  <span>{user.phoneNumber}</span>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            className="secondary-btn compact profile-edit-toggle-btn"
            onClick={() => setEditingInfo((prev) => !prev)}
          >
            <Edit3 size={14} aria-hidden />
            <span>{editingInfo ? 'Đóng' : 'Chỉnh sửa thông tin'}</span>
          </button>
        </div>

        {editingInfo && (
          <form
            onSubmit={(e) => void handleSavePersonalInfo(e)}
            className="profile-edit-form"
            aria-label="Form chỉnh sửa thông tin cá nhân"
            noValidate
          >
            {infoError && (
              <div className="alert alert-error" role="alert">
                {infoError}
              </div>
            )}

            <label className="field">
              <span>Họ và tên</span>
              <input
                type="text"
                aria-label="Họ và tên"
                placeholder="VD: Minh Anh"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                disabled={savingInfo}
              />
            </label>

            <div className="profile-birth-grid">
              <label className="field">
                <span>Ngày sinh</span>
                <input
                  type="date"
                  aria-label="Ngày sinh"
                  min="1920-01-01"
                  max={getTodayIsoDate()}
                  value={birthDateInput}
                  onChange={(e) => handleBirthDateChange(e.target.value)}
                  disabled={savingInfo}
                />
              </label>

              <label className="field">
                <span>Tuổi hiện tại</span>
                <input
                  type="number"
                  aria-label="Tuổi hiện tại"
                  min={5}
                  max={120}
                  placeholder="VD: 25"
                  value={ageInput}
                  onChange={(e) => handleAgeInputChange(e.target.value)}
                  disabled={savingInfo}
                />
              </label>
            </div>

            <div className="profile-form-actions">
              <button
                type="button"
                className="secondary-btn compact"
                onClick={() => setEditingInfo(false)}
                disabled={savingInfo}
              >
                Huỷ
              </button>
              <button type="submit" className="primary-btn compact" disabled={savingInfo}>
                {savingInfo ? 'Đang lưu...' : 'Lưu thông tin'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="profile-settings-card" aria-label="Bảo mật và mật khẩu">
        <div className="profile-security-header">
          <div className="profile-setting-info">
            <h2 className="profile-section-heading">
              <KeyRound size={16} aria-hidden /> Bảo mật &amp; Mật khẩu
            </h2>
            <span className="summary-hint">
              {hasPasswordProvider
                ? 'Đổi mật khẩu đăng nhập hoặc gửi email đặt lại mật khẩu'
                : hasEmail
                  ? `Đang dùng tài khoản Google (${user?.email}). Có thể đặt thêm mật khẩu cho email này.`
                  : 'Đang đăng nhập bằng Số điện thoại (OTP SMS).'}
            </span>
          </div>

          {hasEmail && (
            <button
              type="button"
              className="secondary-btn compact"
              onClick={() => {
                setPasswordFormOpen((prev) => !prev);
                setPasswordError(null);
              }}
            >
              {passwordFormOpen
                ? 'Đóng'
                : hasPasswordProvider
                  ? 'Đổi mật khẩu'
                  : 'Tạo mật khẩu'}
            </button>
          )}
        </div>

        {passwordFormOpen && hasEmail && (
          <form
            onSubmit={(e) => void handleSubmitPassword(e)}
            className="profile-password-form"
            aria-label="Form đổi mật khẩu"
            noValidate
          >
            {passwordError && (
              <div className="alert alert-error" role="alert">
                {passwordError}
              </div>
            )}

            {hasPasswordProvider && (
              <label className="field">
                <span>Mật khẩu hiện tại</span>
                <div className="password-input-wrap">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    aria-label="Mật khẩu hiện tại"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={savingPassword}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-eye-btn"
                    aria-label={showCurrentPw ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                    onClick={() => setShowCurrentPw((prev) => !prev)}
                  >
                    {showCurrentPw ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  </button>
                </div>
              </label>
            )}

            <label className="field">
              <span>Mật khẩu mới (tối thiểu 6 ký tự)</span>
              <div className="password-input-wrap">
                <input
                  type={showNewPw ? 'text' : 'password'}
                  aria-label="Mật khẩu mới"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={savingPassword}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="password-eye-btn"
                  aria-label={showNewPw ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                  onClick={() => setShowNewPw((prev) => !prev)}
                >
                  {showNewPw ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                </button>
              </div>
            </label>

            <label className="field">
              <span>Xác nhận mật khẩu mới</span>
              <input
                type={showNewPw ? 'text' : 'password'}
                aria-label="Xác nhận mật khẩu mới"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                disabled={savingPassword}
                autoComplete="new-password"
              />
            </label>

            <div className="profile-form-actions">
              {hasPasswordProvider && (
                <button
                  type="button"
                  className="ghost-btn compact"
                  onClick={() => void handleSendResetEmail()}
                  disabled={savingPassword}
                >
                  Quên mật khẩu? Gửi email
                </button>
              )}
              <button type="submit" className="primary-btn compact" disabled={savingPassword}>
                {savingPassword
                  ? 'Đang cập nhật...'
                  : hasPasswordProvider
                    ? 'Cập nhật mật khẩu'
                    : 'Lưu mật khẩu mới'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="profile-settings-card" aria-label="Cài đặt cá nhân">
        <h2 className="profile-section-heading">Cài đặt &amp; Nhắc nhở</h2>

        <div className="profile-setting-row">
          <div className="profile-setting-info">
            <span className="profile-setting-title">
              <Bell size={16} aria-hidden /> Nhắc nhở 21:00 tối
            </span>
            <span className="summary-hint">
              Nhắc ghi món nếu đến 21h hôm nay bạn chưa thêm chi tiêu nào
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.reminderEnabled}
            aria-label="Bật tắt nhắc nhở 21:00"
            className={`pill-toggle ${preferences.reminderEnabled ? 'active' : ''}`}
            onClick={() => void toggleReminder(!preferences.reminderEnabled)}
          >
            {preferences.reminderEnabled ? 'Đang bật' : 'Đang tắt'}
          </button>
        </div>

        <div className="profile-setting-row">
          <div className="profile-setting-info">
            <span className="profile-setting-title">
              <Volume2 size={16} aria-hidden /> Âm thanh &amp; rung khi lưu
            </span>
            <span className="summary-hint">Phát tiếng ting nhẹ và rung khi ghi nhận món mới</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            aria-label="Bật tắt âm thanh khi lưu"
            className={`pill-toggle ${soundEnabled ? 'active' : ''}`}
            onClick={() => toggleSound(!soundEnabled)}
          >
            {soundEnabled ? 'Đang bật' : 'Đang tắt'}
          </button>
        </div>

        <div className="profile-setting-row">
          <div className="profile-setting-info">
            <span className="profile-setting-title">
              <Palette size={16} aria-hidden /> Giao diện màu
            </span>
            <span className="summary-hint">Chọn 1 trong 4 tông màu (Tối, Sáng, Matcha, Biển Đêm)</span>
          </div>
          <ThemeSwitcher />
        </div>
      </section>

      <section className="profile-settings-card" aria-label="Thông tin ứng dụng và hướng dẫn">
        <div className="profile-security-header">
          <div>
            <h2 className="profile-section-heading">Thông tin, Hướng dẫn &amp; Điều khoản</h2>
            <span className="summary-hint">
              {`${APP_INFO.name} v${APP_INFO.version} · Miễn phí 100%`}
              {termsConsent
                ? ` · Đã đồng ý điều khoản (${new Date(termsConsent.acceptedAt).toLocaleDateString('vi-VN')})`
                : ''}
            </span>
          </div>
        </div>

        <div className="profile-info-actions">
          <button
            type="button"
            className="secondary-btn compact profile-info-btn"
            onClick={() => setInfoModalTab('about')}
          >
            <Info size={15} aria-hidden />
            <span>Thông tin &amp; Mô tả app</span>
          </button>
          <button
            type="button"
            className="secondary-btn compact profile-info-btn"
            onClick={() => setInfoModalTab('guide')}
          >
            <BookOpen size={15} aria-hidden />
            <span>Hướng dẫn sử dụng</span>
          </button>
          <button
            type="button"
            className="secondary-btn compact profile-info-btn"
            onClick={() => setInfoModalTab('terms')}
          >
            <ShieldCheck size={15} aria-hidden />
            <span>Điều khoản &amp; Bảo mật</span>
          </button>
        </div>
      </section>

      <section className="profile-logout-section">
        <button
          type="button"
          className="danger-outline-btn profile-logout-btn"
          onClick={() => void handleSignOut()}
          disabled={signingOut}
        >
          <LogOut size={16} aria-hidden />
          <span>{signingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
        </button>
      </section>

      {infoModalTab && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết thông tin và hướng dẫn ứng dụng"
          onClick={() => setInfoModalTab(null)}
        >
          <div className="modal-card app-info-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{APP_INFO.name}</h2>
              <button
                type="button"
                className="ghost-btn compact"
                aria-label="Đóng thông tin ứng dụng"
                onClick={() => setInfoModalTab(null)}
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <AppInfoSections key={infoModalTab} initialTab={infoModalTab} />
          </div>
        </div>
      )}
    </div>
  );
}
