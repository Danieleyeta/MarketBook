// ============================================================
// MarketBook — Confirmation Prompt (Bottom Sheet)
// ============================================================

import { useState } from 'react';
import { Check, Edit3, X } from 'lucide-react';
import { formatNaira } from '../../utils/format-currency';
import type { LedgerEntry } from '../../types';
import * as ledgerStore from '../../db/ledger-store';
import './ConfirmationPrompt.css';

interface ConfirmationPromptProps {
  entry: LedgerEntry;
  onDismiss: () => void;
  onUpdated: () => void;
}

export default function ConfirmationPrompt({ entry, onDismiss, onUpdated }: ConfirmationPromptProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editItem, setEditItem] = useState(entry.item);
  const [editQuantity, setEditQuantity] = useState(entry.quantity.toString());
  const [editUnit, setEditUnit] = useState(entry.unit);
  const [editAmount, setEditAmount] = useState(entry.amount_ngn.toString());
  const [editType, setEditType] = useState<'credit' | 'debit'>(entry.type);

  const handleConfirm = async () => {
    await ledgerStore.confirmEntry(entry.id);
    // Use Web Speech API for voice confirmation
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(
        `${entry.quantity} ${entry.unit} ${entry.item}, ${formatNaira(entry.amount_ngn)}, recorded as ${entry.type === 'credit' ? 'sale' : 'purchase'}`
      );
      utterance.rate = 0.9;
      utterance.pitch = 1;
      speechSynthesis.speak(utterance);
    }
    onUpdated();
    onDismiss();
  };

  const handleCorrection = async () => {
    await ledgerStore.addCorrection(entry.id, {
      item: editItem,
      quantity: parseInt(editQuantity) || entry.quantity,
      unit: editUnit,
      amount_ngn: parseInt(editAmount) || entry.amount_ngn,
      type: editType,
    });
    onUpdated();
    onDismiss();
  };

  return (
    <div className="confirmation-overlay animate-fade-in">
      <div className="confirmation-overlay__backdrop" onClick={onDismiss} />
      <div className="confirmation-sheet animate-slide-in-bottom">
        <div className="confirmation-sheet__handle" />

        {!isEditing ? (
          <>
            <h3 className="confirmation-sheet__title">Did you mean?</h3>
            <div className="confirmation-sheet__preview card">
              <div className="confirmation-sheet__preview-type">
                <span className={`confirmation-sheet__type-badge ${entry.type === 'credit' ? 'confirmation-sheet__type-badge--credit' : 'confirmation-sheet__type-badge--debit'}`}>
                  {entry.type === 'credit' ? '💰 Sale' : '🛒 Purchase'}
                </span>
              </div>
              <p className="confirmation-sheet__preview-item">
                {entry.quantity} {entry.unit} {entry.item}
              </p>
              <p className={`confirmation-sheet__preview-amount ${entry.type === 'credit' ? 'text-credit' : 'text-debit'}`}>
                {formatNaira(entry.amount_ngn)}
              </p>
            </div>

            <div className="confirmation-sheet__actions">
              <button
                className="btn btn-primary btn-lg"
                onClick={handleConfirm}
                id="confirm-entry-btn"
              >
                <Check size={22} />
                Yes, that's right
              </button>
              <button
                className="btn btn-accent btn-lg"
                onClick={() => setIsEditing(true)}
                id="correct-entry-btn"
              >
                <Edit3 size={22} />
                No, let me correct
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="confirmation-sheet__edit-header">
              <h3 className="confirmation-sheet__title">Correct Entry</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setIsEditing(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="confirmation-sheet__form">
              {/* Type toggle */}
              <div className="confirmation-sheet__toggle">
                <button
                  className={`confirmation-sheet__toggle-btn ${editType === 'credit' ? 'confirmation-sheet__toggle-btn--active-credit' : ''}`}
                  onClick={() => setEditType('credit')}
                >
                  💰 Sale
                </button>
                <button
                  className={`confirmation-sheet__toggle-btn ${editType === 'debit' ? 'confirmation-sheet__toggle-btn--active-debit' : ''}`}
                  onClick={() => setEditType('debit')}
                >
                  🛒 Purchase
                </button>
              </div>

              <label className="confirmation-sheet__field">
                <span>Item</span>
                <input
                  className="input"
                  value={editItem}
                  onChange={(e) => setEditItem(e.target.value)}
                  placeholder="e.g. Indomie Noodles"
                />
              </label>

              <div className="confirmation-sheet__row">
                <label className="confirmation-sheet__field">
                  <span>Quantity</span>
                  <input
                    className="input"
                    type="number"
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    min="1"
                  />
                </label>
                <label className="confirmation-sheet__field">
                  <span>Unit</span>
                  <input
                    className="input"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    placeholder="e.g. carton"
                  />
                </label>
              </div>

              <label className="confirmation-sheet__field">
                <span>Amount (₦)</span>
                <input
                  className="input"
                  type="number"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  min="0"
                />
              </label>

              <button
                className="btn btn-primary btn-lg"
                onClick={handleCorrection}
                style={{ width: '100%', marginTop: 'var(--space-2)' }}
              >
                <Check size={22} />
                Save Correction
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
