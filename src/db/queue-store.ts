// ============================================================
// MarketBook — Offline Queue Store (IndexedDB)
// ============================================================

import { getDB } from './database';
import type { OfflineQueueItem } from '../types';
import { v4 as uuidv4 } from 'uuid';

const MAX_RETRIES = 3;

/**
 * Add an audio recording to the offline processing queue.
 */
export async function enqueue(audioBlob: Blob): Promise<OfflineQueueItem> {
  const db = await getDB();
  const item: OfflineQueueItem = {
    id: uuidv4(),
    audio_blob: audioBlob,
    created_at: new Date().toISOString(),
    status: 'queued',
    retry_count: 0,
    max_retries: MAX_RETRIES,
    result_entry_id: null,
    error_message: null,
  };
  await db.put('offline_queue', item);
  return item;
}

/**
 * Get the next queued item for processing (FIFO).
 */
export async function dequeue(): Promise<OfflineQueueItem | undefined> {
  const db = await getDB();
  const queued = await db.getAllFromIndex('offline_queue', 'by-status', 'queued');

  if (queued.length === 0) return undefined;

  // Sort by created_at ascending (oldest first)
  queued.sort((a, b) => a.created_at.localeCompare(b.created_at));

  const item = queued[0];
  item.status = 'processing';
  await db.put('offline_queue', item);

  return item;
}

/**
 * Mark a queue item as successfully completed.
 */
export async function markCompleted(
  id: string,
  resultEntryId: string
): Promise<void> {
  const db = await getDB();
  const item = await db.get('offline_queue', id);
  if (!item) return;

  item.status = 'completed';
  item.result_entry_id = resultEntryId;
  await db.put('offline_queue', item);
}

/**
 * Mark a queue item as failed. Retries up to MAX_RETRIES.
 * Returns true if the item should be retried.
 */
export async function markFailed(
  id: string,
  errorMessage: string
): Promise<boolean> {
  const db = await getDB();
  const item = await db.get('offline_queue', id);
  if (!item) return false;

  item.retry_count += 1;
  item.error_message = errorMessage;

  if (item.retry_count >= item.max_retries) {
    item.status = 'failed';
    await db.put('offline_queue', item);
    return false;
  }

  // Reset to queued for retry
  item.status = 'queued';
  await db.put('offline_queue', item);
  return true;
}

/**
 * Get the count of pending items (queued + processing).
 */
export async function getPendingCount(): Promise<number> {
  const db = await getDB();
  const queued = await db.countFromIndex('offline_queue', 'by-status', 'queued');
  const processing = await db.countFromIndex('offline_queue', 'by-status', 'processing');
  return queued + processing;
}

/**
 * Get all items in the queue, sorted newest first.
 */
export async function getAllQueueItems(): Promise<OfflineQueueItem[]> {
  const db = await getDB();
  const items = await db.getAll('offline_queue');
  return items.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/**
 * Clean up completed items older than the given age (in ms).
 * Default: 24 hours.
 */
export async function cleanupCompleted(maxAgeMs: number = 86400000): Promise<number> {
  const db = await getDB();
  const completed = await db.getAllFromIndex('offline_queue', 'by-status', 'completed');
  const cutoff = new Date(Date.now() - maxAgeMs).toISOString();

  let deleted = 0;
  const tx = db.transaction('offline_queue', 'readwrite');
  for (const item of completed) {
    if (item.created_at < cutoff) {
      await tx.store.delete(item.id);
      deleted++;
    }
  }
  await tx.done;

  return deleted;
}
