import { useState } from 'react';
import { BookOpen, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import {
  APP_GUIDE_ITEMS,
  APP_INFO,
  APP_TERMS_SECTIONS,
  type AppInfoSectionTab,
} from '../lib/appContent';

export interface AppInfoSectionsProps {
  initialTab?: AppInfoSectionTab;
}

export function AppInfoSections({ initialTab = 'about' }: AppInfoSectionsProps) {
  const [activeTab, setActiveTab] = useState<AppInfoSectionTab>(initialTab);

  return (
    <div className="app-info-shell">
      <div className="auth-tabs" role="tablist" aria-label="Thông tin ứng dụng và điều khoản">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'about'}
          className={`auth-tab ${activeTab === 'about' ? 'active' : ''}`}
          onClick={() => setActiveTab('about')}
        >
          <Info size={14} aria-hidden="true" />
          <span>Giới thiệu</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'guide'}
          className={`auth-tab ${activeTab === 'guide' ? 'active' : ''}`}
          onClick={() => setActiveTab('guide')}
        >
          <BookOpen size={14} aria-hidden="true" />
          <span>Hướng dẫn</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'terms'}
          className={`auth-tab ${activeTab === 'terms' ? 'active' : ''}`}
          onClick={() => setActiveTab('terms')}
        >
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Điều khoản</span>
        </button>
      </div>

      {activeTab === 'about' && (
        <div className="app-info-panel" role="tabpanel">
          <div className="app-info-hero">
            <div>
              <h3 className="app-info-name">{`${APP_INFO.name} v${APP_INFO.version}`}</h3>
              <p className="summary-hint">{APP_INFO.tagline}</p>
            </div>
            <span className="status-badge status-eaten">{APP_INFO.pricingNote}</span>
          </div>

          <p className="app-info-desc">{APP_INFO.description}</p>

          <h4 className="app-info-subheading">Tính năng nổi bật</h4>
          <ul className="app-info-bullets">
            {APP_INFO.highlights.map((item) => (
              <li key={item}>
                <CheckCircle2 size={15} className="app-info-bullet-icon" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTab === 'guide' && (
        <div className="app-info-panel" role="tabpanel">
          {APP_GUIDE_ITEMS.map((guide) => (
            <article key={guide.title} className="app-guide-item">
              <h4>{guide.title}</h4>
              <p>{guide.description}</p>
              {guide.examples && (
                <ul className="app-guide-examples">
                  {guide.examples.map((ex) => (
                    <li key={ex}>{ex}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}

      {activeTab === 'terms' && (
        <div className="app-info-panel" role="tabpanel">
          {APP_TERMS_SECTIONS.map((sec) => (
            <article key={sec.title} className="app-guide-item">
              <h4>{sec.title}</h4>
              <ul className="app-guide-examples">
                {sec.items.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
