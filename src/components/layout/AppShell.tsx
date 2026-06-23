// ============================================================
// MarketBook — App Shell Layout
// ============================================================

import { BookOpen, BarChart3, User } from 'lucide-react';
import type { TabId } from '../../types';
import OfflineBanner from '../common/OfflineBanner';
import './AppShell.css';

interface AppShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  children: React.ReactNode;
}

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
  { id: 'ledger', label: 'Ledger', icon: BookOpen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <OfflineBanner />

      <main className="app-shell__content">
        {children}
      </main>

      <nav className="app-shell__nav glass" role="navigation" aria-label="Main navigation">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`nav-${tab.id}`}
              className={`app-shell__nav-item ripple-effect ${isActive ? 'app-shell__nav-item--active' : ''}`}
              onClick={() => onTabChange(tab.id)}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className={`app-shell__nav-icon ${isActive ? 'app-shell__nav-icon--active' : ''}`}>
                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span className="app-shell__nav-label">{tab.label}</span>
              {isActive && <div className="app-shell__nav-indicator" />}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
