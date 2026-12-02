import { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, Sparkles } from 'lucide-react';
import { APP_INFO, APP_TERMS_SECTIONS } from '../lib/appContent';
import { saveTermsConsent } from '../lib/termsConsent';

export interface WelcomeTermsModalProps {
  onAccepted: () => void;
}

export function WelcomeTermsModal({ onAccepted }: WelcomeTermsModalProps) {
  const [checked, setChecked] = useState(false);
  const [showFullTerms, setShowFullTerms] = useState(false);

  const handleConfirm = () => {
    if (!checked) return;
    saveTermsConsent();
    onAccepted();
  };

  return (
    <div
      className="modal-backdrop welcome-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-terms-title"
    >
      <div className="modal-card welcome-modal-card">
        <div className="welcome-modal-header">
          <div className="welcome-brand-line">
            <span className="welcome-logo" aria-hidden="true">
              🍜
            </span>
            <div>
              <h2 id="welcome-terms-title" className="welcome-title">
                {`Chào mừng đến với ${APP_INFO.name}`}
              </h2>
              <span className="status-badge status-eaten">{APP_INFO.pricingNote}</span>
            </div>
          </div>
          <p className="subtitle">{APP_INFO.tagline}</p>
        </div>

        <p className="welcome-description">{APP_INFO.description}</p>

        <div className="welcome-highlights">
          <div className="welcome-highlight-chip">
            <Sparkles size={14} aria-hidden="true" />
            <span>Nhập "cơm gà 30k" tự tính tiền &amp; calo</span>
          </div>
          <div className="welcome-highlight-chip">
            <span>📅</span>
            <span>Điểm danh chi tiêu 6 tháng kiểu GitHub</span>
          </div>
          <div className="welcome-highlight-chip">
            <span>🤖</span>
            <span>Trợ lý AI gợi ý món ăn &amp; hạn mức miễn phí</span>
          </div>
        </div>

        <div className="welcome-terms-box">
          <div className="welcome-terms-box-header">
            <span className="welcome-terms-box-title">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Điều khoản sử dụng &amp; Chính sách bảo mật</span>
            </span>
            <button
              type="button"
              className="ghost-btn compact"
              onClick={() => setShowFullTerms((prev) => !prev)}
            >
              <span>{showFullTerms ? 'Thu gọn' : 'Xem chi tiết'}</span>
              {showFullTerms ? (
                <ChevronUp size={14} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} aria-hidden="true" />
              )}
            </button>
          </div>

          <p className="summary-hint">
            Dữ liệu chi tiêu và hồ sơ sức khoẻ được lưu riêng trên tài khoản Firebase của bạn; app
            miễn phí hoàn toàn và không bán dữ liệu cá nhân. Các chỉ số BMI/TDEE/Calo &amp; gợi ý
            AI mang tính tham khảo.
          </p>

          {showFullTerms && (
            <div className="welcome-terms-details">
              {APP_TERMS_SECTIONS.map((sec) => (
                <div key={sec.title} className="welcome-terms-section">
                  <strong>{sec.title}</strong>
                  <ul>
                    {sec.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <label className="welcome-consent-checkbox">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          <span>
            Tôi đã đọc và đồng ý với{' '}
            <strong>Điều khoản sử dụng &amp; Chính sách quyền riêng tư</strong> của {APP_INFO.name}
          </span>
        </label>

        <div className="modal-actions welcome-modal-actions">
          <button
            type="button"
            className="primary-btn"
            disabled={!checked}
            onClick={handleConfirm}
          >
            Bắt đầu sử dụng miễn phí
          </button>
        </div>
      </div>
    </div>
  );
}
