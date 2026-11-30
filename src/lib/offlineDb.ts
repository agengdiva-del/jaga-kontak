import {
  BlockedNumberRecord,
  CallerEntry,
  CallLogRecord,
  PendingSyncAction,
  UserSyncSettings,
} from '../types/caller';
import { SEED_CALLER_DIRECTORY } from './seedDirectory';

const DB_NAME = 'jagakontak_offline_db';
const DB_VERSION = 1;

const STORES = {
  DIRECTORY: 'directory',
  BLOCKED: 'blocked',
  CALL_LOGS: 'callLogs',
  META: 'meta',
  SYNC_QUEUE: 'syncQueue',
} as const;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.DIRECTORY)) {
        db.createObjectStore(STORES.DIRECTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.BLOCKED)) {
        db.createObjectStore(STORES.BLOCKED, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.CALL_LOGS)) {
        db.createObjectStore(STORES.CALL_LOGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function putManyInStore<T>(storeName: string, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function ensureOfflineDirectorySeeded(): Promise<CallerEntry[]> {
  const existing = await getAllFromStore<CallerEntry>(STORES.DIRECTORY);
  if (existing.length === 0) {
    await putManyInStore(STORES.DIRECTORY, SEED_CALLER_DIRECTORY);
    return SEED_CALLER_DIRECTORY;
  }
  return existing;
}

export async function getOfflineDirectory(): Promise<CallerEntry[]> {
  return ensureOfflineDirectorySeeded();
}

export async function upsertOfflineDirectoryEntries(entries: CallerEntry[]): Promise<void> {
  await putManyInStore(STORES.DIRECTORY, entries);
}

export async function getOfflineBlockedNumbers(): Promise<BlockedNumberRecord[]> {
  const rows = await getAllFromStore<BlockedNumberRecord>(STORES.BLOCKED);
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function replaceOfflineBlockedNumbers(rows: BlockedNumberRecord[]): Promise<void> {
  await clearStore(STORES.BLOCKED);
  await putManyInStore(STORES.BLOCKED, rows);
}

export async function upsertOfflineBlockedNumber(row: BlockedNumberRecord): Promise<void> {
  await putManyInStore(STORES.BLOCKED, [row]);
}

export async function deleteOfflineBlockedNumber(id: string): Promise<void> {
  await deleteFromStore(STORES.BLOCKED, id);
}

export async function getOfflineCallLogs(): Promise<CallLogRecord[]> {
  const rows = await getAllFromStore<CallLogRecord>(STORES.CALL_LOGS);
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function replaceOfflineCallLogs(rows: CallLogRecord[]): Promise<void> {
  await clearStore(STORES.CALL_LOGS);
  await putManyInStore(STORES.CALL_LOGS, rows);
}

export async function addOfflineCallLog(row: CallLogRecord): Promise<void> {
  await putManyInStore(STORES.CALL_LOGS, [row]);
}

export async function getMetaValue<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.META, 'readonly');
    const req = tx.objectStore(STORES.META).get(key);
    req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
    req.onerror = () => reject(req.error);
  });
}

export async function setMetaValue<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.META, 'readwrite');
    tx.objectStore(STORES.META).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineSettings(): Promise<UserSyncSettings | null> {
  return getMetaValue<UserSyncSettings>('userSettings');
}

export async function saveOfflineSettings(settings: UserSyncSettings): Promise<void> {
  await setMetaValue('userSettings', settings);
}

export async function enqueueSyncAction(action: PendingSyncAction): Promise<void> {
  await putManyInStore(STORES.SYNC_QUEUE, [action]);
}

export async function getPendingSyncActions(): Promise<PendingSyncAction[]> {
  const items = await getAllFromStore<PendingSyncAction>(STORES.SYNC_QUEUE);
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removePendingSyncAction(id: string): Promise<void> {
  await deleteFromStore(STORES.SYNC_QUEUE, id);
}

export async function clearAllOfflineUserCache(): Promise<void> {
  await clearStore(STORES.BLOCKED);
  await clearStore(STORES.CALL_LOGS);
  await clearStore(STORES.SYNC_QUEUE);
  await deleteFromStore(STORES.META, 'userSettings');
}
