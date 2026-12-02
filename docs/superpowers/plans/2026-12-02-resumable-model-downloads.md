# Resumable Model Downloads Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist AI model download bytes in IndexedDB and resume with an HTTP Range request after a dropped connection, tab close, or later visit, without slowing normal downloads or leaving partial records behind.

**Architecture:** The AI worker keeps its existing cache-first path and `onnx-models` Cache API write. A new `utils/modelParts.ts` IndexedDB layer stores 8 MiB Blob batches plus metadata while the response streams; a resume sends one `Range` + `If-Range` GET, validates `206`/`Content-Range`, appends the suffix, assembles prefix + suffix, then deletes the partial only after the model is cached. A clear-generation record makes cache clearing wipe partials across tabs without deleting the database. Web Locks use `ifAvailable`, never waiting, so the existing init watchdog is untouched.

**Tech Stack:** Next.js 14, TypeScript, Web Worker, IndexedDB, Cache API, Web Locks, Node 26 built-in test runner for pure helpers.

**Spec:** `docs/superpowers/specs/2026-12-02-resumable-model-downloads-design.md`

## Global Constraints

- **Do not run `git commit`.** The working tree already contains pre-existing user changes. Every task ends with verification, not a commit.
- Keep the four model URLs exactly as registered in `lib/aiTools.ts`; never use `blob/main`.
- Completed models still land in the `onnx-models` Cache API; do not change cache lookup, service-worker bypass, or the Upscaler/BG Remover/Diablo paths.
- Partial store: IndexedDB `pixelify-model-parts`, version 1, stores `meta` (keyPath `model`), `chunks` (keyPath `['model','seq']`, index `byModel`), and `control` (keyPath `key`).
- Batch size **8 MiB** (`8 * 1024 * 1024`); backpressure threshold **32 MiB** (`32 * 1024 * 1024`); stale partial age **7 days**.
- IDB batch transactions use `durability: 'relaxed'` where supported.
- No new download UI. The existing overlay and thumbnail continue to render `state.progress`.
- If IndexedDB, Web Locks, or storage quota fails, fall back to the current in-memory download; never produce a file with a missing prefix.
- Do not add an ESLint config. `npm run lint` prompts for setup and is unusable in this repo.
- Node 26 runs TypeScript test imports directly; no test dependency is added.

## Review Focus

1. **Drop mid-stream, reload, resume.** A drop after several persisted batches must resume from `persisted`, not `received`, and must not restart at byte 0.
2. **Remote file changed / bad ETag.** A `200` response to a range request, a mismatched `Content-Range`, or a `416` must discard the partial and restart cleanly, never append bytes from two versions.
3. **Clear while another tab downloads.** Clearing must leave no partial record in any tab and must not hang on an open IndexedDB connection.
4. **IDB failure during a resumed download.** The prefix already in IDB is real data; a quota/write error must keep it and finish the range, or restart from zero if it is unreadable. It must never assemble a file missing the prefix.
5. **Two tabs, same model.** A second tab must not interleave chunks, and must not wait on a lock long enough for the 25-second init watchdog to terminate its worker.

---

### Task 1: Pure partial and range helpers

**Files:**
- Create: `utils/modelPartsCore.ts`
- Create: `scripts/model-parts-core.test.mjs`
- Modify: `package.json` (add `test:model-parts` script)

**Interfaces:**
- Produces:
  - `interface ModelPartMeta { model: string; url: string; etag: string | null; total: number; persisted: number; nextSeq: number; updatedAt: number }`
  - `MODEL_PARTS_MAX_AGE_MS: number` = `7 * 24 * 60 * 60 * 1000`
  - `isUsablePartial(meta: ModelPartMeta | null | undefined, url: string, expectedTotal: number, now?: number, maxAgeMs?: number): meta is ModelPartMeta`
  - `parseContentRange(header: string | null): { start: number; end: number; total: number } | null`
  - `isValidResumeRange(meta: ModelPartMeta, range: { start: number; end: number; total: number } | null): boolean`
  - `isPartialComplete(meta: ModelPartMeta): boolean`
  - `downloadPercent(loaded: number, total: number): number`

