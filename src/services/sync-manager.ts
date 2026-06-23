// ============================================================
// MarketBook — Sync Manager Service
// ============================================================

import * as queueStore from '../db/queue-store';
import * as ledgerStore from '../db/ledger-store';
import { processAudio, CONFIDENCE_THRESHOLD } from './mock-ai-pipeline';
import type { LedgerEntry } from '../types';

type SyncEventType = 'sync-start' | 'sync-complete' | 'sync-error' | 'entry-processed' | 'queue-updated';

interface SyncEvent {
  type: SyncEventType;
  data?: {
    entry?: LedgerEntry;
    pendingCount?: number;
    error?: string;
  };
}

type SyncListener = (event: SyncEvent) => void;

/**
 * Manages synchronisation between the offline queue and the AI pipeline.
 * Monitors connectivity and processes queued audio recordings.
 */
class SyncManager {
  private listeners: Set<SyncListener> = new Set();
  private isSyncing = false;
  private merchantId: string | null = null;

  constructor() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      this.processQueue();
    });
  }

  /**
   * Set the current merchant ID (needed to create ledger entries).
   */
  setMerchantId(id: string): void {
    this.merchantId = id;
  }

  /**
   * Subscribe to sync events.
   */
  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Add an audio blob to the queue and process immediately if online.
   * Returns an optimistic pending ledger entry.
   */
  async enqueueAndProcess(
    audioBlob: Blob,
    merchantId: string,
    transcript?: string
  ): Promise<LedgerEntry> {
    this.merchantId = merchantId;

    // Add to queue
    const queueItem = await queueStore.enqueue(audioBlob);

    // Create an optimistic "pending" entry
    const pendingEntry = await ledgerStore.addEntry({
      merchant_id: merchantId,
      type: 'credit',
      item: 'Processing...',
      quantity: 0,
      unit: '',
      amount_ngn: 0,
      raw_text: transcript || '',
      confidence: 0,
      status: 'pending',
      synced_at: null,
      audio_blob_key: queueItem.id,
      correction_of: null,
    });

    this.emit({
      type: 'queue-updated',
      data: { pendingCount: await queueStore.getPendingCount() },
    });

    // Process immediately
    this.processItem(queueItem.id, pendingEntry.id, transcript);

    return pendingEntry;
  }

  /**
   * Process the entire offline queue.
   */
  async processQueue(): Promise<void> {
    if (this.isSyncing) return;
    this.isSyncing = true;
    this.emit({ type: 'sync-start' });

    try {
      let item = await queueStore.dequeue();
      while (item) {
        await this.processItem(item.id);
        item = await queueStore.dequeue();
      }
    } catch (error) {
      console.error('[SyncManager] Queue processing error:', error);
      this.emit({
        type: 'sync-error',
        data: { error: String(error) },
      });
    } finally {
      this.isSyncing = false;
      this.emit({
        type: 'sync-complete',
        data: { pendingCount: await queueStore.getPendingCount() },
      });
    }
  }

  private async processItem(
    queueItemId: string,
    existingEntryId?: string,
    transcript?: string
  ): Promise<void> {
    try {
      const db = await import('../db/database').then((m) => m.getDB());
      const queueItem = await db.get('offline_queue', queueItemId);
      if (!queueItem || queueItem.status === 'completed') return;

      // Send to real backend — include transcript if available
      const formData = new FormData();
      formData.append('audio', queueItem.audio_blob, 'recording.webm');
      if (transcript && transcript.trim().length > 0) {
        formData.append('transcript', transcript.trim());
      }

      const token = localStorage.getItem('marketbook_token');

      const response = await fetch('/api/ledger/sync', {
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to sync entry to backend');
      }

      const result = await response.json();
      const finalEntry: LedgerEntry = {
        id: result.entry.id,
        merchant_id: result.entry.merchantId,
        type: result.entry.type,
        item: result.entry.item,
        quantity: Number(result.entry.quantity),
        unit: result.entry.unit,
        amount_ngn: Number(result.entry.amountNgn),
        raw_text: result.entry.rawText,
        confidence: Number(result.entry.confidence),
        status: result.entry.status,
        created_at: result.entry.createdAt,
        synced_at: new Date().toISOString(),
        audio_blob_key: queueItemId,
        correction_of: result.entry.correctedBy || null,
        is_reversal: result.entry.status === 'reversing',
      };

      if (existingEntryId && existingEntryId !== finalEntry.id) {
        // Delete the old pending optimistic entry since the backend gave it a new ID
        await db.delete('ledger', existingEntryId);
      }
      
      // Save the final confirmed entry from the backend
      await db.put('ledger', finalEntry);

      this.emit({
        type: 'entry-processed',
        data: { entry: finalEntry },
      });

      await queueStore.markCompleted(queueItemId, finalEntry.id);
    } catch (error) {
      console.error('[SyncManager] Process item error:', error);
      const shouldRetry = await queueStore.markFailed(
        queueItemId,
        String(error)
      );
      if (shouldRetry) {
        // Will be picked up in next queue run
        console.log(`[SyncManager] Item ${queueItemId} queued for retry.`);
      }
    }

    this.emit({
      type: 'queue-updated',
      data: { pendingCount: await queueStore.getPendingCount() },
    });
  }

  private emit(event: SyncEvent): void {
    this.listeners.forEach((l) => l(event));
  }
}

// Singleton instance
export const syncManager = new SyncManager();
