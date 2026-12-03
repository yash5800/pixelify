import {
  MODEL_PARTS_MAX_AGE_MS,
  isUsablePartial,
  type ModelPartMeta,
} from './modelPartsCore';

export type ModelPartAppendResult = 'ok' | 'epoch-changed' | 'error';

export interface ModelPartWriter {
  append(blob: Blob): Promise<ModelPartAppendResult>;
  flush(): Promise<boolean>;
  readonly persistedBytes: number;
  readonly pendingBytes: number;
  readonly epochChanged: boolean;
  readonly failed: boolean;
}

export interface ModelPartResume {
  persisted: number;
  nextSeq: number;
}

interface ChunkRecord {
  model: string;
  seq: number;
  blob: Blob;
}

interface ControlRecord {
  key: string;
  value: string;
}

const DB_NAME = 'pixelify-model-parts';
const DB_VERSION = 1;
const META_STORE = 'meta';
const CHUNKS_STORE = 'chunks';
const CONTROL_STORE = 'control';
const CHUNK_INDEX = 'byModel';
const EPOCH_KEY = 'epoch';
const STORE_NAMES = [META_STORE, CHUNKS_STORE, CONTROL_STORE];

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      dbPromise = null;
      resolve(null);
      return;
    }

    let settled = false;
    const settle = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      if (!db) dbPromise = null;
      resolve(db);
    };

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'model' });
      }
      if (!db.objectStoreNames.contains(CHUNKS_STORE)) {
        const chunks = db.createObjectStore(CHUNKS_STORE, {
          keyPath: ['model', 'seq'],
        });
        chunks.createIndex(CHUNK_INDEX, 'model', { unique: false });
      }
      if (!db.objectStoreNames.contains(CONTROL_STORE)) {
        const control = db.createObjectStore(CONTROL_STORE, { keyPath: 'key' });
        control.put({ key: EPOCH_KEY, value: '0' } satisfies ControlRecord);
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        // Drop the cached promise so the next operation reopens the database
        // instead of reusing a closed connection after another tab upgrades it.
        dbPromise = null;
      };
      if (settled) {
        db.close();
        return;
      }
      settle(db);
    };
    request.onerror = () => settle(null);
    request.onblocked = () => settle(null);
  });

  return dbPromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => resolve(false);
    transaction.onabort = () => resolve(false);
  });
}

function readChunks(db: IDBDatabase, model: string): Promise<ChunkRecord[]> {
  return new Promise<ChunkRecord[]>((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = db.transaction(CHUNKS_STORE, 'readonly');
    } catch (error) {
      reject(error);
      return;
    }
    const request = transaction
      .objectStore(CHUNKS_STORE)
      .index(CHUNK_INDEX)
      .getAll(model);
    request.onsuccess = () => resolve((request.result ?? []) as ChunkRecord[]);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB chunk read failed'));
  });
}

function validPrefixChunks(
  chunks: ChunkRecord[],
  meta: ModelPartMeta
): ChunkRecord[] | null {
  const prefix = chunks
    .filter((chunk) => chunk.seq < meta.nextSeq)
    .sort((a, b) => a.seq - b.seq);

  if (prefix.length !== meta.nextSeq) return null;

  let bytes = 0;
  for (let index = 0; index < prefix.length; index++) {
    const chunk = prefix[index];
    if (chunk.seq !== index) return null;
    if (!chunk.blob || typeof chunk.blob.size !== 'number') return null;
    bytes += chunk.blob.size;
  }

  return bytes === meta.persisted ? prefix : null;
}

function readEpoch(db: IDBDatabase): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    let transaction: IDBTransaction;
    try {
      transaction = db.transaction(CONTROL_STORE, 'readonly');
    } catch {
      resolve(null);
      return;
    }

    const request = transaction.objectStore(CONTROL_STORE).get(EPOCH_KEY);
    request.onsuccess = () => {
      const record = request.result as ControlRecord | undefined;
      resolve(typeof record?.value === 'string' ? record.value : null);
    };
    request.onerror = () => resolve(null);
  });
}

