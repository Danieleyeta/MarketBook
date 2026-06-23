// ============================================================
// MarketBook — Connectivity Context
// ============================================================

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { syncManager } from '../services/sync-manager';
import { getPendingCount } from '../db/queue-store';
import type { ConnectionStatus } from '../types';

interface ConnectivityContextValue {
  status: ConnectionStatus;
  pendingSyncCount: number;
  isSyncing: boolean;
}

const ConnectivityContext = createContext<ConnectivityContextValue>({
  status: navigator.onLine ? 'online' : 'offline',
  pendingSyncCount: 0,
  isSyncing: false,
});

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectionStatus>(
    navigator.onLine ? 'online' : 'offline'
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => setStatus('online');
    const handleOffline = () => setStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Subscribe to sync manager events
  useEffect(() => {
    const unsubscribe = syncManager.subscribe((event) => {
      switch (event.type) {
        case 'sync-start':
          setIsSyncing(true);
          break;
        case 'sync-complete':
        case 'sync-error':
          setIsSyncing(false);
          if (event.data?.pendingCount !== undefined) {
            setPendingSyncCount(event.data.pendingCount);
          }
          break;
        case 'queue-updated':
          if (event.data?.pendingCount !== undefined) {
            setPendingSyncCount(event.data.pendingCount);
          }
          break;
      }
    });

    // Get initial pending count
    getPendingCount().then(setPendingSyncCount);

    return unsubscribe;
  }, []);

  return (
    <ConnectivityContext.Provider value={{ status, pendingSyncCount, isSyncing }}>
      {children}
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity(): ConnectivityContextValue {
  return useContext(ConnectivityContext);
}
