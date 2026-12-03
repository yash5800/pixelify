# Unified Model Download Scheduler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every model download (AI Studio ONNX, BG Remover ONNX, Upscaler `.tflite`) resumable and visible in the Navbar, and serialize transfers through one scheduler so a model needed by the user's current action preempts (pauses) an older background download, finishes first, then lets the older download resume.

**Architecture:** A pure `ModelDownloadScheduler` owns one transfer slot with priorities `user > page > background`; a singleton service exposes it to React, workers, and model services. Every download path streams through `downloadResumable`, which reuses the existing IndexedDB partial store and cache-first behavior. Pause is **abort → flush → throw `DownloadPausedError`**, never an in-worker wait, because the BG worker serializes messages and a waiting handler would deadlock the preempting operation behind it. Resume re-posts the operation and continues from the persisted byte with an HTTP Range request. The Navbar renders the scheduler snapshot, with paused rows labelled `Paused · N%`.

**Tech Stack:** Next.js 14, TypeScript, Web Workers, IndexedDB, Cache API, Web Locks, React `useSyncExternalStore`, Node 26 built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-02-unified-model-download-scheduler-design.md`

## Global Constraints

- **Do not run `git commit`.** The working tree already contains pre-existing user changes (`BGComparator.tsx`, `BGRemoveWorkspace.tsx`, `StageZoomControls.tsx`, `UpscaleWorkspace.tsx`, `AiWorkspaceFrame.tsx`, `BgRemoveView.tsx`, `UpscalerView.tsx`, `styles/index.css`, `public/object-remover/photo-removed.jpg`). Preserve them.
- Do not regress the existing partial-writer fixes: `seq` reserved inside the serialized chain, time-based flush, cache-failure partial retention, epoch checks.
- Do not change model URLs, byte sizes, Cache API names, or the cache-first lookup order.
- Leases cover the network transfer and cache write only; release before compilation/inference.
- One transfer at a time per tab. Never interrupt compilation or inference.
- Pause must abort, flush the IndexedDB writer, then throw `DownloadPausedError`; never leave a handler waiting for resume inside the BG worker's `messageQueue`.
- Partial keys: AI keeps `objectRemover`, `faceEnhancer`, `photoColorizer`, `faceDetect`; BG uses `bg:chopper`, `bg:diablo`; Upscaler uses `upscaler:<ModelKey>`.
- Scheduler ids: `ai:<AiModelKey>`, `bg:chopper`, `bg:diablo`, `upscaler:<ModelKey>`.
- Add `paused` to `modelLoading` in all nine locales (`en`, `es`, `fr`, `hi`, `ja`, `ko`, `pt`, `ru`, `zh`); `DICTIONARIES` is typed as `Record<string, typeof en>`.
- Do not add an ESLint config. `npm run lint` prompts for setup and is unusable in this repo.
- No new dependencies. Node 26 runs the TypeScript tests directly through `scripts/ts-resolve-hooks.mjs`.

## Review Focus

1. **No deadlock.** A paused BG transfer must abort and return from its handler so the preempting `INIT`/`REMOVE_BG` can run. It must not await a resume message inside `messageQueue`.
2. **Resume from the saved byte.** Pausing at 60% and resuming must issue one `Range: bytes=<persisted>-`, not restart at zero, and the Navbar must show the paused percentage.
3. **One transfer per tab.** Two callers for the same model share one job; a higher priority promotes rather than duplicates.
4. **Lease scope.** The slot is released at 100% (or on cache hit/error/cancel), not held through session compilation or inference.
5. **Clear while downloading.** Both clear paths cancel every job before clearing caches; no partial survives and no transfer restarts.
6. **No UI regressions.** Cached models do not flash a Navbar row; queued jobs stay hidden; paused rows remain visible.

---

### Task 1: Pure scheduler core

**Files:**
- Create: `utils/modelDownloadCore.ts`
- Create: `scripts/model-download-core.test.mjs`
- Modify: `package.json` (add `test:model-downloads` script)

**Interfaces:**
- Produces:
  - `type ModelDownloadPriority = 'user' | 'page' | 'background'`
  - `type ModelDownloadStatus = 'queued' | 'active' | 'paused'`
  - `interface ModelDownloadRequest { id: string; name: string; priority: ModelDownloadPriority; pause: () => Promise<void> | void; resume: () => void; signal?: AbortSignal; cancel?: () => void }`
  - `interface ModelDownloadLease { id: string; release: () => void }`
  - `interface ModelDownloadSnapshot { version: number; items: ModelDownloadItem[] }`
  - `class ModelDownloadScheduler` with:
    - `acquireModelDownload(request: ModelDownloadRequest): Promise<ModelDownloadLease>`
    - `promoteModelDownload(id: string, priority: ModelDownloadPriority): void`
    - `reportModelDownloadProgress(id: string, loaded: number, total: number): void`
    - `releaseModelDownload(id: string): void`
    - `cancelModelDownload(id: string): void`
    - `cancelAllModelDownloads(): void`
    - `getSnapshot(): ModelDownloadSnapshot`
    - `subscribe(listener: () => void): () => void`
- Consumes: `ModelDownloadItem` from `types/index.ts` (add `status` in Task 2; for this task declare the status union locally and merge in Task 2 if needed).

- [ ] **Step 1: Add the test script**

Add to `package.json` scripts, next to `test:model-parts`:

```json
"test:model-downloads": "node --import ./scripts/ts-resolve-hooks.mjs --test scripts/model-download-core.test.mjs scripts/download-resumable.test.mjs"
```

The `download-resumable.test.mjs` file is created in Task 4; until then run only the core test with `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/model-download-core.test.mjs`.

- [ ] **Step 2: Write the failing scheduler tests**

Create `scripts/model-download-core.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { ModelDownloadScheduler } from '../utils/modelDownloadCore.ts';

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

function request(id, priority, overrides = {}) {
  return {
    id,
    name: id,
    priority,
    pause: async () => {},
    resume: () => {},
    ...overrides,
  };
}

test('grants an idle slot immediately', async () => {
  const scheduler = new ModelDownloadScheduler();
  const lease = await scheduler.acquireModelDownload(request('a', 'user'));
  assert.equal(lease.id, 'a');
});

test('queues a lower priority job until release', async () => {
  const scheduler = new ModelDownloadScheduler();
  await scheduler.acquireModelDownload(request('a', 'user'));
  let granted = false;
  const pending = scheduler
    .acquireModelDownload(request('b', 'background'))
    .then(() => { granted = true; });
  await Promise.resolve();
  assert.equal(granted, false);
  scheduler.releaseModelDownload('a');
  await pending;
  assert.equal(granted, true);
});

test('a user job pauses an active background job and resumes it LIFO', async () => {
  const scheduler = new ModelDownloadScheduler();
  const paused = [];
  const resumed = [];
  await scheduler.acquireModelDownload(
    request('bg', 'background', {
      pause: () => { paused.push('bg'); },
      resume: () => { resumed.push('bg'); },
    })
  );
  await scheduler.acquireModelDownload(request('user', 'user'));
  assert.deepEqual(paused, ['bg']);
  scheduler.releaseModelDownload('user');
  await Promise.resolve();
  assert.deepEqual(resumed, ['bg']);
});

test('a newer user job preempts an active user job', async () => {
  const scheduler = new ModelDownloadScheduler();
  const paused = [];
  await scheduler.acquireModelDownload(
    request('first', 'user', { pause: () => { paused.push('first'); } })
  );
  await scheduler.acquireModelDownload(request('second', 'user'));
  assert.deepEqual(paused, ['first']);
});

