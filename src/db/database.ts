// ============================================================
// MarketBook — IndexedDB Setup
// ============================================================

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { LedgerEntry, OfflineQueueItem, Merchant } from '../types';

/**
 * Database schema definition for type-safe IndexedDB operations.
 */
interface MarketBookDB extends DBSchema {
  ledger: {
    key: string;
    value: LedgerEntry;
    indexes: {
      'by-merchant': string;
      'by-created': string;
      'by-status': string;
      'by-merchant-created': [string, string];
    };
  };
  offline_queue: {
    key: string;
    value: OfflineQueueItem;
    indexes: {
      'by-status': string;
      'by-created': string;
    };
  };
  merchants: {
    key: string;
    value: Merchant;
    indexes: {
      'by-phone': string;
    };
  };
}

const DB_NAME = 'marketbook';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<MarketBookDB> | null = null;

/**
 * Get or create the database connection.
 * Uses a singleton pattern to avoid opening multiple connections.
 */
export async function getDB(): Promise<IDBPDatabase<MarketBookDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<MarketBookDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // --- Ledger store ---
      if (!db.objectStoreNames.contains('ledger')) {
        const ledgerStore = db.createObjectStore('ledger', { keyPath: 'id' });
        ledgerStore.createIndex('by-merchant', 'merchant_id');
        ledgerStore.createIndex('by-created', 'created_at');
        ledgerStore.createIndex('by-status', 'status');
        ledgerStore.createIndex('by-merchant-created', ['merchant_id', 'created_at']);
      }

      // --- Offline queue store ---
      if (!db.objectStoreNames.contains('offline_queue')) {
        const queueStore = db.createObjectStore('offline_queue', { keyPath: 'id' });
        queueStore.createIndex('by-status', 'status');
        queueStore.createIndex('by-created', 'created_at');
      }

      // --- Merchants store ---
      if (!db.objectStoreNames.contains('merchants')) {
        const merchantStore = db.createObjectStore('merchants', { keyPath: 'id' });
        merchantStore.createIndex('by-phone', 'phone', { unique: true });
      }
    },
    blocked() {
      console.warn('[MarketBook DB] Database upgrade blocked by another tab.');
    },
    blocking() {
      // Close this connection so the other tab can upgrade
      dbInstance?.close();
      dbInstance = null;
    },
    terminated() {
      dbInstance = null;
    },
  });

  return dbInstance;
}

/**
 * Close the database connection (useful for testing/cleanup).
 */
export async function closeDB(): Promise<void> {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
