// src/lib/offlineQueue.ts
import { openDB } from 'idb';
import { supabase } from './supabase';

const DB_NAME = 'dukanflow-offline';
const STORE = 'pending_bills';

async function getDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'p_client_uuid' });
      }
    },
  });
}

export async function queueOfflineBill(payload: any) {
  const db = await getDb();
  await db.put(STORE, { ...payload, queued_at: new Date().toISOString() });
}

export async function getPendingBillCount(): Promise<number> {
  const db = await getDb();
  return db.count(STORE);
}

export async function syncOfflineBills(): Promise<{ synced: number; failed: number }> {
  if (!navigator.onLine) return { synced: 0, failed: 0 };
  const db = await getDb();
  const all = await db.getAll(STORE);
  let synced = 0;
  let failed = 0;

  for (const row of all) {
    const { queued_at, ...rpcArgs } = row;
    const { error } = await supabase.rpc('create_bill_atomic', rpcArgs);
    if (!error) {
      await db.delete(STORE, row.p_client_uuid);
      synced++;
    } else {
      failed++;
    }
  }
  return { synced, failed };
}