test('the same id shares one job and one grant', async () => {
  const scheduler = new ModelDownloadScheduler();
  let pauses = 0;
  const a = await scheduler.acquireModelDownload(
    request('same', 'background', { pause: () => { pauses += 1; } })
  );
  let grants = 0;
  const b = scheduler.acquireModelDownload(
    request('same', 'background', { pause: () => { pauses += 1; } })
  );
  const second = await b;
  await Promise.resolve();
  assert.equal(grants, 0);
  assert.equal(pauses, 0);
  assert.equal(a.id, second.id);
});

test('promotion preempts a lower priority active job', async () => {
  const scheduler = new ModelDownloadScheduler();
  const paused = [];
  await scheduler.acquireModelDownload(
    request('page', 'page', { pause: () => { paused.push('page'); } })
  );
  let granted = false;
  const pending = scheduler
    .acquireModelDownload(request('bg', 'background'))
    .then(() => { granted = true; });
  scheduler.promoteModelDownload('bg', 'user');
  await pending;
  assert.equal(granted, true);
  assert.deepEqual(paused, ['page']);
});

test('cancel aborts an active job and pumps the queue', async () => {
  const scheduler = new ModelDownloadScheduler();
  let cancelled = 0;
  await scheduler.acquireModelDownload(
    request('a', 'user', { cancel: () => { cancelled += 1; } })
  );
  const pending = scheduler.acquireModelDownload(request('b', 'background'));
  scheduler.cancelModelDownload('a');
  await pending;
  assert.equal(cancelled, 1);
});

test('reporting total bytes releases automatically', async () => {
  const scheduler = new ModelDownloadScheduler();
  const lease = await scheduler.acquireModelDownload(request('a', 'user'));
  scheduler.reportModelDownloadProgress('a', 50, 100);
  scheduler.reportModelDownloadProgress('a', 100, 100);
  const pending = scheduler.acquireModelDownload(request('b', 'user'));
  await pending;
  assert.ok(lease);
});

test('snapshot hides queued and fresh jobs and shows paused jobs', async () => {
  const scheduler = new ModelDownloadScheduler();
  await scheduler.acquireModelDownload(request('active', 'page'));
  scheduler.reportModelDownloadProgress('active', 10, 100);
  const hidden = scheduler.getSnapshot();
  assert.equal(hidden.items.length, 1);
  assert.equal(hidden.items[0].status, 'active');

  const queued = scheduler.acquireModelDownload(request('queued', 'background'));
  assert.equal(scheduler.getSnapshot().items.some((item) => item.id === 'queued'), false);

  await scheduler.acquireModelDownload(request('user', 'user'));
  const snapshot = scheduler.getSnapshot();
  assert.equal(snapshot.items.find((item) => item.id === 'active').status, 'paused');
  assert.ok(snapshot.items.find((item) => item.id === 'active').progress >= 10);

  scheduler.cancelAllModelDownloads();
  await assert.rejects(queued, /cancel/i);
});

test('the snapshot object is stable until something changes', async () => {
  const scheduler = new ModelDownloadScheduler();
  await scheduler.acquireModelDownload(request('a', 'user'));
  scheduler.reportModelDownloadProgress('a', 1, 100);
  const first = scheduler.getSnapshot();
  assert.equal(scheduler.getSnapshot(), first);
  scheduler.reportModelDownloadProgress('a', 2, 100);
  assert.notEqual(scheduler.getSnapshot(), first);
});
```

- [ ] **Step 3: Run the test and verify it fails**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/model-download-core.test.mjs`

Expected: `ERR_MODULE_NOT_FOUND` for `utils/modelDownloadCore.ts`.

- [ ] **Step 4: Implement the scheduler**

Create `utils/modelDownloadCore.ts`. Keep it free of DOM APIs and module-scope side effects.

Implementation rules:

- Rank: `user = 3`, `page = 2`, `background = 1`.
- Internal job fields: `request`, `status`, `loaded`, `total`, `visible`, `queuedAt`, `pausedAt`, and a grant `{ promise, resolve, reject }`.
- `acquireModelDownload` is serialized through a private `chain` promise so concurrent calls cannot both see an empty slot. Register the job (and its grant promise) synchronously before entering the chain, so a `promoteModelDownload` called immediately after `acquireModelDownload` can always find it; the chain then decides placement/preemption.
- If a job with the same id exists:
  - Update its `name` and, when higher, its priority.
  - If active or paused, return its resolved/current lease; if paused, activate it through the same preemption rules.
  - If queued, re-sort and return the existing grant promise.
- New job: activate immediately when no active job; otherwise preempt if `request.priority` outranks the active job, else enqueue. Enqueue order is priority descending, then `queuedAt` descending (newest first).
- Preemption: mark the active job `paused`, push it to `paused`, clear `active`, and await `pause()` raced against a 5 s timeout. On timeout, call `request.cancel?.()`, drop the job, and proceed (fail open). Then activate the new job.
- `releaseModelDownload`: idempotent; remove the job, then pump. Route `release`, `cancel`, and `cancelAll` through the same serialization chain as `acquire` so a release that lands while a preemption is awaiting `pause()` cannot activate a second job.
- `cancelModelDownload`: call `request.cancel?.()` for an active job; reject a queued job's grant with `new DOMException('Download cancelled.', 'AbortError')`; remove paused jobs; pump.
- `cancelAllModelDownloads`: cancel every job; clear state; reject queued grants.
- `reportModelDownloadProgress`: clamp to `loaded >= 0`, `total >= 0`; set `visible` when `loaded > 0 && loaded < total`; when `total > 0 && loaded >= total`, remove the job (release if active) and pump. Paused jobs stay visible.
- Pump order: highest priority first; among paused jobs newest `pausedAt` first (LIFO); among queued jobs newest `queuedAt` first. Activate the winner, then call its `resume()` after activation. A paused job's resume is a signal; the operation may call `acquireModelDownload` again, which sees the same active job and returns immediately.
- Snapshot: `items` contains only `active` jobs with `visible` and all `paused` jobs; queued/fresh jobs are omitted. `progress = total > 0 ? Math.round((loaded / total) * 100) : 0`, clamped 0–100. Rebuild and cache the snapshot only when version changes; `getSnapshot()` returns the same object when nothing changed.
- `subscribe` notifies on every mutation (not only visible changes), because the snapshot version changes.
- Add a `signal` listener: if the caller's `signal` aborts, cancel the job (queued rejection or active cancel). Remove the listener when the job ends.

- [ ] **Step 5: Run the scheduler tests**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/model-download-core.test.mjs`

Expected: all tests pass.

---

### Task 2: Scheduler singleton, shared snapshot type, AI labels

**Files:**
- Create: `services/modelDownloadScheduler.ts`
- Modify: `types/index.ts`
- Modify: `lib/aiTools.ts`

**Interfaces:**
- Produces:
  - `services/modelDownloadScheduler.ts` exports `modelDownloadScheduler` (one `ModelDownloadScheduler`) and thin wrappers with the same names as the core methods.
  - `ModelDownloadStatus` in `types/index.ts`.
  - `AI_MODEL_DOWNLOAD_NAMES: Record<AiModelKey, string>`.
- Consumes: `ModelDownloadScheduler` from Task 1.

- [ ] **Step 1: Add the singleton**

Create `services/modelDownloadScheduler.ts`:

```ts
import { ModelDownloadScheduler } from '../utils/modelDownloadCore';