export async function readModelPartMeta(
  model: string,
  url: string,
  expectedTotal: number,
  now: number = Date.now()
): Promise<ModelPartMeta | null> {
  const db = await openDb();
  if (!db) return null;

  try {
    const transaction = db.transaction(META_STORE, 'readonly');
    const stored = (await requestResult(
      transaction.objectStore(META_STORE).get(model)
    )) as ModelPartMeta | undefined;

    if (!isUsablePartial(stored, url, expectedTotal, now)) return null;
    const meta = stored;
    if (meta.model !== model) return null;

    const chunks = await readChunks(db, model);
    return validPrefixChunks(chunks, meta) ? meta : null;
  } catch {
    return null;
  }
}

/** Raw partial metadata without URL/total validation. Callers validate. */
export async function readStoredModelPartMeta(
  model: string
): Promise<ModelPartMeta | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const transaction = db.transaction(META_STORE, 'readonly');
    const stored = (await requestResult(
      transaction.objectStore(META_STORE).get(model)
    )) as ModelPartMeta | undefined;
    return stored && stored.model === model ? stored : null;
  } catch {
    return null;
  }
}

export async function createModelPartWriter(
  model: string,
  url: string,
  etag: string | null,
  total: number,
  resume: ModelPartResume | null
): Promise<ModelPartWriter | null> {
  if (!Number.isFinite(total) || total <= 0) return null;

  let persisted = 0;
  let nextSeq = 0;
  if (resume) {
    if (
      !Number.isInteger(resume.persisted) ||
      resume.persisted < 0 ||
      resume.persisted > total ||
      !Number.isInteger(resume.nextSeq) ||
      resume.nextSeq < 0
    ) {
      return null;
    }
    persisted = resume.persisted;
    nextSeq = resume.nextSeq;
  }

  const db = await openDb();
  if (!db) return null;

  const epoch = await readEpoch(db);
  if (epoch === null) return null;

  let persistedBytes = persisted;
  let pendingBytes = 0;
  let disabled = false;
  let failed = false;
  let epochChanged = false;
  let chain: Promise<unknown> = Promise.resolve();

  type BatchOutcome = {
    result: ModelPartAppendResult;
    persisted?: number;
    nextSeq?: number;
  };

  const writeBatch = (blob: Blob, seq: number): Promise<BatchOutcome> => {
    return new Promise<BatchOutcome>((resolve) => {
      let transaction: IDBTransaction;
      const scope = [META_STORE, CHUNKS_STORE, CONTROL_STORE];
      try {
        transaction = db.transaction(scope, 'readwrite', {
          durability: 'relaxed',
        });
      } catch {
        try {
          transaction = db.transaction(scope, 'readwrite');
        } catch {
          resolve({ result: 'error' });
          return;
        }
      }

      let settled = false;
      let mismatch = false;
      const settle = (outcome: BatchOutcome) => {
        if (settled) return;
        settled = true;
        resolve(outcome);
      };

      transaction.oncomplete = () => {
        settle({
          result: 'ok',
          persisted: persistedBytes + blob.size,
          nextSeq: seq + 1,
        });
      };
      transaction.onerror = () => settle({ result: 'error' });
      transaction.onabort = () =>
        settle({ result: mismatch ? 'epoch-changed' : 'error' });

      const controlRequest = transaction
        .objectStore(CONTROL_STORE)
        .get(EPOCH_KEY);

      controlRequest.onsuccess = () => {
        const record = controlRequest.result as ControlRecord | undefined;
        if (!record || record.value !== epoch) {
          mismatch = true;
          try {
            transaction.abort();
          } catch {
            settle({ result: 'epoch-changed' });
          }
          return;
        }

        const nextMeta: ModelPartMeta = {
          model,
          url,
          etag,
          total,
          persisted: persistedBytes + blob.size,
          nextSeq: seq + 1,
          updatedAt: Date.now(),
        };

        try {
          transaction
            .objectStore(CHUNKS_STORE)
            .put({ model, seq, blob } satisfies ChunkRecord);
          transaction.objectStore(META_STORE).put(nextMeta);
        } catch {
          try {
            transaction.abort();
          } catch {
            settle({ result: 'error' });
          }
        }
      };
      controlRequest.onerror = () => {
        try {
          transaction.abort();
        } catch {
          settle({ result: 'error' });
        }
      };
    });
  };

  const writer: ModelPartWriter = {
    append(blob: Blob): Promise<ModelPartAppendResult> {
      if (disabled || blob.size <= 0) return Promise.resolve('error');

      pendingBytes += blob.size;
      const run = chain.then(async (): Promise<ModelPartAppendResult> => {
        // A queued batch must not run once an earlier batch failed or the
        // epoch changed: reusing its sequence number would overwrite a chunk
        // with bytes from a different file offset and corrupt the prefix.
        if (disabled || failed || epochChanged) return 'error';

        const seq = nextSeq;
        let outcome: BatchOutcome;
        try {
          outcome = await writeBatch(blob, seq);
        } catch {
          outcome = { result: 'error' };
        }
        if (outcome.result === 'ok') {
          persistedBytes = outcome.persisted ?? persistedBytes;
          nextSeq = outcome.nextSeq ?? nextSeq + 1;
        } else if (outcome.result === 'epoch-changed') {
          epochChanged = true;
          disabled = true;
        } else {
          failed = true;
          disabled = true;
        }
        return outcome.result;
      });

      chain = run.catch(() => undefined);
      return run.finally(() => {
        pendingBytes -= blob.size;
      });
    },

    async flush(): Promise<boolean> {
      await chain;
      return !failed && !epochChanged;
    },

    get persistedBytes() {
      return persistedBytes;
    },
    get pendingBytes() {
      return pendingBytes;
    },
    get epochChanged() {
      return epochChanged;
    },
    get failed() {
      return failed;
    },
  };

  return writer;
}