- [ ] **Step 1: Add the test script**

Add to `package.json` scripts:

```json
"test:model-parts": "node --test scripts/model-parts-core.test.mjs"
```

- [ ] **Step 2: Write the failing test file**

Create `scripts/model-parts-core.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_PARTS_MAX_AGE_MS,
  downloadPercent,
  isPartialComplete,
  isUsablePartial,
  isValidResumeRange,
  parseContentRange,
} from '../utils/modelPartsCore.ts';

const now = 1_800_000_000_000;
const url = 'https://huggingface.co/Joker5800/pixelify/resolve/main/Eren.onnx';
const partial = {
  model: 'objectRemover',
  url,
  etag: '"abc"',
  total: 100,
  persisted: 40,
  nextSeq: 5,
  updatedAt: now - 1_000,
};

test('accepts a matching fresh partial', () => {
  assert.equal(isUsablePartial(partial, url, 100, now), true);
});

test('rejects a partial for another URL', () => {
  assert.equal(isUsablePartial(partial, `${url}?v=2`, 100, now), false);
});

test('rejects a stale partial', () => {
  assert.equal(
    isUsablePartial(partial, url, 100, now + MODEL_PARTS_MAX_AGE_MS + 1),
    false
  );
});

test('rejects persisted bytes beyond the total', () => {
  assert.equal(isUsablePartial({ ...partial, persisted: 101 }, url, 100, now), false);
});

test('rejects a total that does not match the registry', () => {
  assert.equal(isUsablePartial(partial, url, 101, now), false);
});

test('parses a valid Content-Range', () => {
  assert.deepEqual(parseContentRange('bytes 40-99/100'), {
    start: 40,
    end: 99,
    total: 100,
  });
});

test('rejects a malformed Content-Range', () => {
  assert.equal(parseContentRange('bytes 40-99/*'), null);
  assert.equal(parseContentRange('bytes 99-40/100'), null);
  assert.equal(parseContentRange(null), null);
});

test('accepts a range that starts at the persisted byte', () => {
  assert.equal(
    isValidResumeRange(partial, { start: 40, end: 99, total: 100 }),
    true
  );
});

test('rejects a range that starts elsewhere', () => {
  assert.equal(
    isValidResumeRange(partial, { start: 39, end: 99, total: 100 }),
    false
  );
  assert.equal(
    isValidResumeRange(partial, { start: 40, end: 99, total: 101 }),
    false
  );
});

test('detects a complete partial', () => {
  assert.equal(isPartialComplete({ ...partial, persisted: 100, nextSeq: 13 }), true);
  assert.equal(isPartialComplete(partial), false);
});

test('clamps download percentages', () => {
  assert.equal(downloadPercent(50, 100), 50);
  assert.equal(downloadPercent(-1, 100), 0);
  assert.equal(downloadPercent(200, 100), 100);
  assert.equal(downloadPercent(50, 0), 0);
});
```

- [ ] **Step 3: Run the test and verify it fails**

Run: `npm run test:model-parts`

Expected: FAIL because `utils/modelPartsCore.ts` does not exist.

- [ ] **Step 4: Implement `utils/modelPartsCore.ts`**

Implement the exported values with these exact conditions:

- `isUsablePartial` returns true only when: `meta` is present; `meta.url === url`; `meta.total > 0`; `expectedTotal <= 0 || meta.total === expectedTotal`; `Number.isInteger(meta.persisted)` and `meta.persisted > 0` and `meta.persisted <= meta.total`; `Number.isInteger(meta.nextSeq)` and `meta.nextSeq >= 0`; `Number.isFinite(meta.updatedAt)` and `now - meta.updatedAt <= maxAgeMs`.
- `parseContentRange` accepts only `/^bytes\s+(\d+)-(\d+)\/(\d+)$/` after trimming, with integers satisfying `start >= 0`, `end >= start`, and `total > end`; otherwise `null`.
- `isValidResumeRange` is true only when `range` is present, `range.start === meta.persisted`, and `range.total === meta.total`.
- `isPartialComplete` is true only when `meta.total > 0 && meta.persisted === meta.total`.
- `downloadPercent` returns `0` for non-finite or non-positive totals; otherwise `Math.min(100, Math.max(0, Math.round((loaded / total) * 100)))`.

