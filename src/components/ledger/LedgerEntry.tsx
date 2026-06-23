// ============================================================
// MarketBook — Ledger Entry Card
// ============================================================

import { useState } from 'react';
import { ChevronDown, MessageSquare } from 'lucide-react';
import { formatNaira } from '../../utils/format-currency';
import { formatEntryTime } from '../../utils/date-helpers';
import StatusBadge from '../common/StatusBadge';
import type { LedgerEntry as LedgerEntryType } from '../../types';
import './LedgerEntry.css';

interface LedgerEntryProps {
  entry: LedgerEntryType;
  onCorrect?: (entry: LedgerEntryType) => void;
  onConfirm?: (entry: LedgerEntryType) => void;
}

export default function LedgerEntry({ entry, onCorrect, onConfirm }: LedgerEntryProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const isCredit = entry.type === 'credit';
  const needsConfirmation = entry.status === 'pending' && entry.confidence > 0 && entry.confidence < 0.75;
  const isPending = entry.status === 'pending' && entry.item === 'Processing...';

  if (isPending) {
    return (
      <div className="ledger-entry ledger-entry--pending-sync">
        <div className="ledger-entry__content">
          <div className="ledger-entry__header">
            <div className="ledger-entry__info">
              <div className="skeleton shimmer skeleton-line" style={{ width: '120px' }} />
              <div className="skeleton shimmer skeleton-line" style={{ width: '80px', marginTop: '4px' }} />
            </div>
          </div>
        </div>
        <StatusBadge status="pending" />
      </div>
    );
  }

  return (
    <div
      className={`ledger-entry ${isCredit ? 'ledger-entry--credit' : 'ledger-entry--debit'} ${
        isExpanded ? 'ledger-entry--expanded' : ''
      } ${entry.is_reversal ? 'ledger-entry--reversal' : ''}`}
      onClick={() => setIsExpanded(!isExpanded)}
      role="button"
      tabIndex={0}
      aria-expanded={isExpanded}
    >
      {/* Main content */}
      <div className="ledger-entry__content">
        <div className="ledger-entry__header">
          {/* Type indicator */}
          <div className={`ledger-entry__type-dot ${isCredit ? 'ledger-entry__type-dot--credit' : 'ledger-entry__type-dot--debit'}`} />

          <div className="ledger-entry__info">
            <div className="ledger-entry__title">
              <span className="ledger-entry__item">
                {entry.is_reversal ? '↩ ' : ''}
                {entry.quantity} {entry.unit} {entry.item}
              </span>
            </div>
            <span className="ledger-entry__time">
              {formatEntryTime(entry.created_at)}
            </span>
          </div>

          <div className="ledger-entry__amount-area">
            <span className={`ledger-entry__amount ${isCredit ? 'text-credit' : 'text-debit'}`}>
              {isCredit ? '+' : '-'}{formatNaira(entry.amount_ngn)}
            </span>
            <StatusBadge status={entry.status} size="sm" />
          </div>
        </div>

        {/* Expand indicator */}
        <div className={`ledger-entry__expand-icon ${isExpanded ? 'ledger-entry__expand-icon--open' : ''}`}>
          <ChevronDown size={16} />
        </div>
      </div>

      {/* Expanded details */}
      {isExpanded && (
        <div className="ledger-entry__details animate-fade-in-up">
          {/* Raw transcription */}
          {entry.raw_text && (
            <div className="ledger-entry__raw">
              <MessageSquare size={14} />
              <span>"{entry.raw_text}"</span>
            </div>
          )}

          {/* Confidence bar */}
          <div className="ledger-entry__confidence">
            <span className="ledger-entry__confidence-label">
              Confidence: {Math.round(entry.confidence * 100)}%
            </span>
            <div className="ledger-entry__confidence-bar">
              <div
                className="ledger-entry__confidence-fill animate-fill"
                style={{
                  width: `${entry.confidence * 100}%`,
                  background: entry.confidence >= 0.75
                    ? 'var(--color-credit)'
                    : entry.confidence >= 0.5
                      ? 'var(--color-warning)'
                      : 'var(--color-debit)',
                }}
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="ledger-entry__actions">
            {needsConfirmation && (
              <button
                className="btn btn-primary"
                onClick={(e) => { e.stopPropagation(); onConfirm?.(entry); }}
              >
                ✅ Confirm
              </button>
            )}
            <button
              className="btn btn-ghost"
              onClick={(e) => { e.stopPropagation(); onCorrect?.(entry); }}
            >
              ✏️ Correct
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