export async function readModelPartBlob(
  model: string,
  meta: ModelPartMeta
): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;

  try {
    const chunks = validPrefixChunks(await readChunks(db, model), meta);
    if (!chunks) return null;
    return new Blob(
      chunks.map((chunk) => chunk.blob),
      { type: 'application/octet-stream' }
    );
  } catch {
    return null;
  }
}

export async function deleteModelPart(model: string): Promise<void> {
  const db = await openDb();
  if (!db) return;

  let transaction: IDBTransaction;
  try {
    transaction = db.transaction([META_STORE, CHUNKS_STORE], 'readwrite');
  } catch {
    return;
  }

  const done = transactionDone(transaction);
  try {
    transaction.objectStore(META_STORE).delete(model);
    const index = transaction.objectStore(CHUNKS_STORE).index(CHUNK_INDEX);
    const request = index.openKeyCursor(IDBKeyRange.only(model));
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      transaction.objectStore(CHUNKS_STORE).delete(cursor.primaryKey);
      cursor.continue();
    };
  } catch {
    try {
      transaction.abort();
    } catch {
      // Already settled.
    }
  }

  await done;
}

export async function clearModelParts(): Promise<void> {
  const db = await openDb();
  if (!db) return;

  let transaction: IDBTransaction;
  try {
    transaction = db.transaction(STORE_NAMES, 'readwrite');
  } catch {
    return;
  }

  const done = transactionDone(transaction);
  try {
    transaction.objectStore(META_STORE).clear();
    transaction.objectStore(CHUNKS_STORE).clear();
    transaction.objectStore(CONTROL_STORE).put({
      key: EPOCH_KEY,
      value: `${Date.now()}-${Math.random()}`,
    } satisfies ControlRecord);
  } catch {
    try {
      transaction.abort();
    } catch {
      // Already settled.
    }
  }

  await done;
}

export async function pruneModelParts(
  maxAgeMs: number = MODEL_PARTS_MAX_AGE_MS
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  let metas: ModelPartMeta[];
  try {
    const transaction = db.transaction(META_STORE, 'readonly');
    metas = (await requestResult(
      transaction.objectStore(META_STORE).getAll()
    )) as ModelPartMeta[];
  } catch {
    return;
  }

  const now = Date.now();
  for (const meta of metas) {
    if (!Number.isFinite(meta?.updatedAt)) continue;
    if (now - meta.updatedAt <= maxAgeMs) continue;
    await deleteModelPart(meta.model).catch(() => undefined);
  }
}
