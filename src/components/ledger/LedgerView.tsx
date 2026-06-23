// ============================================================
// MarketBook — Ledger View (Main Screen)
// ============================================================

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Mic } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { syncManager } from '../../services/sync-manager';
import * as ledgerStoreOps from '../../db/ledger-store';
import type { LedgerEntry as LedgerEntryType, BalanceSummary as BalanceSummaryType } from '../../types';
import { getDateKey, formatDateGroup } from '../../utils/date-helpers';
import BalanceSummary from './BalanceSummary';
import LedgerEntryComponent from './LedgerEntry';
import ConfirmationPrompt from './ConfirmationPrompt';
import VoiceFAB from '../voice/VoiceFAB';
import './LedgerView.css';

export default function LedgerView() {
  const { merchant } = useAuth();
  const [entries, setEntries] = useState<LedgerEntryType[]>([]);
  const [summary, setSummary] = useState<BalanceSummaryType>({
    total_balance: 0,
    today_credits: 0,
    today_debits: 0,
    week_daily_totals: [],
  });
  const [confirmEntry, setConfirmEntry] = useState<LedgerEntryType | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!merchant) return;
    try {
      const [entryList, balanceSummary] = await Promise.all([
        ledgerStoreOps.getEntries(merchant.id),
        ledgerStoreOps.getBalanceSummary(merchant.id),
      ]);
      setEntries(entryList);
      setSummary(balanceSummary);
    } catch (error) {
      console.error('[LedgerView] Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [merchant]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Subscribe to sync manager events for real-time updates
  useEffect(() => {
    const unsubscribe = syncManager.subscribe((event) => {
      if (event.type === 'entry-processed' || event.type === 'sync-complete') {
        loadData();
      }
    });
    return unsubscribe;
  }, [loadData]);

  // Group entries by date
  const groupedEntries = useMemo(() => {
    const groups = new Map<string, LedgerEntryType[]>();
    for (const entry of entries) {
      const key = getDateKey(entry.created_at);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(entry);
    }
    return Array.from(groups.entries());
  }, [entries]);

  const handleEntryCreated = useCallback(() => {
    // Reload data when a new entry is created
    loadData();
  }, [loadData]);

  const handleConfirm = useCallback(async (entry: LedgerEntryType) => {
    setConfirmEntry(entry);
  }, []);

  const handleCorrect = useCallback((entry: LedgerEntryType) => {
    setConfirmEntry(entry);
  }, []);

  // Check for entries needing confirmation
  useEffect(() => {
    const needsConfirm = entries.find(
      (e) => e.status === 'pending' && e.confidence > 0 && e.confidence < 0.75
    );
    if (needsConfirm && !confirmEntry) {
      setConfirmEntry(needsConfirm);
    }
  }, [entries, confirmEntry]);

  if (isLoading) {
    return (
      <div className="ledger-view">
        <div className="ledger-view__loading">
          <div className="skeleton shimmer" style={{ height: '180px', borderRadius: 'var(--radius-lg)', margin: 'var(--space-4)' }} />
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton shimmer" style={{ height: '72px', borderRadius: 'var(--radius-lg)', margin: '0 var(--space-4) var(--space-2)' }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="ledger-view">
      {/* Balance card */}
      <BalanceSummary summary={summary} />

      {/* Entry list */}
      <div className="ledger-view__entries">
        {groupedEntries.length === 0 ? (
          <div className="ledger-view__empty animate-fade-in-up">
            <div className="ledger-view__empty-icon">
              <Mic size={48} />
            </div>
            <h3>No entries yet</h3>
            <p>Tap and hold the microphone button to record your first sale or purchase</p>
          </div>
        ) : (
          <div className="stagger-children">
            {groupedEntries.map(([dateKey, dateEntries]) => (
              <div key={dateKey} className="ledger-view__group">
                <div className="ledger-view__date-header">
                  <span>{formatDateGroup(dateEntries[0].created_at)}</span>
                </div>
                {dateEntries.map((entry) => (
                  <LedgerEntryComponent
                    key={entry.id}
                    entry={entry}
                    onConfirm={handleConfirm}
                    onCorrect={handleCorrect}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Voice FAB */}
      <VoiceFAB onEntryCreated={handleEntryCreated} />

      {/* Confirmation prompt */}
      {confirmEntry && (
        <ConfirmationPrompt
          entry={confirmEntry}
          onDismiss={() => setConfirmEntry(null)}
          onUpdated={loadData}
        />
      )}
    </div>
  );
}
