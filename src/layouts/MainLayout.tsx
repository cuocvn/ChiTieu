import { useState, type ComponentType } from 'react';
import {
  BarChart3,
  BookOpen,
  HeartPulse,
  HelpCircle,
  History,
  LogOut,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AiAssistantModal } from '../components/AiAssistantModal';
import { OfflineBanner } from '../components/OfflineBanner';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { AppDataProvider, useAppData } from '../contexts/AppDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface NavTabItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string; size?: number; 'aria-hidden'?: boolean }>;
  end?: boolean;
}

export const APP_TABS: ReadonlyArray<NavTabItem> = [
  { to: '/', label: 'Nhật ký', icon: BookOpen, end: true },
  { to: '/history', label: 'Lịch sử', icon: History },
  { to: '/stats', label: 'Thống kê', icon: BarChart3 },
  { to: '/health', label: 'Sức khoẻ', icon: HeartPulse },
  { to: '/profile', label: 'Cá nhân', icon: UserIcon },
];

function MainLayoutShell() {
  const { user, profileSyncWarning, signOut } = useAuth();
  const { isOnline, snapshotMeta, dataError, clearDataError, personalInfo } = useAppData();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const location = useLocation();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const displayLabel =
    personalInfo?.displayName || user?.displayName || user?.email || user?.phoneNumber || 'Người dùng';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span aria-hidden="true">🍜</span>
          <strong>ĂnGìChiTiêu</strong>
        </div>

        <div className="topbar-actions">
          {!isOnline && (
            <span className="network-pill offline" role="status">
              Offline
            </span>
          )}
          <span className="user-pill" title={user?.uid}>
            {displayLabel}
          </span>
          <NavLink
            to="/about"
            className="ghost-btn compact topbar-help-link"
            aria-label="Thông tin và hướng dẫn"
            title="Thông tin, hướng dẫn & điều khoản"
          >
            <HelpCircle size={17} aria-hidden />
          </NavLink>
          <ThemeSwitcher />
          <button
            type="button"
            className="secondary-btn compact topbar-logout-btn"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            <LogOut size={14} aria-hidden />
            <span>{signingOut ? 'Đang thoát...' : 'Đăng xuất'}</span>
          </button>
        </div>
      </header>

      <div className="layout-body">
        {isDesktop && (
          <aside className="desktop-sidebar" aria-label="Điều hướng chính">
            <nav className="sidebar-nav">
              {APP_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    end={tab.end}
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={19} aria-hidden />
                    <span>{tab.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        )}

        <main className={`layout-main ${isDesktop ? 'is-desktop' : 'is-mobile'}`}>
          {profileSyncWarning && (
            <div className="alert alert-warning" role="alert">
              {profileSyncWarning}
            </div>
          )}

          {dataError && (
            <div className="alert alert-error alert-dismissible" role="alert">
              <span>{dataError}</span>
              <button
                type="button"
                className="ghost-btn compact"
                onClick={clearDataError}
                aria-label="Đóng thông báo lỗi"
              >
                ×
              </button>
            </div>
          )}

          <div key={location.pathname} className="tab-page-transition">
            <Outlet />
          </div>
        </main>
      </div>

      <OfflineBanner snapshotMeta={snapshotMeta} />

      <button
        type="button"
        className={`ai-fab-btn ${isDesktop ? 'is-desktop' : 'is-mobile'}`}
        aria-label="Mở Trợ lý AI"
        onClick={() => setAiOpen(true)}
      >
        <Sparkles size={17} aria-hidden />
        <span>Hỏi AI</span>
      </button>

      {aiOpen && (
        <AiAssistantModal
          onClose={() => setAiOpen(false)}
          onNavigate={(to) => navigate(to)}
        />
      )}

      {!isDesktop && (
        <nav className="bottom-nav pb-safe" aria-label="Điều hướng dưới đáy">
          {APP_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) => `bottom-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={20} aria-hidden />
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export function MainLayout() {
  return (
    <AppDataProvider>
      <MainLayoutShell />
    </AppDataProvider>
  );
}
