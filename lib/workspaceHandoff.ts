/**
 * Cross-workspace image handoff.
 *
 * Workspaces are separate routes, so a result has to survive a real
 * navigation. The blob lives in IndexedDB (sessionStorage cannot hold binaries
 * of this size); the token that names it travels in the URL.
 *
 * Everything is best-effort: private-mode browsers without IndexedDB simply
 * fall through to a normal navigation.
 */

const DB_NAME = 'pixelify-workspace-handoff';
const STORE = 'images';
const DB_VERSION = 1;
const MAX_AGE_MS = 1000 * 60 * 60; // an hour is plenty for one handoff

export const HANDOFF_PARAM = 'handoff';

interface HandoffRecord {
  token: string;
  name: string;
  type: string;
  createdAt: number;
  blob: Blob;
}

// Client-side fallback for private modes that deny IndexedDB. It preserves the
// blob for same-tab App Router navigation without encoding it into the URL.
const memoryHandoffs = new Map<string, HandoffRecord>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'token' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
}

function makeToken(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Stores a result for the target workspace and returns its URL token. */
export async function stageHandoff(
  blob: Blob,
  name: string,
  type?: string
): Promise<string | null> {
  const token = makeToken();
  const record = {
    token,
    name,
    type: type || blob.type || 'image/png',
    createdAt: Date.now(),
    blob,
  } satisfies HandoffRecord;
  const db = await openDb();
  if (!db) {
    memoryHandoffs.set(token, record);
    return token;
  }
  try {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.put(record);
    await transactionDone(tx);
    return token;
  } catch {
    memoryHandoffs.set(token, record);
    return token;
  } finally {
    db.close();
  }
}

/** Short-lived cache of recently taken handoffs and in-flight reads so React 18
 *  StrictMode's double effect invocation in dev mode resolves the exact same blob
 *  instead of deleting it in invocation #1 and returning null to invocation #2. */
const RECENT_TAKEN_TTL_MS = 15_000;
const recentTakenHandoffs = new Map<
  string,
  { blob: Blob; name: string; type: string; takenAt: number }
>();
const inFlightHandoffs = new Map<
  string,
  Promise<{ blob: Blob; name: string; type: string } | null>
>();

async function readAndDeleteHandoff(
  token: string
): Promise<{ blob: Blob; name: string; type: string } | null> {
  const now = Date.now();
  recentTakenHandoffs.forEach((entry, key) => {
    if (now - entry.takenAt > RECENT_TAKEN_TTL_MS) recentTakenHandoffs.delete(key);
  });
  const cached = recentTakenHandoffs.get(token);
  if (cached) {
    return { blob: cached.blob, name: cached.name, type: cached.type };
  }

  const inMemory = memoryHandoffs.get(token);
  if (inMemory) {
    memoryHandoffs.delete(token);
    if (Date.now() - inMemory.createdAt > MAX_AGE_MS) return null;
    const result = { blob: inMemory.blob, name: inMemory.name, type: inMemory.type };
    recentTakenHandoffs.set(token, { ...result, takenAt: now });
    return result;
  }
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.get(token);
    const record = await new Promise<HandoffRecord | null>((resolve) => {
      request.onsuccess = () => resolve((request.result as HandoffRecord) || null);
      request.onerror = () => resolve(null);
    });
    if (record) store.delete(token);
    await transactionDone(tx);
    if (!record || !record.blob) return null;
    if (Date.now() - record.createdAt > MAX_AGE_MS) return null;
    const result = { blob: record.blob, name: record.name, type: record.type };
    recentTakenHandoffs.set(token, { ...result, takenAt: now });
    return result;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

/** Removes and returns a staged result (safe under StrictMode double-mount). */
export function takeHandoff(
  token: string
): Promise<{ blob: Blob; name: string; type: string } | null> {
  const existing = inFlightHandoffs.get(token);
  if (existing) return existing;
  const promise = readAndDeleteHandoff(token).finally(() => {
    inFlightHandoffs.delete(token);
  });
  inFlightHandoffs.set(token, promise);
  return promise;
}

/** True when a workspace supports receiving a handed-off image on mount. */
export function handoffTokenFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const token = new URL(window.location.href).searchParams.get(HANDOFF_PARAM);
  return token || null;
}

/** Drops the token from the address bar without adding a history entry. */
export function clearHandoffParam(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has(HANDOFF_PARAM)) return;
  url.searchParams.delete(HANDOFF_PARAM);
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
}
