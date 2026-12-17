import { useCallback, useEffect, useState } from 'react';
import { api, getSavedToken, setSavedToken } from './api/client';
import { ChatbotWidget } from './components/ChatbotWidget';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { DeveloperDashboard } from './pages/DeveloperDashboard';
import { LandingPage } from './pages/LandingPage';
import { RetailerDashboard } from './pages/RetailerDashboard';
import type { AuthResponse, AuthUser, MarketplaceSummary } from './types';

import { useI18n } from './i18n';

export function App() {
  const { t } = useI18n();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [summary, setSummary] = useState<MarketplaceSummary | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [cartRefreshToken, setCartRefreshToken] = useState(0);
  const [openCartSignal, setOpenCartSignal] = useState(0);
  const [initialInviteCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('invite') || params.get('ref') || '').trim().toUpperCase();
  });

  const loadSummary = useCallback(async () => {
    try {
      const s = await api.getSummary();
      setSummary(s);
    } catch {
      // backend might still be booting; ignored on initial load
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      await loadSummary();
      const token = getSavedToken();
      if (token) {
        try {
          const me = await api.getMe();
          if (active) setUser(me);
        } catch {
          setSavedToken(null);
        }
      }
      if (active) setInitializing(false);
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadSummary]);

  function handleAuthenticated(auth: AuthResponse) {
    setSavedToken(auth.accessToken);
    setUser(auth.user);
    void loadSummary();
  }

  function handleLogout() {
    setSavedToken(null);
    setUser(null);
    void loadSummary();
  }

  async function handleDemoReset() {
    await api.resetDemo();
    setSavedToken(null);
    setUser(null);
    await loadSummary();
  }

  if (initializing) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center text-sm font-medium text-on-surface-variant">
        {t.common.loadingApp}
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage
          summary={summary}
          initialInviteCode={initialInviteCode || undefined}
          onAuthenticated={handleAuthenticated}
          onDemoReset={handleDemoReset}
        />
        <ChatbotWidget user={null} />
      </>
    );
  }

  if (user.role === 'developer') {
    return (
      <>
        <DeveloperDashboard user={user} onLogout={handleLogout} />
        <ChatbotWidget user={user} />
      </>
    );
  }

  if (user.role === 'retailer') {
    return (
      <>
        <RetailerDashboard user={user} onLogout={handleLogout} />
        <ChatbotWidget user={user} />
      </>
    );
  }

  return (
    <>
      <CustomerDashboard
        user={user}
        summary={summary}
        onLogout={handleLogout}
        cartRefreshToken={cartRefreshToken}
        openCartSignal={openCartSignal}
      />
      <ChatbotWidget
        user={user}
        onCartUpdated={() => setCartRefreshToken((n) => n + 1)}
        onOpenCart={() => setOpenCartSignal((n) => n + 1)}
      />
    </>
  );
}

export default App;