export const modelDownloadScheduler = new ModelDownloadScheduler();
```

Re-export the core types and bind wrappers:

```ts
export const acquireModelDownload = modelDownloadScheduler.acquireModelDownload.bind(modelDownloadScheduler);
export const promoteModelDownload = modelDownloadScheduler.promoteModelDownload.bind(modelDownloadScheduler);
export const reportModelDownloadProgress = modelDownloadScheduler.reportModelDownloadProgress.bind(modelDownloadScheduler);
export const releaseModelDownload = modelDownloadScheduler.releaseModelDownload.bind(modelDownloadScheduler);
export const cancelModelDownload = modelDownloadScheduler.cancelModelDownload.bind(modelDownloadScheduler);
export const cancelAllModelDownloads = modelDownloadScheduler.cancelAllModelDownloads.bind(modelDownloadScheduler);
export const getModelDownloadSnapshot = modelDownloadScheduler.getSnapshot.bind(modelDownloadScheduler);
export const subscribeModelDownloads = modelDownloadScheduler.subscribe.bind(modelDownloadScheduler);
```

Do not create the scheduler in a React module; workers/services import this file.

- [ ] **Step 2: Extend the shared type**

In `types/index.ts`, replace `ModelDownloadItem` with:

```ts
export type ModelDownloadStatus = 'queued' | 'active' | 'paused';

/** One model that is currently transferring, paused, or queued. */
export interface ModelDownloadItem {
  id: string;
  name: string;
  /** Download progress 0–100. */
  progress: number;
  /** Queued items are hidden by the snapshot; the Navbar renders active/paused. */
  status: ModelDownloadStatus;
}
```

In `utils/modelDownloadCore.ts`, import `type { ModelDownloadItem, ModelDownloadStatus } from '../types';` and use them. Keep the snapshot's `items` typed as `ModelDownloadItem[]`.

- [ ] **Step 3: Add AI labels**

In `lib/aiTools.ts`, add:

```ts
/** Navbar labels for every downloadable AI model, including helpers. */
export const AI_MODEL_DOWNLOAD_NAMES: Record<AiModelKey, string> = {
  objectRemover: 'Object Remover · Eren',
  faceEnhancer: 'Face Enhancer · Visage',
  photoColorizer: 'Photo Colorizer · Mjolnir',
  faceDetect: 'Face Detection',
};
```

- [ ] **Step 4: Verify types**

Run: `npx tsc --noEmit`

Expected: no errors from the new files. The existing `ModelDownloadItem` producers will fail until Task 10 adds `status`; if you want a clean intermediate state, add `status: 'active'` to the `AppProvider` rows in this task and leave the rest to Task 10.

---

### Task 3: Widen the partial store and add raw metadata

**Files:**
- Modify: `utils/modelParts.ts`
- Modify: `scripts/model-parts-writer.test.mjs`

**Interfaces:**
- Produces: `readStoredModelPartMeta(model: string): Promise<ModelPartMeta | null>`.
- Changes: every `model: AiModelKey` parameter/record in `utils/modelParts.ts` becomes `model: string`.

- [ ] **Step 1: Add the failing test**

In `scripts/model-parts-writer.test.mjs`, import `readStoredModelPartMeta` and add:

```js
test('reads raw metadata even when the URL no longer matches', async () => {
  const writer = await createModelPartWriter('bg:chopper', url, '"v1"', 8, null);
  assert.ok(writer);
  await writer.append(new Blob([bytes(4, 1)]));

  const raw = await readStoredModelPartMeta('bg:chopper');
  assert.ok(raw);
  assert.equal(raw.model, 'bg:chopper');
  assert.equal(raw.url, url);
  assert.equal(raw.persisted, 4);

  const typed = await readModelPartMeta('bg:chopper', `${url}?v=2`, 8);
  assert.equal(typed, null);
});

