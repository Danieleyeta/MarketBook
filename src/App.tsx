// ============================================================
// MarketBook — Root Application Component
// ============================================================

import { useState } from 'react';
import './App.css';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ConnectivityProvider } from './contexts/ConnectivityContext';
import AppShell from './components/layout/AppShell';
import LedgerView from './components/ledger/LedgerView';
import ProfileView from './components/profile/ProfileView';
import OnboardingFlow from './components/onboarding/OnboardingFlow';
import type { TabId } from './types';

function AppContent() {
  const { merchant, isLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('ledger');

  // Loading state
  if (isLoading) {
    return (
      <div className="app-loading">
        <div className="app-loading__spinner">
          <div className="app-loading__logo">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <rect width="48" height="48" rx="12" fill="url(#logo-gradient)" />
              <path d="M14 34V14h6l4 12 4-12h6v20h-5V21l-4 13h-2l-4-13v13h-5z" fill="white" />
              <defs>
                <linearGradient id="logo-gradient" x1="0" y1="0" x2="48" y2="48">
                  <stop stopColor="#0A6847" />
                  <stop offset="1" stopColor="#064530" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>
      </div>
    );
  }

  // No merchant — show onboarding
  if (!merchant) {
    return <OnboardingFlow />;
  }

  // Main app
  const renderTab = () => {
    switch (activeTab) {
      case 'ledger':
        return <LedgerView />;
      case 'insights':
        return (
          <div className="placeholder-tab">
            <div className="placeholder-tab__icon">📊</div>
            <h3>Insights</h3>
            <p>Market analytics and trends coming soon</p>
          </div>
        );
      case 'profile':
        return <ProfileView />;
      default:
        return <LedgerView />;
    }
  };

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {renderTab()}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ConnectivityProvider>
        <AppContent />
      </ConnectivityProvider>
    </AuthProvider>
  );
}