- [ ] **Step 5: Run the tests and verify they pass**

Run: `npm run test:model-parts`

Expected: all tests pass, exit 0.

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`

Expected: no output, exit 0.

---

### Task 2: IndexedDB partial store

**Files:**
- Create: `utils/modelParts.ts`

**Interfaces:**
- Consumes: `ModelPartMeta`, `MODEL_PARTS_MAX_AGE_MS`, `isUsablePartial` from Task 1.
- Produces:
  - `type ModelPartAppendResult = 'ok' | 'epoch-changed' | 'error'`
  - `interface ModelPartWriter { append(blob: Blob): Promise<ModelPartAppendResult>; flush(): Promise<boolean>; readonly persistedBytes: number; readonly pendingBytes: number; readonly epochChanged: boolean; readonly failed: boolean }`
  - `interface ModelPartResume { persisted: number; nextSeq: number }`
  - `readModelPartMeta(model: AiModelKey, url: string, expectedTotal: number, now?: number): Promise<ModelPartMeta | null>`
  - `createModelPartWriter(model: AiModelKey, url: string, etag: string | null, total: number, resume: ModelPartResume | null): Promise<ModelPartWriter | null>`
  - `readModelPartBlob(model: AiModelKey, meta: ModelPartMeta): Promise<Blob | null>`
  - `deleteModelPart(model: AiModelKey): Promise<void>`
  - `clearModelParts(): Promise<void>`
  - `pruneModelParts(maxAgeMs?: number): Promise<void>`

The repository has no browser IndexedDB test runner. This task's automated gate is `tsc` plus static checks; the runtime behavior is covered by the Task 5 checklist.

**Store contract:**
- Database `pixelify-model-parts`, version 1.
- `meta` keyPath `model`; `chunks` keyPath `['model','seq']` with index `byModel` on `model`; `control` keyPath `key` with initial record `{ key: 'epoch', value: '0' }`.
- Every `append` transaction reads the `control` epoch inside the same transaction. A mismatch aborts and returns `'epoch-changed'`.
- A batch write puts the chunk and updates `persisted`/`nextSeq`/`updatedAt` in the same transaction.
- `readModelPartMeta` verifies chunks are contiguous from `seq` 0 through `nextSeq - 1` and their Blob sizes sum to `persisted`; otherwise return `null`.
- `readModelPartBlob` reads only the first `meta.nextSeq` chunks (ignore any newer suffix chunks) and returns `null` unless their sizes sum to `meta.persisted`.
- All functions resolve safely (`null`/void) when `indexedDB` is unavailable; never reference `window` at module scope.

- [ ] **Step 1: Implement the database opener and epoch helpers**

Use a module-level `dbPromise` that is cleared on open failure so a later attempt can retry. In `onupgradeneeded`, create any missing stores and put `{ key: 'epoch', value: '0' }` only when the `control` store is newly created (do not reset an existing epoch on a future version upgrade). Set `db.onversionchange = () => db.close()`.

- [ ] **Step 2: Implement `readModelPartMeta`**

Read the meta record and validate it with `isUsablePartial(meta, url, expectedTotal, now)`. Then open a cursor on the `byModel` index and verify contiguous sequence numbers and the byte sum. Return the meta only if both checks pass.

- [ ] **Step 3: Implement `createModelPartWriter`**

Capture the current epoch. Initialize `persisted`/`nextSeq` from `resume` or zero. `append` must:

1. Return `'error'` immediately if disabled or `blob.size <= 0`.
2. Increment `pendingBytes` immediately.
3. Queue on a serialized chain.
4. Start a `readwrite` transaction over `meta`, `chunks`, and `control` with `{ durability: 'relaxed' }`. If the three-argument call throws because `durability` is unsupported, retry the same transaction with the two-argument form.
5. Read the epoch; if missing or different, abort, set `epochChanged = true` and `disabled = true`, and return `'epoch-changed'`.
6. Put `{ model, seq, blob }` and put the updated meta; await transaction completion.
7. On any error, set `failed = true` and `disabled = true`, abort the transaction, and return `'error'`.
8. Decrement `pendingBytes` when the operation settles.

`flush()` awaits the chain and returns `!failed && !epochChanged`. Getters expose `persistedBytes`, `pendingBytes`, `epochChanged`, and `failed`.

- [ ] **Step 4: Implement assembly, deletion, clear, and prune**

- `readModelPartBlob`: read chunks in `seq` order, concatenate, verify the total, return the Blob.
- `deleteModelPart`: delete the meta and all chunks for that model in one transaction.
- `clearModelParts`: in one transaction, clear `meta` and `chunks`, then put a new epoch value such as ``` `${Date.now()}-${Math.random()}` ```. Do not call `indexedDB.deleteDatabase`.
- `pruneModelParts`: read all meta records, and for each older than `maxAgeMs` (default `MODEL_PARTS_MAX_AGE_MS`) call `deleteModelPart`. Best-effort; ignore individual failures.

- [ ] **Step 5: Type-check**

Run: `npx tsc --noEmit`

Expected: no output, exit 0.

- [ ] **Step 6: Static verification**

Run:

```bash
grep -n "pixelify-model-parts\|byModel\|epoch-changed\|durability" utils/modelParts.ts
```

Expected: matches for the database name, index, epoch result, and relaxed durability.

---

### Task 3: Resume-aware worker download

**Files:**
- Modify: `workers/aiTool.worker.ts` (`fetchModel`, module imports, new private helpers)

**Interfaces:**
- Consumes: `readModelPartMeta`, `createModelPartWriter`, `readModelPartBlob`, `deleteModelPart`; `parseContentRange`, `isValidResumeRange`, `isPartialComplete`, `downloadPercent`.
- Produces: no new public exports; `fetchModel(url, model, expectedBytes)` keeps its signature.

**Constants:**
- `MODEL_PART_BATCH_BYTES = 8 * 1024 * 1024`
- `MODEL_PART_BACKPRESSURE_BYTES = 32 * 1024 * 1024`

**Helpers to add:**
- `readCachedModel(cache: Cache | null, target: string, model: AiModelKey): Promise<Uint8Array | null>` — the current cache lookup and 100% progress report.
- `writeModelCache(cache: Cache | null, target: string, blob: Blob): Promise<boolean>` — `cache.put` with `content-type`/`content-length`; return `true` on success, `false` on failure.
- `postDownloadProgress(model: AiModelKey, loaded: number, total: number): void` — posts the existing `PROGRESS` shape with `downloadPercent`, capped at 99 during streaming.
- `withModelLock<T>(model: AiModelKey, fn: (locked: boolean) => Promise<T>): Promise<T>` — feature-detect `navigator.locks`; call `request('pixelify-model:' + model, { ifAvailable: true }, (lock) => fn(lock !== null))`; on unavailable/throw, call `fn(false)`.

- [ ] **Step 1: Add imports and constants**

Import the Task 2 store functions and Task 1 helpers. Add the two batch constants. Do not import `window` or DOM-only code.

- [ ] **Step 2: Add the four helpers**

Keep the existing cache behavior: a cached response must be larger than 1024 bytes and must report `100` with `loaded = total = buffer.byteLength`. `writeModelCache` must not throw.

- [ ] **Step 3: Rewrite `fetchModel` around the lock**

The flow is:

1. Open `onnx-models` as today and try `readCachedModel`.
2. Wrap the rest in `withModelLock(model, async (locked) => { ... })`.
3. If `locked`, re-check the cache and return it if another tab finished.
4. If `locked`, read the partial meta. If none, call `deleteModelPart(model)` once before starting fresh (cleans stale/invalid records). If a partial is complete, read its Blob, write it to `onnx-models`, delete the partial when the cache write succeeds (or when the Cache API is unavailable), post 100%, and return it. If the Blob is invalid, delete the partial and continue fresh.
5. If a partial exists, post its saved percentage immediately, then fetch with `Range: bytes=<persisted>-` and `If-Range: <etag>` when an ETag exists.
6. Validate the response:
   - `206`: parse `Content-Range`; require `range.start === meta.persisted` and `range.total === meta.total`; use `range.total` as the total, not `Content-Length` (which is only the suffix length). Invalid ranges: cancel the body, delete the partial, and retry once from zero.
   - `200`: the file changed or the server ignored the range; delete the partial and use this response body from byte 0.
   - `416`: cancel the body, delete the partial, and retry once from zero.
   - Any other non-OK status: throw the existing HTTP error.
   - A range-less fetch uses `Content-Length` or `expectedBytes`.
7. If `locked`, create a writer with the response ETag and total, passing `{ persisted, nextSeq }` for a resume or `null` for fresh. If the writer is unavailable, continue without persistence.
8. Stream: keep every suffix chunk in memory, fill 8 MiB batches, and `void writer.append(blob)`. When `writer.pendingBytes > 32 MiB`, `await writer.flush()`. Post progress from `prefixBytes + suffixBytes`; never wait on IDB otherwise. If `writer.epochChanged`, cancel the body and abort the attempt with a clear "models were cleared during the download" error; do not restart automatically, because a restart would write new partials after the clear. If `writer.failed`, stop persisting and continue in memory. If `response.body` is null, read `response.blob()`, append it as a single batch, and treat it as the suffix.
9. On `done`, flush the writer. Require `prefixBytes + suffixBytes === total`. Assemble the Blob from the IDB prefix (when resuming) plus suffix chunks. Read the prefix with the original `resumeMeta` captured before the range request, not the writer's advanced state, so suffix batches already persisted are not counted twice. If the prefix cannot be read, delete the partial and restart once from zero. Verify `blob.size === total` and `blob.size >= 1024`.
10. Write the completed Blob to `onnx-models`. Delete the partial only when the cache write succeeds, or when `caches` is unavailable. On a cache-write failure, keep whatever bytes are persisted so a later attempt can resume or retry the cache.
11. On a network error or abort, queue any current partial batch (best effort), then flush the writer, leave the valid prefix in place, and rethrow.

- [ ] **Step 4: Handle the retry guard**

Use a local `restarted` boolean. A second restart in the same `fetchModel` call throws a clear error instead of looping. A restart means: cancel any response body, set `resume = null`, and continue the loop with a fresh GET. Invalid `206` ranges, `200` responses to a range request, and `416` responses use this restart path. An epoch change is not a restart: abort the attempt and let the next user-initiated run start from zero.

- [ ] **Step 5: Type-check**

Run: `npx tsc --noEmit`

Expected: no output, exit 0.

- [ ] **Step 6: Production build**

Run: `CI=1 npm run build`

Expected: exit 0 and 406/406 static pages. Ignore the `localStorage` experimental warnings.

- [ ] **Step 7: Static verification**

Run:

```bash
grep -n "Range\|If-Range\|readModelPartMeta\|createModelPartWriter\|readModelPartBlob\|deleteModelPart" workers/aiTool.worker.ts
```

Expected: all six names appear; the range headers are set with `headers.set`.

---

### Task 4: Clear and prune integration

**Files:**
- Modify: `utils/modelCache.ts` (`clearDownloadedModelCaches`)
- Modify: `workers/aiTool.worker.ts` (module init)

**Interfaces:**
- Consumes: `clearModelParts`, `pruneModelParts` from Task 2.

- [ ] **Step 1: Clear partials first**

At the very start of `clearDownloadedModelCaches()`, before the `caches` support check, call:

```ts
await clearModelParts().catch(() => undefined);
```

This bumps the clear epoch before any cache deletion, so another tab's in-flight batch either commits before the wipe or aborts on the epoch check. It also clears partials when the Cache API is unavailable.

- [ ] **Step 2: Prune stale partials on worker startup**

In `workers/aiTool.worker.ts`, import `pruneModelParts` and call it once at module scope:

```ts
void pruneModelParts().catch(() => undefined);
```

Do not await it; it must never block worker startup.

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`

