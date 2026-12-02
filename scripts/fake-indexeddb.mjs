/**
 * Minimal in-memory IndexedDB used only by the writer regression tests.
 * It implements the subset `utils/modelParts.ts` touches: open/upgrade,
 * readwrite transactions with rollback, object stores, inline keys, one index,
 * get/put/getAll, and injected chunk-put failures. It is not a browser
 * polyfill and must not be used outside tests.
 */

const databases = new Map();

export const fakeIDBState = {
  failChunkPutAt: 0,
  chunkPutCount: 0,
};

function keyFor(value, keyPath) {
  if (Array.isArray(keyPath)) return keyPath.map((part) => value[part]);
  return value[keyPath];
}

function keyId(key) {
  return JSON.stringify(key);
}

class FakeRequest {
  constructor() {
    this.result = undefined;
    this.error = null;
    this.onsuccess = null;
    this.onerror = null;
  }
}

class FakeIndex {
  constructor(transaction, store, keyPath) {
    this.transaction = transaction;
    this.store = store;
    this.keyPath = keyPath;
  }

  getAll(query) {
    const request = new FakeRequest();
    this.transaction.enqueue(() => {
      const matches = [];
      for (const value of this.store.data.values()) {
        const key = Array.isArray(this.keyPath)
          ? this.keyPath.map((part) => value[part])
          : value[this.keyPath];
        if (query === undefined || keyId(key) === keyId(query)) {
          matches.push(value);
        }
      }
      request.result = matches;
      request.onsuccess?.({ target: request });
    });
    return request;
  }
}

class FakeObjectStore {
  constructor(transaction, name, store) {
    this.transaction = transaction;
    this.name = name;
    this.store = store;
  }

  get(key) {
    const request = new FakeRequest();
    this.transaction.enqueue(() => {
      request.result = this.store.data.get(keyId(key));
      request.onsuccess?.({ target: request });
    });
    return request;
  }

  put(value) {
    const request = new FakeRequest();
    this.transaction.enqueue(() => {
      if (this.name === 'chunks') {
        fakeIDBState.chunkPutCount += 1;
        if (fakeIDBState.chunkPutCount === fakeIDBState.failChunkPutAt) {
          throw new Error('Injected chunk put failure');
        }
      }
      const key = keyFor(value, this.store.keyPath);
      this.store.data.set(keyId(key), value);
      request.result = key;
      request.onsuccess?.({ target: request });
    });
    return request;
  }

  delete(key) {
    const request = new FakeRequest();
    this.transaction.enqueue(() => {
      this.store.data.delete(keyId(key));
      request.onsuccess?.({ target: request });
    });
    return request;
  }

  clear() {
    const request = new FakeRequest();
    this.transaction.enqueue(() => {
      this.store.data.clear();
      request.onsuccess?.({ target: request });
    });
    return request;
  }

  getAll() {
    const request = new FakeRequest();
    this.transaction.enqueue(() => {
      request.result = Array.from(this.store.data.values());
      request.onsuccess?.({ target: request });
    });
    return request;
  }

  index(name) {
    const index = this.store.indexes.get(name);
    if (!index) throw new Error(`Missing index: ${name}`);
    return new FakeIndex(this.transaction, this.store, index.keyPath);
  }
}

class FakeTransaction {
  constructor(db, names, mode) {
    this.db = db;
    this.names = names;
    this.mode = mode;
    this.oncomplete = null;
    this.onerror = null;
    this.onabort = null;
    this.queue = [];
    this.running = false;
    this.finished = false;
    this.aborted = false;
    this.snapshot = null;

    if (mode === 'readwrite') {
      this.snapshot = new Map();
      for (const name of names) {
        this.snapshot.set(name, new Map(db.stores.get(name).data));
      }
    }

    queueMicrotask(() => this.pump());
  }

  enqueue(job) {
    if (this.finished || this.aborted) return;
    this.queue.push(job);
    this.pump();
  }

  pump() {
    if (this.running || this.finished || this.aborted) return;
    if (this.queue.length === 0) {
      this.finish();
      return;
    }

    this.running = true;
    // Defer so callers can attach request handlers after the request is
    // returned, matching IndexedDB event semantics.
    queueMicrotask(() => {
      const job = this.queue.shift();
      if (!job) {
        this.running = false;
        this.pump();
        return;
      }
      try {
        job();
      } catch (error) {
        this.running = false;
        this.abortWith(error);
        return;
      }
      this.running = false;
      this.pump();
    });
  }

  finish() {
    if (this.finished || this.aborted) return;
    this.finished = true;
    queueMicrotask(() => this.oncomplete?.({ target: this }));
  }

  abortWith(error) {
    if (this.finished || this.aborted) return;
    this.aborted = true;
    this.error = error;
    if (this.snapshot) {
      for (const [name, data] of this.snapshot) {
        this.db.stores.get(name).data = new Map(data);
      }
    }
    queueMicrotask(() => this.onabort?.({ target: this }));
  }

  abort() {
    this.abortWith(new Error('Transaction aborted'));
  }

  objectStore(name) {
    const store = this.db.stores.get(name);
    if (!store) throw new Error(`Missing object store: ${name}`);
    return new FakeObjectStore(this, name, store);
  }
}

class FakeDB {
  constructor() {
    this.stores = new Map();
    this.objectStoreNames = {
      contains: (name) => this.stores.has(name),
    };
    this.onversionchange = null;
  }

  createObjectStore(name, { keyPath }) {
    const store = {
      keyPath,
      data: new Map(),
      indexes: new Map(),
    };
    this.stores.set(name, store);
    return {
      // Upgrade transactions seed records directly (the epoch record).
      put: (value) => {
        store.data.set(keyId(keyFor(value, keyPath)), value);
        return new FakeRequest();
      },
      createIndex: (indexName, indexKeyPath) => {
        store.indexes.set(indexName, { keyPath: indexKeyPath });
      },
    };
  }

  transaction(names, mode) {
    const scoped = Array.isArray(names) ? names : [names];
    return new FakeTransaction(this, scoped, mode);
  }

  close() {}
}

export function installFakeIndexedDB() {
  globalThis.indexedDB = {
    open(name) {
      const request = new FakeRequest();
      queueMicrotask(() => {
        let db = databases.get(name);
        if (!db) {
          db = new FakeDB();
          databases.set(name, db);
          request.result = db;
          request.onupgradeneeded?.({ target: request });
        }
        request.result = db;
        request.onsuccess?.({ target: request });
      });
      return request;
    },
  };
}

export function resetFakeIndexedDB() {
  for (const db of databases.values()) {
    for (const [name, store] of db.stores) {
      store.data.clear();
      if (name === 'control') {
        store.data.set(keyId('epoch'), { key: 'epoch', value: '0' });
      }
    }
  }
  fakeIDBState.failChunkPutAt = 0;
  fakeIDBState.chunkPutCount = 0;
}
