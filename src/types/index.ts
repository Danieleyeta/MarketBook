// ============================================================
// MarketBook — Core Type Definitions
// ============================================================

/**
 * A single ledger entry representing a sale (credit) or purchase (debit).
 * Entries are append-only — corrections create reversing + correcting pairs.
 */
export interface LedgerEntry {
  id: string;
  merchant_id: string;
  type: 'credit' | 'debit';
  item: string;
  quantity: number;
  unit: string;
  amount_ngn: number;
  raw_text: string;
  confidence: number;
  status: 'pending' | 'confirmed' | 'corrected' | 'rejected';
  created_at: string;       // ISO 8601
  synced_at: string | null;
  audio_blob_key: string | null;
  correction_of: string | null;  // ID of original entry this corrects
  is_reversal: boolean;          // True if this is a reversing entry
}

/**
 * An audio recording queued for processing when connectivity resumes.
 */
export interface OfflineQueueItem {
  id: string;
  audio_blob: Blob;
  created_at: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  retry_count: number;
  max_retries: number;
  result_entry_id: string | null;
  error_message: string | null;
}

/**
 * A trader's profile.
 */
export interface Merchant {
  id: string;
  phone: string;
  display_name: string;
  market_name: string;
  created_at: string;
  last_active: string;
}

/**
 * The structured JSON output expected from the AI pipeline.
 * Matches the spec's mandatory schema.
 */
export interface AIExtractionResult {
  type: 'credit' | 'debit';
  item: string;
  quantity: number;
  unit: string;
  amount_ngn: number;
  raw_text: string;
  confidence: number;
}

/**
 * Summary statistics for the balance card.
 */
export interface BalanceSummary {
  total_balance: number;
  today_credits: number;
  today_debits: number;
  week_daily_totals: DailyTotal[];
}

export interface DailyTotal {
  date: string;
  credits: number;
  debits: number;
  net: number;
}

/**
 * Voice recorder states.
 */
export type RecordingState = 'idle' | 'requesting' | 'recording' | 'processing' | 'error';

/**
 * Connectivity state.
 */
export type ConnectionStatus = 'online' | 'offline';

/**
 * Navigation tab identifiers.
 */
export type TabId = 'ledger' | 'insights' | 'profile';