Expected: no output, exit 0.

- [ ] **Step 4: Production build**

Run: `CI=1 npm run build`

Expected: exit 0 and 406/406 static pages.

- [ ] **Step 5: Static verification**

Run:

```bash
grep -n "clearModelParts" utils/modelCache.ts
grep -n "pruneModelParts" workers/aiTool.worker.ts
```

Expected: one match in each file.

---

### Task 5: Final verification and runtime checklist

**Files:** none.

- [ ] **Step 1: Run the pure tests**

Run: `npm run test:model-parts`

Expected: all tests pass.

- [ ] **Step 2: Run the type checker**

Run: `npx tsc --noEmit`

Expected: no output, exit 0.

- [ ] **Step 3: Run the production build**

Run: `CI=1 npm run build`

Expected: exit 0 and 406/406 static pages.

- [ ] **Step 4: Check the diff**

Run: `git diff --check`

Expected: no output.

- [ ] **Step 5: Manual runtime verification**

In Chrome DevTools, with the application running locally:

1. Open Application → IndexedDB → `pixelify-model-parts` and clear downloaded models from the UI. Confirm no `meta` or `chunks` records remain.
2. Throttle the network and start a fresh Object Remover model download. At roughly 50%, set the network to Offline. Confirm the download fails and a partial `meta` record exists with `persisted > 0` and matching chunk records.
3. Reload the page and return to the tool. In Network, confirm exactly one `Eren.onnx` request has `Range: bytes=<persisted>-` and `If-Range`, and the response is `206` with a matching `Content-Range`. Confirm the overlay starts at the saved percentage, not 0.
4. Let the download finish. Confirm `onnx-models` contains the model and `pixelify-model-parts` has no `meta`/`chunks` records.
5. Repeat with a tab close around 70% and a later return; confirm the same resume behavior.
6. Edit the stored `etag` in IndexedDB to a bogus value, reload, and retry. Confirm the server returns `200`, the partial is discarded, and the download restarts from byte 0 rather than appending.
7. Start a download in one tab and open the same tool in a second tab. Confirm the second tab does not hang, the init watchdog does not restart the worker, and no interleaved chunks are written.
8. With a download in progress in one tab, clear downloaded models from the other tab. Confirm no partial records remain, the clear completes without hanging, and the in-flight download in the other tab aborts rather than writing new partials.

- [ ] **Step 6: Report**

Report the command results and the manual checklist outcome. Do not commit.

---

## Self-Review

- **Spec coverage:** Task 1 covers range/meta validation; Task 2 covers the partial store, epoch, writer, assembly, deletion, clear, and prune; Task 3 covers cache-first, lock, resume, progress, backpressure, assembly, and fallback; Task 4 covers cross-tab clear and startup prune; Task 5 covers automated and manual verification.
- **Type consistency:** `ModelPartMeta`, `ModelPartWriter`, `ModelPartResume`, and every function name in the Interfaces blocks are reused verbatim by later tasks.
- **Review Focus coverage:** (1) Task 3 step 8/9 and Task 5 step 2; (2) Task 3 step 6 and Task 5 step 6; (3) Task 2 epoch + Task 4 clear + Task 5 step 8; (4) Task 3 step 8/9 and Task 5 step 2; (5) Task 3 step 3 lock + Task 5 step 7.
