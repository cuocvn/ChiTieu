import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { WelcomeTermsModal } from './components/WelcomeTermsModal';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { MainLayout } from './layouts/MainLayout';
import { hasAcceptedTerms } from './lib/termsConsent';
import { AboutPage } from './pages/AboutPage';
import { DiaryPage } from './pages/DiaryPage';
import { HealthPage } from './pages/HealthPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { StatsPage } from './pages/StatsPage';

const PUBLIC_INFO_PATHS = new Set(['/about', '/guide', '/terms', '/privacy']);

function AppRoutesWithConsent({
  termsAccepted,
  onAcceptTerms,
}: {
  termsAccepted: boolean;
  onAcceptTerms: () => void;
}) {
  const location = useLocation();
  const isPublicInfoPage = PUBLIC_INFO_PATHS.has(location.pathname);

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/about" element={<AboutPage initialTab="about" />} />
        <Route path="/guide" element={<AboutPage initialTab="guide" />} />
        <Route path="/terms" element={<AboutPage initialTab="terms" />} />
        <Route path="/privacy" element={<AboutPage initialTab="terms" />} />
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DiaryPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/health" element={<HealthPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!termsAccepted && !isPublicInfoPage && (
        <WelcomeTermsModal onAccepted={onAcceptTerms} />
      )}
    </>
  );
}

export function App() {
  const [termsAccepted, setTermsAccepted] = useState<boolean>(() => hasAcceptedTerms());

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutesWithConsent
                termsAccepted={termsAccepted}
                onAcceptTerms={() => setTermsAccepted(true)}
              />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
