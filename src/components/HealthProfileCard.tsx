import { computeHealthMetrics } from '../lib/health';
import type { HealthProfileRecord } from '../services/health';

export interface HealthProfileCardProps {
  profile: HealthProfileRecord | null;
  todayCalories?: number;
  loading?: boolean;
  onOpenModal: () => void;
  now?: Date;
}

export function HealthProfileCard({
  profile,
  todayCalories = 0,
  loading = false,
  onOpenModal,
  now,
}: HealthProfileCardProps) {
  if (loading) {
    return (
      <section className="health-card skeleton-card" aria-label="Hồ sơ sức khoẻ" aria-busy="true">
        <div className="skeleton-line short" />
        <div className="skeleton-line wide" />
      </section>
    );
  }

  if (!profile) {
    return (
      <section className="health-card health-card-empty" aria-label="Hồ sơ sức khoẻ">
        <div className="health-card-header">
          <div>
            <h2 className="health-card-title">🩺 Hồ sơ sức khoẻ</h2>
            <p className="summary-hint health-card-desc">
              Thiết lập chiều cao, cân nặng, mức vận động để tính BMI &amp; Calo khuyến nghị (TDEE).
            </p>
            {todayCalories > 0 && (
              <p className="summary-hint health-card-desc">
                {`Hôm nay đã nạp: ${todayCalories} kcal (cài hồ sơ để theo dõi tiến trình TDEE)`}
              </p>
            )}
          </div>
          <button type="button" className="primary-btn compact" onClick={onOpenModal}>
            Hồ sơ sức khoẻ
          </button>
        </div>
      </section>
    );
  }

  const metrics = computeHealthMetrics(profile, now);
  const roundedTodayCalories = Math.max(0, Math.round(todayCalories));
  const caloriePercent =
    metrics.tdee > 0 ? Math.round((roundedTodayCalories / metrics.tdee) * 100) : 0;
  const isOverTarget = roundedTodayCalories > metrics.tdee;
  const clampedCalorieWidth = Math.min(100, Math.max(0, caloriePercent));

  return (
    <section className="health-card" aria-label="Hồ sơ sức khoẻ">
      <div className="health-card-header">
        <div className="health-header-meta">
          <h2 className="health-card-title">🩺 Hồ sơ sức khoẻ</h2>
          <span className="summary-hint">
            {profile.gender === 'male' ? 'Nam' : 'Nữ'} · {profile.heightCm} cm · {profile.weightKg} kg
            {' · '}
            {metrics.age} tuổi
          </span>
        </div>

        <button type="button" className="secondary-btn compact" onClick={onOpenModal}>
          Cập nhật sức khoẻ
        </button>
      </div>

      <div className="health-metrics-grid">
        <div className={`health-metric-tile bmi-${metrics.bmiTone}`}>
          <strong className="health-metric-text">
            {`Chỉ số BMI: ${metrics.bmi} (${metrics.bmiCategory})`}
          </strong>
          <span className="summary-hint">Thang chuẩn BMI người trưởng thành</span>
        </div>

        <div className="health-metric-tile">
          <strong className="health-metric-text">
            {`Calo khuyến nghị: ${metrics.tdee} kcal/ngày`}
          </strong>
          <span className="summary-hint">
            BMR: {metrics.bmr} kcal/ngày · {metrics.activityLabel}
          </span>
        </div>
      </div>

      <div className="calorie-progress-section">
        <div className="budget-progress-meta">
          <strong className="calorie-intake-text">
            {`Đã nạp: ${roundedTodayCalories} / ${metrics.tdee} kcal`}
          </strong>
          <span className={`budget-percent-badge status-${isOverTarget ? 'danger' : 'ok'}`}>
            {caloriePercent}%
          </span>
        </div>

        <div
          className="budget-progress-track"
          role="progressbar"
          aria-valuenow={caloriePercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ calo hôm nay"
        >
          <div
            className={`calorie-progress-fill ${isOverTarget ? 'status-over' : 'status-ok'}`}
            style={{ width: `${clampedCalorieWidth}%` }}
          />
        </div>

        {isOverTarget ? (
          <p className="budget-alert-text danger">
            {`Đã vượt mục tiêu ${roundedTodayCalories - metrics.tdee} kcal hôm nay!`}
          </p>
        ) : (
          <p className="summary-hint calorie-remaining-hint">
            {`Còn lại khoảng ${metrics.tdee - roundedTodayCalories} kcal cho hôm nay (tính món Đã ăn)`}
          </p>
        )}
      </div>
    </section>
  );
}
