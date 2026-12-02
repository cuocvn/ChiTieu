import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppInfoSections } from '../components/AppInfoSections';
import type { AppInfoSectionTab } from '../lib/appContent';

export interface AboutPageProps {
  initialTab?: AppInfoSectionTab;
}

export function AboutPage({ initialTab = 'about' }: AboutPageProps) {
  const navigate = useNavigate();

  return (
    <main className="about-page-shell">
      <div className="about-page-container">
        <div className="about-page-topbar">
          <button
            type="button"
            className="secondary-btn compact about-back-btn"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Quay lại</span>
          </button>
          <span className="summary-hint">Miễn phí 100% cho cộng đồng</span>
        </div>

        <section className="entry-group-card">
          <AppInfoSections initialTab={initialTab} />
        </section>
      </div>
    </main>
  );
}