test('writer and reader accept namespaced string keys', async () => {
  const writer = await createModelPartWriter('upscaler:vitality', url, null, 4, null);
  assert.ok(writer);
  assert.equal(await writer.append(new Blob([bytes(4, 9)])), 'ok');
  const meta = await readModelPartMeta('upscaler:vitality', url, 4);
  assert.ok(meta);
  assert.equal(meta.model, 'upscaler:vitality');
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `npm run test:model-parts`

Expected: import/type failure for the new function or a runtime failure because the key type rejects namespaced strings (Node strips types, so expect the missing export).

- [ ] **Step 3: Widen the store**

In `utils/modelParts.ts`:

- Remove `import type { AiModelKey } from '@/lib/onnx/types';`.
- Change `ChunkRecord.model`, `readChunks`, `readModelPartMeta`, `createModelPartWriter`, `readModelPartBlob`, `deleteModelPart` to accept `string`.
- Remove the `as AiModelKey` cast in `pruneModelParts`.
- Add:

```ts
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
```

Do not change the database name, version, or stores. `readModelPartMeta` keeps URL/age/total/chunk validation.

- [ ] **Step 4: Run the partial-store tests**

Run: `npm run test:model-parts`

Expected: all existing tests plus the two new ones pass.

---

### Task 4: Resumable fetch helper and pause controller

**Files:**
- Create: `utils/downloadResumable.ts`
- Create: `scripts/download-resumable.test.mjs`

**Interfaces:**
- Produces:
  - `class DownloadPausedError extends Error { readonly modelId: string }`
  - `function isDownloadPaused(error: unknown): error is DownloadPausedError`
  - `class DownloadPauseController` with `pause()`, `resume()`, `reset()`, `get paused`, `createSignal(external?: AbortSignal)`, `throwIfPaused(modelId)`, `dispose()`.
  - `interface DownloadResumableOptions { model: string; url: string; expectedTotal: number; onProgress?: (loaded: number, total: number) => void; persist: boolean; pauseController?: DownloadPauseController; signal?: AbortSignal; fetchImpl?: typeof fetch; discardForeignPartial?: boolean }`
  - `function downloadResumable(options: DownloadResumableOptions): Promise<Blob>`
  - `function withModelLock<T>(model: string, fn: (locked: boolean) => Promise<T>): Promise<T>`
- Consumes: `utils/modelParts.ts` (`readStoredModelPartMeta`, `readModelPartMeta`, `createModelPartWriter`, `readModelPartBlob`, `deleteModelPart`), `utils/modelPartsCore.ts` helpers.

- [ ] **Step 1: Write the failing helper tests**

Create `scripts/download-resumable.test.mjs`:

```js
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DownloadPauseController,
  DownloadPausedError,
  downloadResumable,
  isDownloadPaused,
} from '../utils/downloadResumable.ts';
import {
  fakeIDBState,
  installFakeIndexedDB,
  resetFakeIndexedDB,
} from './fake-indexeddb.mjs';

installFakeIndexedDB();
const { readStoredModelPartMeta, readModelPartMeta } = await import('../utils/modelParts.ts');

const url = 'https://example.test/model.bin';

function responseFor(chunks, status = 200, headers = {}) {
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return new Response(stream, { status, headers });
}

beforeEach(() => resetFakeIndexedDB());

test('downloads without IndexedDB when persistence is off', async () => {
  const progress = [];
  const fetchImpl = async () =>
    responseFor([new Uint8Array([1, 2, 3, 4])], 200, { 'content-length': '4' });
  const blob = await downloadResumable({
    model: 'test',
    url,
    expectedTotal: 4,
    persist: false,
    onProgress: (loaded, total) => progress.push([loaded, total]),
    fetchImpl,
  });
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), new Uint8Array([1, 2, 3, 4]));
  assert.deepEqual(progress.at(-1), [4, 4]);
});

test('pause aborts the stream and throws DownloadPausedError', async () => {
  const controller = new DownloadPauseController();
  let push;
  const stream = new ReadableStream({
    start(c) {
      c.enqueue(new Uint8Array([1, 2]));
      push = c;
    },
  });
  const fetchImpl = async () => new Response(stream, { status: 200, headers: { 'content-length': '8' } });
  const pending = downloadResumable({
    model: 'test',
    url,
    expectedTotal: 8,
    persist: false,
    pauseController: controller,
    fetchImpl,
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.pause();
  await assert.rejects(pending, (error) => isDownloadPaused(error) && error.modelId === 'test');
  try { push.close(); } catch {}
});

test('resumes with a Range request from persisted bytes', async () => {
  const first = await downloadResumable({
    model: 'resume',
    url,
    expectedTotal: 8,
    persist: true,
    fetchImpl: async () => {
      const stream = new ReadableStream({
        start(c) {
          c.enqueue(new Uint8Array([1, 2, 3, 4]));
          c.error(new Error('dropped'));
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-length': '8' } });
    },
  }).catch((error) => error);
  assert.ok(first instanceof Error);
  const meta = await readStoredModelPartMeta('resume');
  assert.ok(meta);
  assert.equal(meta.persisted > 0, true);

  let rangeHeader = null;
  const second = await downloadResumable({
    model: 'resume',
    url,
    expectedTotal: 8,
    persist: true,
    fetchImpl: async (_url, init) => {
      rangeHeader = new Headers(init?.headers).get('range');
      return responseFor([new Uint8Array([5, 6, 7, 8])], 206, {
        'content-range': `bytes ${meta.persisted}-7/8`,
        'content-length': String(8 - meta.persisted),
      });
    },
  });
  assert.match(rangeHeader, /^bytes \d+-$/);
  assert.equal(new Uint8Array(await second.arrayBuffer()).byteLength, 8);
});

test('a 200 response to a range request restarts from zero', async () => {
  const first = await downloadResumable({
    model: 'restart',
    url,
    expectedTotal: 4,
    persist: true,
    fetchImpl: async () => {
      const stream = new ReadableStream({
        start(c) { c.enqueue(new Uint8Array([1, 2])); c.error(new Error('dropped')); },
      });
      return new Response(stream, { status: 200, headers: { 'content-length': '4' } });
    },
  }).catch(() => null);
  assert.equal(first, null);

  const second = await downloadResumable({
    model: 'restart',
    url,
    expectedTotal: 4,
    persist: true,
    fetchImpl: async () =>
      responseFor([new Uint8Array([9, 9, 9, 9])], 200, { 'content-length': '4' }),
  });
  assert.deepEqual(new Uint8Array(await second.arrayBuffer()), new Uint8Array([9, 9, 9, 9]));
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/download-resumable.test.mjs`

Expected: `ERR_MODULE_NOT_FOUND` for `utils/downloadResumable.ts`.

- [ ] **Step 3: Implement `DownloadPauseController`**

Requirements:

- `pause()` sets `paused = true` and aborts the current attempt controller with a `DOMException('Download paused.', 'AbortError')`.
- `resume()`/`reset()` clears the flag; a new attempt gets a fresh controller.
- `createSignal(external?)` creates an `AbortController`, stores it, and links the external signal manually (add an `abort` listener; remove it in `dispose()`). If the external signal is already aborted, abort immediately.
- `throwIfPaused(modelId)` throws `new DownloadPausedError(modelId)`.
- `dispose()` removes the external listener and clears the controller.

- [ ] **Step 4: Implement `downloadResumable`**

Port the proven AI worker algorithm (`workers/aiTool.worker.ts` `fetchModel` lines ~402–695) with these changes:

1. Read raw meta when `persist`:
   ```ts
   const raw = await readStoredModelPartMeta(model);
   let partial: ModelPartMeta | null = null;
   if (raw && isUsablePartial(raw, url, expectedTotal)) {
     partial = await readModelPartMeta(model, url, expectedTotal);
     if (!partial) await deleteModelPart(model); // chunks invalid
   } else if (raw && persist && (raw.url === url || discardForeignPartial)) {
     await deleteModelPart(model);
   }
   ```
2. If `partial` is complete, `readModelPartBlob`; on success report `(size, size)` and return it. On failure delete and continue from zero.
3. Report the starting progress (`partial?.persisted ?? 0`, `partial?.total || expectedTotal`) before the request.
4. Request headers: `Range: bytes=<persisted>-` and `If-Range: <etag>` when resuming.
5. Response handling identical to the AI worker: `416` clears and retries once; `200` to a range clears and restarts; `206` validates via `parseContentRange`/`isValidResumeRange` and restarts once on mismatch; other non-OK throws.
6. `total = rangeTotal ?? (headerTotal > 0 ? headerTotal : expectedTotal)`.
7. If `total <= 0`, read the whole body with pause checks, report `(size, size)`, and return without persistence (unknown length is not resumable).
8. Create the writer only when `persist && total > 0`. Use the existing batch/time/backpressure rules (`MODEL_PART_BATCH_BYTES`, `MODEL_PART_FLUSH_INTERVAL_MS`, `shouldFlushModelBatch`, `MODEL_PART_BACKPRESSURE_BYTES`). If the writer fails, set `persist = false` and keep streaming.
9. Before each `reader.read()`, call `pauseController?.throwIfPaused(model)` and check `signal?.aborted`. Race each `reader.read()` against an abort promise created from the controller/signal, because a mocked or non-fetch stream may not reject on abort by itself. After each read, check the pause flag and cancel the reader before throwing.
10. On any error: flush the writer (if any), then:
    - if the pause flag is set, throw `new DownloadPausedError(model)`;
    - if the external signal aborted, rethrow its reason;
    - if the writer observed an epoch change, throw the existing clear-download error;
    - otherwise rethrow.
11. On `done`: flush; verify `prefixBytes + suffixBytes === total`; read the prefix blob when resuming and concatenate; verify `blob.size === total`; report `(blob.size, blob.size)`; return the `Blob`.
12. Never write the Cache API and never delete the partial on success; the caller owns cache writes and deletion.

- [ ] **Step 5: Implement `withModelLock`**

Move the AI worker's `withModelLock` body unchanged, changing `model` to `string`. Use `(worker.navigator as any)?.locks` in the worker and `navigator.locks` on the page; prefer reading `globalThis.navigator`:

```ts
const locks = (globalThis.navigator as any)?.locks;
```

If unavailable, call `fn(false)`; never wait.

- [ ] **Step 6: Run the helper tests**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/download-resumable.test.mjs`

Expected: all tests pass. If the pause test hangs, confirm the controller aborts the fetch signal and the reader read rejects.

- [ ] **Step 7: Run the full new test script**

Run: `npm run test:model-downloads`

Expected: scheduler + helper tests pass.

---

### Task 5: AI worker resumable + pause protocol

**Files:**
- Modify: `workers/aiTool.worker.ts`
- Modify: `lib/onnx/types.ts`

**Interfaces:**
- Consumes: `downloadResumable`, `DownloadPauseController`, `isDownloadPaused`, `withModelLock`.
- Produces in `AiWorkerRequest`: `{ type: 'PAUSE_DOWNLOAD'; model: AiModelKey }`, `{ type: 'RESUME_DOWNLOAD'; model: AiModelKey }`, `{ type: 'CANCEL_DOWNLOAD'; model: AiModelKey }`.
- Produces in `AiWorkerResponse`: `{ type: 'PAUSED'; model: AiModelKey }`.

- [ ] **Step 1: Add the message types**

In `lib/onnx/types.ts`:

```ts
| { type: 'PAUSE_DOWNLOAD'; model: AiModelKey }
| { type: 'RESUME_DOWNLOAD'; model: AiModelKey }
| { type: 'CANCEL_DOWNLOAD'; model: AiModelKey }
```

and:

```ts
| { type: 'PAUSED'; model: AiModelKey }
```

- [ ] **Step 2: Replace `fetchModel`'s network loop**

Keep `readCachedModel`, `writeModelCache`, `postDownloadProgress`, and the cache-first checks. Replace the body from the partial check through assembly with:

```ts
const blob = await downloadResumable({
  model,
  url: target,
  expectedTotal: expectedBytes,
  persist: locked,
  pauseController,
  signal,
  discardForeignPartial: true,
  onProgress: (loaded, total) => postDownloadProgress(model, loaded, total),
});
```

Then cache the blob, delete the partial only when `locked && stored`, and return `new Uint8Array(await blob.arrayBuffer())`.

Keep the existing behavior:
- Read the cache before and after taking the Web Lock.
- Delete a stale partial when `persist` is locked and the raw meta is unusable.
- Keep the complete partial when the cache write fails.
- Never return a file whose assembled size differs from `total`; `downloadResumable` enforces this.

- [ ] **Step 3: Add per-model pause state**

At module scope:

```ts
interface ActiveAiDownload {
  controller: DownloadPauseController;
  downloading: boolean;
  pausedPosted: boolean;
}
const activeDownloads = new Map<AiModelKey, ActiveAiDownload>();
```

When `buildSessionEntry` starts (before ORT init), register a controller. In `fetchModel`, set `downloading = true` before the first network read and reset `pausedPosted`; in `finally`, set `downloading = false`. The controller is created before runtime initialization so a pause that arrives before the fetch is not lost.

`PAUSE_DOWNLOAD` handling (outside any per-model state machine):

```ts
const entry = activeDownloads.get(message.model);
if (!entry) {
  post({ type: 'PAUSED', model: message.model });
  return;
}
entry.controller.pause();
if (!entry.downloading && !entry.pausedPosted) {
  entry.pausedPosted = true;
  post({ type: 'PAUSED', model: message.model });
}
```

When the paused fetch unwinds, post `PAUSED` only if `!entry.pausedPosted`, then set it. Remove the map entry in `buildSessionEntry`'s `finally`.

`CANCEL_DOWNLOAD` disposes the controller, marks the entry cancelled, and deletes it without posting `PAUSED`; the service is already tearing the worker down or replacing the operation.

- [ ] **Step 4: Handle pause in all entry points**

Wrap `buildSessionEntry`, the fallback fetch at `fetchModel` line ~972, and any other model fetch so a `DownloadPausedError` is not reported as `ERROR`:

```ts
catch (error) {
  if (isDownloadPaused(error)) {
    post({ type: 'PAUSED', model });
    return; // do not build a session, do not post ERROR
  }
  throw error;
}
```

`RESUME_DOWNLOAD` clears the controller's pause flag so the re-posted `INIT` starts cleanly. The service re-posts `INIT`; do not try to continue the aborted fetch in place.

- [ ] **Step 5: Verify the worker compiles**

Run: `npx tsc --noEmit`

Expected: no errors in `workers/aiTool.worker.ts`. `downloadResumable` already links the pause controller to the fetch signal, so pass the per-model controller; only pass a caller `signal` when one exists (the fallback re-read has none).

---

### Task 6: AI service lease gating and priorities

**Files:**
- Modify: `services/aiToolService.ts`
- Modify: `hooks/useAiTool.ts`

**Interfaces:**
- `AiToolClient.init(options?: { forceWasm?: boolean; priority?: ModelDownloadPriority })`.
- `SharedWorkerPool` gets `postPauseDownload(model)`, `postResumeDownload(model)`.
- `prewarmAiTool` uses `background`; `run` uses `user`.

- [ ] **Step 1: Add the lease fields**

In `PersistentAiToolClient`:

```ts
private downloadJobId = `ai:${this.model}`;
private pendingPriority: ModelDownloadPriority = 'user';
private pauseResolve: (() => void) | null = null;
```

Import `AI_MODEL_DOWNLOAD_NAMES`, `acquireModelDownload`, `promoteModelDownload`, `releaseModelDownload`, `reportModelDownloadProgress`, and `type ModelDownloadPriority`.

- [ ] **Step 2: Gate `init` before `postInit`**

Change `init`:

- If an init is already pending and `options?.priority === 'user'`, call `promoteModelDownload(this.downloadJobId, 'user')`.
- Do not start the watchdog before the grant.
- Start a single `startInitAttempt()` and return `this.initPromise` immediately:

```ts
private async startInitAttempt(): Promise<void> {
  const priority = this.pendingPriority;
  try {
    await acquireModelDownload({
      id: this.downloadJobId,
      name: AI_MODEL_DOWNLOAD_NAMES[this.model],
      priority,
      pause: () =>
        new Promise<void>((resolve) => {
          this.pauseResolve = resolve;
          this.clearWatchdog();
          this.pool.postPauseDownload(this.model);
        }),
      resume: () => {
        // Keep the job's original priority. A real user run promotes it
        // through init()/promoteModelDownload instead.
        void this.startInitAttempt();
      },
      cancel: () => {
        this.pool.postCancelDownload(this.model);
      },
    });
    this.startWatchdog();
    const skipWebgpu = this.forceWasm || readSkipWebgpu(this.model);
    this.pool.postInit(this.model, this.forceWasm, skipWebgpu);
  } catch (error) {
    if (this.state.phase !== 'idle') this.failInit(errorMessage(error));
  }
}
```

Set `pendingPriority` from `options?.priority ?? 'user'` before starting. The `pause` promise resolves in `handleWorkerMessage` when `PAUSED` arrives.

- [ ] **Step 3: Forward progress and release on completion**

In `handleWorkerMessage`:

- `PROGRESS`: keep the existing state patch, then:
  ```ts
  reportModelDownloadProgress(this.downloadJobId, message.loaded, message.total);
  ```
- `PAUSED`: `this.clearWatchdog(); this.pauseResolve?.(); this.pauseResolve = null;` and keep the init promise pending.
- `READY`, `ERROR`, `DISPOSED`, `markEvicted`, `resetForClearedCache`, `dispose`: call `releaseModelDownload(this.downloadJobId)`.
- `ERROR` while paused/queued must not double-reject; guard with the existing init reject fields.
- `CAPABILITIES`/`STATUS` do not release.

The scheduler auto-releases on `report(total, total)`; explicit releases are idempotent.

- [ ] **Step 4: Add pool pause/resume posting**

In `SharedWorkerPool`:

```ts
public postPauseDownload(model: AiModelKey): void {
  this.worker?.postMessage({ type: 'PAUSE_DOWNLOAD', model } satisfies AiWorkerRequest);
}
public postResumeDownload(model: AiModelKey): void {
  this.worker?.postMessage({ type: 'RESUME_DOWNLOAD', model } satisfies AiWorkerRequest);
}
public postCancelDownload(model: AiModelKey): void {
  this.worker?.postMessage({ type: 'CANCEL_DOWNLOAD', model } satisfies AiWorkerRequest);
}
```

Add `{ type: 'CANCEL_DOWNLOAD'; model: AiModelKey }` to `AiWorkerRequest` and handle it in the worker by disposing the controller and deleting the map entry without posting `PAUSED`.

Call `postResumeDownload(this.model)` at the start of `startInitAttempt` so a re-posted `INIT` is not immediately paused.

- [ ] **Step 5: Update priorities**

- `PersistentAiToolClient.run` calls `this.init({ priority: 'user' })`.
- `useAiTool.prewarm` calls `client.init({ priority: 'background' })`.
- `prewarmAiTool` calls `getAiToolClient(model).init({ priority: 'background' })`.
- `useAiTool.init` (manual init button) uses `user`.

- [ ] **Step 6: Verify AI service types**

Run: `npx tsc --noEmit`

Expected: no errors. Check that `init` still returns the same pending promise across pause/resume and that no watchdog is running while queued.

---

### Task 7: BG worker resumable transfers and pause protocol

**Files:**
- Modify: `workers/bgRemover.worker.ts`

**Interfaces:**
- Consumes: `downloadResumable`, `DownloadPauseController`, `isDownloadPaused`.
- Produces worker messages:
  - `{ type: 'DOWNLOAD_REQUEST'; model: 'chopper' | 'diablo' }`
  - `{ type: 'PAUSED'; model: 'chopper' | 'diablo' }`
- Handles main-thread messages outside `messageQueue`: `PAUSE_DOWNLOAD`, `RESUME_DOWNLOAD`, `CANCEL_DOWNLOAD`, `DOWNLOAD_GRANT`.

- [ ] **Step 1: Add the pause controller and immediate message listener**

At module scope:

```ts
interface ActiveBgDownload {
  model: 'chopper' | 'diablo';
  controller: DownloadPauseController;
  downloading: boolean;
  pausedPosted: boolean;
}
let activeBgDownload: ActiveBgDownload | null = null;
```

The top-level listener becomes:

```ts
worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
  const data = event.data || {};
  if (data.type === 'PAUSE_DOWNLOAD') {
    activeBgDownload?.controller.pause();
    if (activeBgDownload && !activeBgDownload.downloading && !activeBgDownload.pausedPosted) {
      activeBgDownload.pausedPosted = true;
      post({ type: 'PAUSED', model: activeBgDownload.model });
    }
    return;
  }
  if (data.type === 'RESUME_DOWNLOAD') {
    activeBgDownload?.controller.resume();
    return;
  }
  if (data.type === 'CANCEL_DOWNLOAD') {
    activeBgDownload?.controller.dispose();
    activeBgDownload = null;
    return;
  }
  if (data.type === 'DOWNLOAD_GRANT') {
    downloadGrantResolvers.get(data.model)?.();
    downloadGrantResolvers.delete(data.model);
    return;
  }
  messageQueue = messageQueue
    .then(() => handleMessage(data))
    .catch((error) => {
      post({ type: 'ERROR', id: data.id ?? null, stage: 'worker', message: errorMessage(error) });
    });
});
```

Add `downloadRequest(model)` that posts `DOWNLOAD_REQUEST` and returns a promise resolved by `DOWNLOAD_GRANT`. The grant request must happen **after** the cache check and **before** the first network fetch.

- [ ] **Step 2: Replace the Chopper fetch path**

Inside `env.fetch` for weights:

- Keep the cache check and cached-response return exactly as today.
- After the cache miss and the initial 0% progress post:
  1. `await downloadRequest('chopper')`.
  2. Set `activeBgDownload = { model: 'chopper', controller, downloading: true, pausedPosted: false }`.
  3. Wrap the transfer in `withModelLock('bg:chopper', async (locked) => ...)` and call:
     ```ts
     const blob = await downloadResumable({
       model: 'bg:chopper',
       url: targetUrl,
       expectedTotal: 44 * 1024 * 1024,
       persist: locked,
       pauseController: controller,
       discardForeignPartial: locked,
       onProgress: (loaded, total) => {
         post({ type: 'PROGRESS', stage: 'model-download', progress: downloadPercent(loaded, total), loaded, total, isWeights: true, model: 'chopper', file: 'chopper.onnx' });
       },
     });
     ```
  4. Write the cache under `targetUrl` and `urlStr` (same as today). Delete `bg:chopper` only when `locked` and the cache write succeeded.
  5. Post the final 100% progress and return a `Response(blob, ...)`.
- On `DownloadPausedError`: post `PAUSED` once, clear `activeBgDownload`, and throw so the INIT/REMOVE handler unwinds the queue; the service re-posts after resume. Do not post `ERROR`.
- On other errors: clear state and rethrow (the existing queue catch posts `ERROR`).

Use `downloadPercent` from `utils/modelPartsCore.ts` for the progress value, capped at 99 until completion.

- [ ] **Step 3: Replace the Diablo fetch path**

In `getDiabloModelSource`:

- Keep the Cache API lookup and cached return.
- Reorder candidates so the URL of an existing raw partial is first:
  ```ts
  const raw = await readStoredModelPartMeta('bg:diablo');
  const candidates = [targetUrl, fallbackUrl].filter(Boolean);
  if (raw?.url && candidates.includes(raw.url)) {
    candidates.sort((a, b) => (a === raw.url ? -1 : b === raw.url ? 1 : 0));
  }
  ```
- For each candidate:
  1. `await downloadRequest('diablo')` once before the first network fetch (not per candidate).
  2. Set `activeBgDownload` and wrap the candidate loop in `withModelLock('bg:diablo', async (locked) => ...)`, calling `downloadResumable` with `model: 'bg:diablo'`, the candidate URL, `expectedTotal: 200 * 1024 * 1024`, `persist: locked`, `discardForeignPartial: false`, and the diablo progress post.
  3. On `DownloadPausedError` or an aborted signal: post `PAUSED` once and rethrow; never try the fallback URL for a pause.
  4. On a normal network/HTTP error: try the next candidate; keep the partial for the failed URL so the next attempt can resume it.
- After the blob: cache under the successful URL, delete `bg:diablo` only when `locked` and the cache write succeeded, return the `Uint8Array`.
- Progress messages keep `model: 'diablo'`, `file: 'Diablo.onnx'`, `isWeights: true`, and `loaded`/`total`.

- [ ] **Step 4: Ensure pause unwinds cleanly**

In `handleMessage` (the INIT and REMOVE_BG branches), catch `DownloadPausedError` before the generic error path:

```ts
catch (error) {
  if (isDownloadPaused(error)) {
    post({ type: 'PAUSED', model: activeBgDownload?.model ?? 'chopper' });
    return;
  }
  throw error;
}
```

Clear `activeBgDownload` in a `finally`. The serialized `messageQueue` must be free when the handler returns.

- [ ] **Step 5: Verify the worker compiles**

Run: `npx tsc --noEmit`

Expected: no errors in `workers/bgRemover.worker.ts`.

---

### Task 8: BG service jobs and operation replay

**Files:**
- Modify: `services/bgRemoverService.ts`

**Interfaces:**
- Consumes: scheduler singleton, `ModelDownloadPriority`.
- Produces internal `pendingOperations` map and `downloadJobs` map keyed by `'bg:chopper' | 'bg:diablo'`.

- [ ] **Step 1: Add pending-operation and job state**

```ts
type BgDownloadJobId = 'bg:chopper' | 'bg:diablo';
interface PendingBgOperation {
  type: 'INIT' | 'REMOVE_BG';
  model: BgModelKey;
  priority: ModelDownloadPriority;
  payload: Record<string, unknown>;
}
private pendingOperations = new Map<string, PendingBgOperation>();
private activeDownloadJobs = new Map<BgDownloadJobId, ModelDownloadPriority>();
private pauseResolvers = new Map<BgDownloadJobId, () => void>();
```

Register the operation before posting `INIT`/`REMOVE_BG`:
- `INIT` key `'init'`.
- `REMOVE_BG` key the job `id`.

- [ ] **Step 2: Handle `DOWNLOAD_REQUEST`**

On the worker message, before the PROGRESS branch:

```ts
if (msg.type === 'DOWNLOAD_REQUEST') {
  const model: BgModelKey = msg.model === 'diablo' ? 'diablo' : 'chopper';
  void this.grantDownload(model);
  return;
}
```

`grantDownload(model)`:

```ts
const id: BgDownloadJobId = `bg:${model}`;
const priority = this.currentPriorityFor(model);
try {
  await acquireModelDownload({
    id,
    name: model === 'diablo' ? 'Diablo · BG remover (premium)' : 'Chopper · BG remover',
    priority,
    pause: () => new Promise<void>((resolve) => {
      this.pauseResolvers.set(id, resolve);
      this.worker?.postMessage({ type: 'PAUSE_DOWNLOAD', model });
    }),
    resume: () => { this.repostOperationFor(model); },
    cancel: () => { this.worker?.postMessage({ type: 'CANCEL_DOWNLOAD', model }); },
  });
  this.worker?.postMessage({ type: 'DOWNLOAD_GRANT', model });
} catch (error) {
  // Cancelled while queued: let the operation unwind.
  this.worker?.postMessage({ type: 'CANCEL_DOWNLOAD', model });
}
```

Deduplicate by id: if a grant is already in flight for the same model, reuse it.

- [ ] **Step 3: Forward progress and release**

In the `PROGRESS` branch, when `msg.isWeights && msg.model`:

```ts
reportModelDownloadProgress(
  `bg:${msg.model}`,
  Number(msg.loaded) || 0,
  Number(msg.total) || 0
);
```

On `READY`, `DONE`, and `ERROR`, call `releaseModelDownload('bg:' + model)` for the affected model. On `PAUSED`:

```ts
const id: BgDownloadJobId = `bg:${msg.model}`;
this.pauseResolvers.get(id)?.();
this.pauseResolvers.delete(id);
```

Do not reject `initPromise` or the job resolver; leave the public promise pending.

- [ ] **Step 4: Replay after resume**

`repostOperationFor(model)` finds the pending operation and **re-posts the stored message directly**; do not call public `init()` again, because the public `initPromise` is still pending across the pause and would return without posting:
- `INIT` → call a private `postInit(payload)` that posts the stored `INIT` message. Keep the existing `initPromise` and `resolveInit` untouched.
- `REMOVE_BG` → re-post the same `REMOVE_BG` payload with the same job id.
- If no pending operation exists, `cancelModelDownload('bg:' + model)` and return.

The re-posted operation must run the acquisition again before posting; `acquireModelDownload` sees the same id and activates it. The public `initPromise` resolves on `READY` (or the existing error path), exactly once, whether or not the attempt was paused in between. Do **not** set `initPromise = null` on `PAUSED`.

- [ ] **Step 5: Cancel on reset, switch, unload, recycle, and WASM restart**

In `reset`, `switchModel`, `unloadModel`, `recycleIdleWorker`, and `restartWithWasm`:
- `cancelModelDownload('bg:chopper')` and `cancelModelDownload('bg:diablo')`.
- Clear `pendingOperations`, `pauseResolvers`, and `activeDownloadJobs`.
- Keep the existing worker termination and state reset behavior.

- [ ] **Step 6: Add priorities**

Change `init` to `init(onEngineReport?: EngineSubscriber, priority: ModelDownloadPriority = 'page')` and record the priority on the pending INIT. `removeBackground` uses `'user'`. Route preloads keep the default `page`. If a pending INIT is background/page and a `removeBackground` arrives for the same model, call `promoteModelDownload('bg:' + model, 'user')` instead of acquiring twice.

- [ ] **Step 7: Verify BG service types**

Run: `npx tsc --noEmit`

Expected: no errors. Check that cached models never send `DOWNLOAD_REQUEST` (the cache return happens before the request), so no scheduler row flashes.

---

### Task 9: Upscaler scheduler integration

**Files:**
- Modify: `utils/upscaler/inference.ts`
- Modify: `hooks/useLiteRT.ts`

**Interfaces:**
- `modelBytes(path: string, key: ModelKey, priority: ModelDownloadPriority, onProgress?: ModelLoadProgress, signal?: AbortSignal)`.
- `createSession(runtime, key, preferred?, onProgress?, signal?, priority: ModelDownloadPriority = 'user')`.
- Module-level in-flight map keyed by `ModelKey`.
- Module-level resume waiters keyed by scheduler id.

- [ ] **Step 1: Add the in-flight map and pause loop**

At module scope:

```ts
const inFlightModelBytes = new Map<ModelKey, Promise<Uint8Array>>();
const resumeWaiters = new Map<string, { resolve: () => void; reject: (error: Error) => void }>();
```

`modelBytes` acquires or reuses the in-flight promise:

```ts
const existing = inFlightModelBytes.get(key);
if (existing) {
  promoteModelDownload(`upscaler:${key}`, priority);
  return existing;
}
const promise = loadModelBytes(path, key, priority, onProgress, signal).finally(() => {
  if (inFlightModelBytes.get(key) === promise) inFlightModelBytes.delete(key);
});
inFlightModelBytes.set(key, promise);
return promise;
```

`loadModelBytes` loops. The lease must survive a pause: the scheduler already moved the job to its paused list, so releasing it in the catch would delete the paused job and the resume signal would never arrive.

```ts
const jobId = `upscaler:${key}`;
const controller = new DownloadPauseController();
let resumePause: (() => void) | null = null;
for (;;) {
  let lease;
  try {
    lease = await acquireModelDownload({
      id: jobId,
      name: MODELS[key].name,
      priority,
      pause: () => new Promise<void>((resolve) => {
        resumePause = resolve;
        controller.pause();
      }),
      resume: () => {
        resumeWaiters.get(jobId)?.resolve();
        resumeWaiters.delete(jobId);
      },
      cancel: () => {
        controller.dispose();
        resumeWaiters.get(jobId)?.reject(new DOMException('Download cancelled.', 'AbortError'));
        resumeWaiters.delete(jobId);
      },
    });
  } catch (error) {
    throw error;
  }
  try {
    const bytes = await downloadFromCandidates(urls, key, controller, onProgress, signal);
    lease.release();
    return bytes;
  } catch (error) {
    if (!isDownloadPaused(error)) {
      lease.release();
      if (signal?.aborted) cancelModelDownload(jobId);
      throw error;
    }
    // The helper has flushed by now; let the scheduler grant the preempting job.
    resumePause?.();
    resumePause = null;
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        resumeWaiters.delete(jobId);
        cancelModelDownload(jobId);
        reject(signal?.reason ?? new DOMException('Cancelled.', 'AbortError'));
      };
      resumeWaiters.set(jobId, {
        resolve: () => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        },
        reject,
      });
      signal?.addEventListener('abort', onAbort, { once: true });
    });
    // acquireModelDownload returns the already-active lease when the
    // scheduler resumed this same id.
  }
}
```

`downloadFromCandidates`:
- Wraps the candidate loop in `withModelLock('upscaler:' + key, async (locked) => ...)`.
- Reads `readStoredModelPartMeta('upscaler:' + key)` and moves its URL to the front when present.
- Iterates candidates, calls `downloadResumable` with `persist: locked`, `expectedTotal: 0`, `discardForeignPartial: false`.
- Reports progress to `onProgress` (`Math.round((loaded / total) * 100)` when total > 0).
- On `DownloadPausedError`, rethrows immediately (do not try the next URL).
- On a normal error, tries the next candidate.
- After the blob, writes `cache.put(url, new Response(blob))` when `blob.size > 100_000`, deletes `upscaler:<key>` only when `locked` and the put succeeded, reports 100, and returns `new Uint8Array(await blob.arrayBuffer())`.

Keep the existing cache-first loop before any acquisition.

- [ ] **Step 2: Keep the fallback re-read safe**

At the `fallbackToMainThread` call (`modelBytes(MODELS[key].file)` line ~251), pass `key`, a priority, and no signal:

```ts
const mainBytes = await modelBytes(MODELS[key].file, key, 'user');
```

This normally hits the Cache API; if it must fetch, it goes through the scheduler.

- [ ] **Step 3: Pass priority from the hook**

In `hooks/useLiteRT.ts`, pass `background ? 'background' : 'user'` as the sixth argument to `createSession`:

```ts
const session = await createSession(
  runtimeRef.current,
  key,
  undefined,
  showProgressUI ? setModelProgress : undefined,
  controller.signal,
  background ? 'background' : 'user'
);
```

`createSession` passes the priority to `modelBytes`.

- [ ] **Step 4: Verify upscaler types and build**

Run: `npx tsc --noEmit`

Expected: no errors. Confirm `createSession` still compiles after a pause (the loop returns the resumed bytes once).

---

### Task 10: Navbar, locales, provider wiring, and cache clear

**Files:**
- Modify: `components/AppProvider.tsx`
- Modify: `components/ModelDownloadIndicator.tsx`
- Modify: `locales/en.json`, `es.json`, `fr.json`, `hi.json`, `ja.json`, `ko.json`, `pt.json`, `ru.json`, `zh.json`

**Interfaces:**
- Consumes: `useSyncExternalStore`, `subscribeModelDownloads`, `getModelDownloadSnapshot`, `cancelAllModelDownloads`.

- [ ] **Step 1: Replace the ad-hoc download list**

In `components/AppProvider.tsx`:

- Add `useSyncExternalStore` to the existing React import and import the scheduler bindings:
  ```ts
  import {
    cancelAllModelDownloads,
    getModelDownloadSnapshot,
    subscribeModelDownloads,
  } from '../services/modelDownloadScheduler';
  ```
- Replace the `modelDownloads` `useMemo` block (lines ~776–798) with:

```ts
const modelDownloadSnapshot = useSyncExternalStore(
  subscribeModelDownloads,
  getModelDownloadSnapshot,
  getModelDownloadSnapshot
);
const modelDownloads = modelDownloadSnapshot.items;
```

Keep `setActiveUpscalerModel`; it still labels the active model state, but the badge now uses scheduler names. If `tsc` reports now-unused locals/imports from the removed memo (for example `ModelDownloadItem`, `modelPrefetching`, or `bgDownloadActive`), remove only those that are genuinely unused elsewhere.

- [ ] **Step 2: Cancel jobs on both clear paths**

At the start of `handleClearModelCache` and inside `subscribeToModelCacheCleared`, before `bgRemoverService.reset()` / `resetAiToolClients()`:

```ts
cancelAllModelDownloads();
```

This must run before `clearDownloadedModelCaches()` and before terminating workers so in-flight fetches stop instead of repopulating the cache.

- [ ] **Step 3: Render paused rows**

In `components/ModelDownloadIndicator.tsx`, replace the percentage span with:

```tsx
<span className="shrink-0 font-mono text-[10px] font-bold text-[#00FF85]">
  {item.status === 'paused'
    ? `${t.modelLoading?.paused || 'Paused'} · ${item.progress}%`
    : `${item.progress}%`}
