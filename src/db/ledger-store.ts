// ============================================================
// MarketBook — Ledger Store (IndexedDB CRUD)
// ============================================================

import { getDB } from './database';
import type { LedgerEntry, BalanceSummary, DailyTotal } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { getDateKey, getTodayStart } from '../utils/date-helpers';

/**
 * Add a new ledger entry. Entries are append-only.
 */
export async function addEntry(
  entry: Omit<LedgerEntry, 'id' | 'created_at' | 'is_reversal'>
): Promise<LedgerEntry> {
  const db = await getDB();
  const fullEntry: LedgerEntry = {
    ...entry,
    id: uuidv4(),
    created_at: new Date().toISOString(),
    is_reversal: false,
  };
  await db.put('ledger', fullEntry);
  return fullEntry;
}

/**
 * Get all entries for a merchant, sorted newest-first.
 */
export async function getEntries(
  merchantId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<LedgerEntry[]> {
  const db = await getDB();
  const allEntries = await db.getAllFromIndex('ledger', 'by-merchant', merchantId);

  // Sort newest first
  allEntries.sort((a, b) => b.created_at.localeCompare(a.created_at));

  const start = options.offset ?? 0;
  const end = options.limit ? start + options.limit : undefined;
  return allEntries.slice(start, end);
}

/**
 * Get a single entry by ID.
 */
export async function getEntry(id: string): Promise<LedgerEntry | undefined> {
  const db = await getDB();
  return db.get('ledger', id);
}

/**
 * Create a correction pair: a reversing entry for the original + a new correcting entry.
 * This preserves the append-only immutability of the ledger.
 */
export async function addCorrection(
  originalId: string,
  correctedData: Partial<Pick<LedgerEntry, 'item' | 'quantity' | 'unit' | 'amount_ngn' | 'type'>>
): Promise<{ reversal: LedgerEntry; correction: LedgerEntry }> {
  const db = await getDB();
  const original = await db.get('ledger', originalId);

  if (!original) throw new Error(`Entry ${originalId} not found`);

  const now = new Date().toISOString();

  // 1. Mark original as corrected
  const updatedOriginal: LedgerEntry = { ...original, status: 'corrected' };
  await db.put('ledger', updatedOriginal);

  // 2. Create reversing entry (opposite type, same amount)
  const reversal: LedgerEntry = {
    id: uuidv4(),
    merchant_id: original.merchant_id,
    type: original.type === 'credit' ? 'debit' : 'credit',
    item: original.item,
    quantity: original.quantity,
    unit: original.unit,
    amount_ngn: original.amount_ngn,
    raw_text: `[Reversal of: ${original.raw_text}]`,
    confidence: 1.0,
    status: 'confirmed',
    created_at: now,
    synced_at: null,
    audio_blob_key: null,
    correction_of: originalId,
    is_reversal: true,
  };
  await db.put('ledger', reversal);

  // 3. Create correcting entry with updated data
  const correction: LedgerEntry = {
    id: uuidv4(),
    merchant_id: original.merchant_id,
    type: correctedData.type ?? original.type,
    item: correctedData.item ?? original.item,
    quantity: correctedData.quantity ?? original.quantity,
    unit: correctedData.unit ?? original.unit,
    amount_ngn: correctedData.amount_ngn ?? original.amount_ngn,
    raw_text: original.raw_text,
    confidence: 1.0,
    status: 'confirmed',
    created_at: now,
    synced_at: null,
    audio_blob_key: null,
    correction_of: originalId,
    is_reversal: false,
  };
  await db.put('ledger', correction);

  return { reversal, correction };
}

/**
 * Update entry status (e.g., pending → confirmed after sync).
 */
export async function updateEntryStatus(
  id: string,
  status: LedgerEntry['status'],
  syncedAt?: string
): Promise<void> {
  const db = await getDB();
  const entry = await db.get('ledger', id);
  if (!entry) return;

  entry.status = status;
  if (syncedAt) entry.synced_at = syncedAt;
  await db.put('ledger', entry);
}

/**
 * Calculate running balance and today's summary for a merchant.
 */
export async function getBalanceSummary(merchantId: string): Promise<BalanceSummary> {
  const db = await getDB();
  const entries = await db.getAllFromIndex('ledger', 'by-merchant', merchantId);

  // Filter out reversals and rejected entries from the balance calc
  const activeEntries = entries.filter(
    (e) => e.status !== 'rejected' && e.status !== 'corrected'
  );

  let totalBalance = 0;
  let todayCredits = 0;
  let todayDebits = 0;
  const todayKey = getDateKey(getTodayStart());

  // Daily totals for last 7 days
  const dailyMap = new Map<string, DailyTotal>();

  for (const entry of activeEntries) {
    const amount = entry.type === 'credit' ? entry.amount_ngn : -entry.amount_ngn;
    totalBalance += amount;

    const dateKey = getDateKey(entry.created_at);

    if (dateKey === todayKey) {
      if (entry.type === 'credit') todayCredits += entry.amount_ngn;
      else todayDebits += entry.amount_ngn;
    }

    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, { date: dateKey, credits: 0, debits: 0, net: 0 });
    }
    const daily = dailyMap.get(dateKey)!;
    if (entry.type === 'credit') daily.credits += entry.amount_ngn;
    else daily.debits += entry.amount_ngn;
    daily.net = daily.credits - daily.debits;
  }

  // Get last 7 days sorted
  const sortedDays = Array.from(dailyMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7)
    .reverse();

  return {
    total_balance: totalBalance,
    today_credits: todayCredits,
    today_debits: todayDebits,
    week_daily_totals: sortedDays,
  };
}

/**
 * Confirm a pending entry (user tapped "Yes" on confirmation prompt).
 */
export async function confirmEntry(id: string): Promise<void> {
  await updateEntryStatus(id, 'confirmed');
}

/**
 * Reject a pending entry.
 */
export async function rejectEntry(id: string): Promise<void> {
  await updateEntryStatus(id, 'rejected');
}
