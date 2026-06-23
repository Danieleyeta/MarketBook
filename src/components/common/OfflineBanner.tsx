// ============================================================
// MarketBook — Offline Banner Component
// ============================================================

import { WifiOff, RefreshCw } from 'lucide-react';
import { useConnectivity } from '../../contexts/ConnectivityContext';
import './OfflineBanner.css';

export default function OfflineBanner() {
  const { status, pendingSyncCount, isSyncing } = useConnectivity();

  if (status === 'online' && pendingSyncCount === 0) return null;

  return (
    <div
      className={`offline-banner ${status === 'offline' ? 'offline-banner--offline' : 'offline-banner--syncing'} animate-banner-show`}
      role="status"
      aria-live="polite"
    >
      <div className="offline-banner__content">
        {status === 'offline' ? (
          <>
            <WifiOff size={16} />
            <span>You're offline — entries will sync when connected</span>
          </>
        ) : isSyncing ? (
          <>
            <RefreshCw size={16} className="animate-spin" />
            <span>Syncing entries...</span>
          </>
        ) : (
          <>
            <RefreshCw size={16} />
            <span>{pendingSyncCount} entries pending sync</span>
          </>
        )}
        {pendingSyncCount > 0 && (
          <span className="offline-banner__count">{pendingSyncCount}</span>
        )}
      </div>
    </div>
  );
}
