// ============================================================
// MarketBook — Date Formatting Utilities
// ============================================================

import { format, isToday, isYesterday, parseISO } from 'date-fns';

/**
 * Format a date for ledger group headers.
 * Returns "Today", "Yesterday", or "Mon 16 Jun" for older dates.
 */
export function formatDateGroup(isoDate: string): string {
  const date = parseISO(isoDate);

  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';

  return format(date, 'EEE d MMM');
}

/**
 * Format a date for individual entry timestamps.
 * Returns "2:45 PM"
 */
export function formatEntryTime(isoDate: string): string {
  return format(parseISO(isoDate), 'h:mm a');
}

/**
 * Get the date-only string (YYYY-MM-DD) from an ISO date.
 * Used for grouping entries by day.
 */
export function getDateKey(isoDate: string): string {
  return isoDate.substring(0, 10);
}

/**
 * Get today's date as ISO string start (midnight).
 */
export function getTodayStart(): string {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.toISOString();
}
