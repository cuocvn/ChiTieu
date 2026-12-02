import { useState } from 'react';
import { HealthProfileCard } from '../components/HealthProfileCard';
import { HealthProfileModal } from '../components/HealthProfileModal';
import { useAppData } from '../contexts/AppDataContext';

export function HealthPage() {
  const { healthProfile, personalInfo, todayCalories, loading, saveUserHealthProfile } =
    useAppData();
  const [modalOpen, setModalOpen] = useState(false);

  const syncedBirthYear = personalInfo?.birthDate
    ? Number(personalInfo.birthDate.slice(0, 4))
    : undefined;

  return (
    <div className="tab-page">
      <header className="tab-page-header">
        <h1 className="tab-page-title">Sức khoẻ &amp; Calo</h1>
        <p className="subtitle">Theo dõi chỉ số BMI, TDEE và lượng calo đã nạp hôm nay</p>
      </header>

      <HealthProfileCard
        profile={healthProfile}
        todayCalories={todayCalories}
        onOpenModal={() => setModalOpen(true)}
        loading={loading}
      />

      <section className="health-guide-card" aria-label="Tham khảo chỉ số BMI">
        <h2 className="health-card-title">Ngưỡng BMI tham khảo</h2>
        <div className="bmi-reference-grid">
          <div className="bmi-ref-item">
            <span className="bmi-ref-range">&lt; 18.5</span>
            <span>Gầy</span>
          </div>
          <div className="bmi-ref-item">
            <span className="bmi-ref-range">18.5 – 24.9</span>
            <span>Bình thường</span>
          </div>
          <div className="bmi-ref-item">
            <span className="bmi-ref-range">25.0 – 29.9</span>
            <span>Thừa cân</span>
          </div>
          <div className="bmi-ref-item">
            <span className="bmi-ref-range">&ge; 30.0</span>
            <span>Béo phì</span>
          </div>
        </div>
      </section>

      <HealthProfileModal
        open={modalOpen}
        initialProfile={healthProfile}
        defaultBirthYear={syncedBirthYear}
        onClose={() => setModalOpen(false)}
        onSave={saveUserHealthProfile}
      />
    </div>
  );
}
