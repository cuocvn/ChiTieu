import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ACTIVITY_OPTIONS,
  ACTIVITY_OPTION_MAP,
  BIRTH_YEARS_DESC,
  BIRTH_YEAR_MAX,
  BIRTH_YEAR_MIN,
  DEFAULT_HEALTH_INPUT,
  HEIGHT_MAX_CM,
  HEIGHT_MIN_CM,
  WEIGHT_MAX_KG,
  WEIGHT_MIN_KG,
  computeHealthMetrics,
  type ActivityLevel,
  type HealthProfileInput,
} from '../lib/health';
import type { HealthProfileRecord } from '../services/health';

export interface HealthProfileModalProps {
  open: boolean;
  initialProfile: HealthProfileRecord | null;
  defaultBirthYear?: number;
  onClose: () => void;
  onSave: (input: HealthProfileInput) => Promise<void>;
  now?: Date;
}

export function HealthProfileModal({
  open,
  initialProfile,
  defaultBirthYear,
  onClose,
  onSave,
  now,
}: HealthProfileModalProps) {
  const [formState, setFormState] = useState<HealthProfileInput>(DEFAULT_HEALTH_INPUT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialProfile) {
      setFormState({
        gender: initialProfile.gender,
        heightCm: initialProfile.heightCm,
        weightKg: initialProfile.weightKg,
        birthYear: initialProfile.birthYear,
        activityLevel: initialProfile.activityLevel,
      });
    } else {
      const clampedDefaultYear =
        typeof defaultBirthYear === 'number' &&
        defaultBirthYear >= BIRTH_YEAR_MIN &&
        defaultBirthYear <= BIRTH_YEAR_MAX
          ? defaultBirthYear
          : DEFAULT_HEALTH_INPUT.birthYear;
      setFormState({ ...DEFAULT_HEALTH_INPUT, birthYear: clampedDefaultYear });
    }
    setError(null);
  }, [defaultBirthYear, initialProfile, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, open, saving]);

  const preview = useMemo(() => computeHealthMetrics(formState, now), [formState, now]);

  if (!open) {
    return null;
  }

  const selectedActivity = ACTIVITY_OPTION_MAP[formState.activityLevel];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(formState);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu hồ sơ sức khoẻ.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        className="modal-card health-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="health-modal-title"
      >
        <header className="modal-header">
          <h2 id="health-modal-title">🩺 Hồ sơ sức khoẻ</h2>
          <button
            type="button"
            className="ghost-btn modal-close-btn"
            aria-label="Đóng hộp thoại sức khoẻ"
            onClick={onClose}
            disabled={saving}
          >
            ×
          </button>
        </header>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="health-form">
          <div className="field">
            <span>Giới tính</span>
            <div className="gender-toggle-group" role="radiogroup" aria-label="Giới tính">
              <button
                type="button"
                role="radio"
                aria-checked={formState.gender === 'male'}
                className={`gender-toggle-btn ${formState.gender === 'male' ? 'active' : ''}`}
                onClick={() => setFormState((prev) => ({ ...prev, gender: 'male' }))}
                disabled={saving}
              >
                👨 Nam
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={formState.gender === 'female'}
                className={`gender-toggle-btn ${formState.gender === 'female' ? 'active' : ''}`}
                onClick={() => setFormState((prev) => ({ ...prev, gender: 'female' }))}
                disabled={saving}
              >
                👩 Nữ
              </button>
            </div>
          </div>

          <label className="field health-slider-field">
            <div className="slider-header-row">
              <span>Chiều cao</span>
              <strong className="slider-value-pill">{formState.heightCm} cm</strong>
            </div>
            <input
              type="range"
              aria-label="Chiều cao (cm)"
              min={HEIGHT_MIN_CM}
              max={HEIGHT_MAX_CM}
              step={1}
              value={formState.heightCm}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, heightCm: Number(e.target.value) }))
              }
              disabled={saving}
              className="health-range-input"
            />
            <div className="slider-scale-labels" aria-hidden="true">
              <span>{HEIGHT_MIN_CM} cm</span>
              <span>{HEIGHT_MAX_CM} cm</span>
            </div>
          </label>

          <label className="field health-slider-field">
            <div className="slider-header-row">
              <span>Cân nặng</span>
              <strong className="slider-value-pill">{formState.weightKg} kg</strong>
            </div>
            <input
              type="range"
              aria-label="Cân nặng (kg)"
              min={WEIGHT_MIN_KG}
              max={WEIGHT_MAX_KG}
              step={1}
              value={formState.weightKg}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, weightKg: Number(e.target.value) }))
              }
              disabled={saving}
              className="health-range-input"
            />
            <div className="slider-scale-labels" aria-hidden="true">
              <span>{WEIGHT_MIN_KG} kg</span>
              <span>{WEIGHT_MAX_KG} kg</span>
            </div>
          </label>

          <div className="health-select-grid">
            <label className="field">
              <div className="slider-header-row">
                <span>Năm sinh</span>
                <span className="summary-hint">{preview.age} tuổi</span>
              </div>
              <select
                aria-label="Năm sinh"
                value={formState.birthYear}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, birthYear: Number(e.target.value) }))
                }
                disabled={saving}
              >
                {BIRTH_YEARS_DESC.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Mức độ vận động</span>
              <select
                aria-label="Mức độ vận động"
                value={formState.activityLevel}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    activityLevel: e.target.value as ActivityLevel,
                  }))
                }
                disabled={saving}
              >
                {ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="field-hint">
            Hệ số {selectedActivity.multiplier} · {selectedActivity.description}
          </p>

          <div className={`health-preview-box bmi-${preview.bmiTone}`} aria-live="polite">
            <div className="health-preview-row">
              <span>Chỉ số BMI: {preview.bmi} ({preview.bmiCategory})</span>
            </div>
            <div className="health-preview-row">
              <strong>Calo khuyến nghị: {preview.tdee} kcal/ngày</strong>
            </div>
            <div className="summary-hint">
              BMR cơ bản: {preview.bmr} kcal/ngày
            </div>
          </div>

          <div className="modal-footer confirm-dialog-footer">
            <button
              type="button"
              className="secondary-btn"
              onClick={onClose}
              disabled={saving}
            >
              Huỷ
            </button>
            <button type="submit" className="primary-btn" disabled={saving}>
              {saving
                ? 'Đang lưu...'
                : initialProfile
                  ? 'Cập nhật sức khoẻ'
                  : 'Lưu hồ sơ sức khoẻ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