</span>
```

Optionally dim the row when paused (`opacity-70`) and keep the progress bar at the saved width.

- [ ] **Step 4: Add the locale key**

Add `"paused": "Paused"` inside `modelLoading` in `locales/en.json`. Use the natural translation in each other locale:

- es: `"En pausa"`
- fr: `"En pause"`
- hi: `"रोका गया"`
- ja: `"一時停止"`
- ko: `"일시 중지됨"`
- pt: `"Pausado"`
- ru: `"Приостановлено"`
- zh: `"已暂停"`

The key must exist in all nine files because `DICTIONARIES` is typed as `Record<string, typeof en>`.

- [ ] **Step 5: Verify the provider compiles**

Run: `npx tsc --noEmit`

Expected: no errors. Check that `modelDownloads` is still in the context value and passed to both Navbar instances.

---

### Task 11: Final verification

**Files:** none (verification only).

- [ ] **Step 1: Type check**

Run: `npx tsc --noEmit`

Expected: exit 0.

- [ ] **Step 2: Production build**

Run: `CI=1 npm run build`

Expected: exit 0, no worker bundling errors.

- [ ] **Step 3: Unit tests**

Run:

```bash
npm run test:model-parts
npm run test:model-downloads
```

Expected: all tests pass, including scheduler priority/LIFO, pause-controller abort, resume Range, and the existing writer regressions.

- [ ] **Step 4: Whitespace and conflict check**

Run: `git diff --check`

Expected: no output.

- [ ] **Step 5: Manual runtime verification**

1. Throttle the network in DevTools to a slow profile and start a BG Remover download (Chopper). Confirm the Navbar row appears with progress.
2. While it runs, trigger an AI tool that needs a model. Confirm the BG row shows `Paused · N%`, the AI model downloads first, then the BG row resumes and its network request starts at the saved byte (`206` with `Content-Range`).
3. Repeat with the Upscaler and Diablo. Reload mid-download and confirm the resumed percentage is the persisted one, not 0.
4. Confirm a cached model (second visit) never flashes a Navbar row.
5. Confirm inference or compilation already in progress is not interrupted by a preemption.
6. Clear downloaded models during a download. Confirm no partial records remain in `pixelify-model-parts` and no transfer restarts.
7. Start two downloads for the same model (e.g., hover prewarm then click). Confirm one row and one network transfer; the later `user` action promotes the existing job.
8. Pause a download and switch tabs/workspaces. Confirm a paused row stays visible and its partial survives; returning to the tool resumes from the saved byte.

## Notes for the implementer

- The BG worker's `messageQueue` is the deadlock hazard. Pause messages must be handled in the top-level listener, and the download handler must throw out of the queue after flushing. Do not `await` a resume inside a handler.
- The AI service keeps `initPromise` pending across a pause. Never reject it on `PAUSED`; resolve it on `READY` or reject it on `ERROR`.
- Do not hold a lease while a session compiles. Release on `report(total, total)` or `READY`, whichever comes first.
- `downloadResumable` must not touch the Cache API. Cache-first, cache-write, and partial deletion stay in the callers so the existing cache names and fallback behavior are unchanged.
- The partial store's `persisted` count is the only trustworthy resume offset. Never resume from in-memory received bytes.
- If a write fails on a resumed download, keep the existing prefix and finish the current range; if the prefix cannot be read, delete and restart from zero.
