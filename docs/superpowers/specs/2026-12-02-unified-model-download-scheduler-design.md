# Unified model download scheduler

Date: 2026-12-02
Status: approved for planning

## Intent

Pixelify downloads models from three independent paths: AI Studio ONNX models
(Object Remover, Face Enhancer, Photo Colorizer, Face Detection), the BG Remover
ONNX models (Chopper and Diablo), and Upscaler `.tflite` models.
Only AI Studio downloads are resumable and visible in the Navbar. The BG and
Upscaler downloads buffer the whole file in memory, show progress only inside
their workspace, and restart from byte 0 on failure.

Worse, each path downloads independently. A user who starts a large background
download and then opens a tool that needs another model waits for both
transfers to compete for the same connection, even though the tool they are
looking at is blocked.

The goal is one download scheduler for every model file: all transfers are
resumable through the existing IndexedDB partial store, every active or paused
download appears in the Navbar, and a model needed by the user's current action
preempts (pauses) a background download, finishes first, then lets the older
download resume.

## Goals

- Make the Chopper and Diablo ONNX downloads and the Upscaler `.tflite` downloads
  resumable with the same IndexedDB partial store as the AI Studio ONNX models.
- Surface all model downloads (AI Studio, BG Remover, Upscaler) in the Navbar,
  with consistent labels and percentages.
- Run one model transfer at a time through a central scheduler.
- Give user-initiated work higher priority than speculative/background work:
  when a user action needs a model, pause the active lower-priority download,
  download the needed model first, then resume the paused download.
- Among equally prioritized downloads, the newest requirement wins (LIFO), so
  the model the user is waiting on now is fetched next.
- Never interrupt model compilation or inference; only the network transfer is
  scheduled.
- Preserve current cache-first behavior, cache keys, service-worker bypass, and
  the existing AI resume semantics.

## Non-goals

- Cross-tab scheduling. The scheduler is per-tab; each tab manages its own
  transfers.
- Persisting scheduler state across reloads. A reload restarts the queue but not
  the partial bytes; resumable downloads continue from the persisted offset.
- Downloading multiple models in parallel.
- Changing model URLs, byte sizes, or the model cache format.
- Background Sync, service workers, or OPFS.
- New settings or controls beyond showing paused state in the existing Navbar
  indicator.

## Anti-goals

- A background download that cannot yield, or a user action that deadlocks
  behind it.
- Two transfers writing the same partial store concurrently.
- A paused download that silently restarts from zero.
- Duplicate transfers for the same model when two call sites ask at once.
- Partial records surviving "clear downloaded models".
- Regressing the existing AI resume behavior or writer fixes (serialized `seq`
  reservation, time-based flush, cache-failure partial retention).

## Constraints

- The BG worker serializes all incoming messages through one `messageQueue`.
  Any handler that awaits a resume inside that queue blocks the very operation
  that would trigger the resume. Pause must therefore abort, flush, and throw;
  the operation is re-posted after the scheduler grant.
- The AI init watchdog terminates a worker that stays silent for 25 seconds.
  A request waiting for a scheduler grant must not look silent: the service
  keeps the operation pending and resolves it when the grant arrives, and the
  worker only starts `postInit` after the grant.
- Inference must never be paused or restarted by the scheduler.
- Upscaler model loads are deduplicated per `ModelKey`; concurrent callers share
  one transfer.
- Node 26 runs TypeScript test imports directly; no test framework is added.
- `npm run lint` is unusable in this repository; do not add an ESLint config.

## Approaches considered

### A. Central download scheduler with pause/resume — chosen

One in-process scheduler owns the single transfer slot. Each path registers a
job with a pause callback and a resume callback. Before fetching, an operation
acquires a lease; the scheduler pauses the active job when a higher-priority or
newer same-priority job arrives, waits for the pause to settle, grants the new
job, and later resumes the paused job LIFO.

- One place decides ordering, so priorities cannot drift between paths.
- Pause is implemented per worker/service, so each path keeps its own fetch
  loop and cache-write behavior.
- Works with the existing partial store without a second persistence design.
- Trade-off: pause callbacks cross the worker boundary, so each worker needs a
  small protocol (`PAUSE_DOWNLOAD`, `RESUME_DOWNLOAD`, `PAUSED`).

### B. Priority token passed to each fetch loop

Every fetch checks a shared priority registry before each read and pauses
itself; no central queue.

- Fewer moving parts at the scheduler boundary.
- But every loop must implement fairness independently, two loops can still
  start together, resume ordering is unspecified, and deduplication is ad hoc.
  Rejected.

### C. Abort lower-priority downloads entirely

Cancel the background download when a user action arrives.

- Simple, but discards a nearly complete transfer and the user's earlier
  intent. Since the bytes are persisted, a resume costs one range request.
  Rejected in favor of pause/resume.

## Design

### Scheduler core

New pure module `utils/modelDownloadCore.ts` exports
`ModelDownloadScheduler`; `services/modelDownloadScheduler.ts` exports one
lazily created singleton.

Job priority: `user` > `page` > `background`.

- `user`: an explicit action that is blocked on the model (upload/process in a
  tool, pressing Init).
- `page`: a model the current workspace needs but the user is not blocked on
  yet.
- `background`: prewarm, idle prefetch, or a model loaded for a later step.

Public API:

- `acquireModelDownload(request): Promise<ModelDownloadLease>`
  - Request: `{ id, name, priority, pause, resume, signal? }`.
  - If the slot is free, grant immediately.
  - Otherwise compare against the active job. A `user` request preempts an
    active `user`, `page`, or `background` job. A `page` request preempts an
    active `background` job. A `background` request never preempts.
  - Preemption pauses the active job (await `pause()` with a ~5 s timeout),
    moves it to the paused list, then grants the request.
  - A request that cannot preempt waits in a per-priority FIFO (newest first
    within a priority when promoted).
  - Re-acquiring the same `id` while active or queued returns the existing
    lease/promise instead of starting a second transfer.
  - If `signal` aborts while queued, the request is removed and the promise
    rejects with the abort reason.
- `promoteModelDownload(id, priority)`
  - Raises a queued or active job's priority. If it becomes higher than the
    active job, preempt. Used when a background prewarm becomes a user run.
- `reportModelDownloadProgress(id, loaded, total)`
  - Updates the snapshot. The first report with `0 < loaded < total` makes the
    job visible in the Navbar. A report of `total, total` releases the lease
    automatically.
- `releaseModelDownload(id)`
  - Idempotent. Frees the slot, then grants the next job: paused jobs LIFO
    before queued jobs of the same priority, highest priority first.
- `cancelModelDownload(id)`
  - Drops a queued job, or aborts an active job through its `signal` and frees
    the slot. Used when a workspace unloads, a cache clear runs, or a run is
    superseded. Does not delete partial bytes.
- `cancelAllModelDownloads()`
  - Cancels every queued and active job. Used by both cache-clear paths.
- `getModelDownloadSnapshot(): ModelDownloadSnapshot`
- `subscribeModelDownloads(listener): () => void`

Job record: `{ id, name, priority, pause, resume, signal?, loaded, total,
status }` where `status` is `'queued' | 'active' | 'paused' | 'done'`.

Snapshot: `{ version: number, items: ModelDownloadItem[] }` with
`{ id, name, progress, status }`. `subscribeModelDownloads` notifies on every
state change; `getModelDownloadSnapshot` returns a stable object per version so
`useSyncExternalStore` does not loop.

Resume ordering: when the slot frees, choose the highest-priority paused job
first (LIFO among paused), then the highest-priority queued job (FIFO within the
priority, unless a promotion moved it to the front). This guarantees the
preempted older transfer resumes before unrelated queued work at the same
level.

### Partial store widening

`utils/modelParts.ts` currently keys everything by `AiModelKey`. Widen the type
to `string` and keep the same database/schema. Keys:

- AI: existing `objectRemover`, `faceEnhancer`, `photoColorizer`, `faceDetect`.
- BG: `bg:chopper`, `bg:diablo`.
- Upscaler: `upscaler:<ModelKey>`.

The namespaced keys prevent collisions between paths and let the scheduler use
the same id (`ai:<key>`, `bg:<key>`, `upscaler:<key>`) without touching the
partial keys that are already deployed.

Add `readStoredModelPartMeta(model: string): Promise<ModelPartMeta | null>` that
returns the raw record without URL/total validation. The Upscaler has no
registry byte total, so it uses the raw meta only to reorder its candidate URLs
so an existing partial's URL is tried first. `downloadResumable` still validates
through `isUsablePartial`.

### Resumable fetch helper

Extract the AI worker's proven streaming algorithm into
`utils/downloadResumable.ts`:

- `class DownloadPausedError extends Error` with `readonly modelId`.
- `isDownloadPaused(error): error is DownloadPausedError`.
- `class DownloadPauseController`:
  - `pause(): void` sets a flag and calls the registered abort.
  - `throwIfPaused(): void` throws `DownloadPausedError`.
  - `onAbort(handler): () => void` registers the current fetch controller.
  - `reset(): void` clears the flag before a new attempt.
- `downloadResumable(options): Promise<Blob>` where options include
  `{ model, url, expectedTotal, onProgress, persist, pauseController, signal,
  fetchImpl? }`.
  - Cache lookup stays with the caller; this helper only handles the network
    and partial store.
  - Persists batches only when `persist` is true; the caller sets it after
    taking the per-model Web Lock.
  - Reads/validates/flushes exactly as `fetchModel` does today.
  - On pause: abort the current body read, await the write chain, keep the
    valid prefix, throw `DownloadPausedError`.
  - On abort from the caller's `signal`: same flush, rethrow the abort reason.
  - On success: return the assembled Blob; the caller writes the cache and then
    calls `deleteModelPart(model)`.
- `withModelLock(model, fn)` wraps the existing `navigator.locks` try-lock
  behavior (`ifAvailable: true`, never wait) and falls back to running `fn` with
  `persist: false`.

AI, BG, and Upscaler all call this helper. Callers keep their cache-first check,
cache write, partial deletion after cache success, and partial retention when
the cache write fails.

### AI worker protocol

`workers/aiTool.worker.ts` replaces the in-file fetch loop with
`downloadResumable` and adds:

- A `MODEL_DOWNLOAD_GRANT` request/response pair: the worker waits for the
  service to grant a scheduler lease before starting `postInit`, then reports
  `PROGRESS` with `loaded`/`total`.
- `PAUSE_DOWNLOAD` handled immediately outside `progress` handling; it calls
  the pause controller, which aborts the body and produces `PAUSED` after the
  write chain flushes.
- `RESUME_DOWNLOAD` clears the pause flag. The service re-posts `INIT`; the new
  attempt resumes from `persisted` with a range request.

`services/aiToolService.ts`:

- `init`/`run` acquire a `user` lease (prewarm uses `background`); if the same
  tool is already pending, promote instead of acquiring twice.
- The grant is sent only after the scheduler grants; the watchdog starts after
  the grant, and is cleared on `PAUSED`.
- `PROGRESS` messages report to the scheduler.
- A `PAUSED` response resolves the pool pause promise, clears the watchdog, and
  leaves the client's `init` promise pending. `releaseModelDownload` resumes it.
- On success or a terminal error, release the lease.

### BG worker protocol

`workers/bgRemover.worker.ts` replaces both Chopper `env.fetch` and Diablo
`getDiabloModelSource` downloads with `downloadResumable`:

- Chopper partial key `bg:chopper`, Diablo `bg:diablo`.
- The existing file names and Cache API writes are unchanged.
- `PAUSE_DOWNLOAD` and `RESUME_DOWNLOAD` are handled before `messageQueue` so a
  paused handler cannot block the preempting message.
- Pause aborts the body, flushes the writer, and posts `PAUSED`; the serialized
  queue is then free.
- Resume re-posts the paused operation (`INIT` or `REMOVE_BG`); the service
  keeps the outstanding operation in a map keyed by `'init'` or the request
  `id` and replays it.

`services/bgRemoverService.ts`:

- `init` and `removeBackground` acquire a scheduler lease before posting; the
  lease covers the transfer, not compilation/inference.
- A user upload/run uses `user`; idle prewarm or a workspace mount uses
  `background`.
- `PAUSED` resolves the service's wait promise without rejecting the public
  `init`/`removeBackground` promise; the resume path re-posts and re-waits.
- `reset`, `unloadModel`, `switchModel`, `recycleIdleWorker`, and
  `restartWithWasm` cancel or release the relevant job.
- Both model variants share one worker, so only one BG transfer runs at a time;
  switching models cancels the previous job.

### Upscaler integration

`utils/upscaler/inference.ts`:

- Add a module-level in-flight map keyed by `ModelKey`. Concurrent
  `createSession` calls for the same model share one promise and promote the
  job's priority instead of starting a duplicate transfer.
- `modelBytes` acquires a scheduler lease, tries the URL of an existing partial
  first (raw meta read), then calls `downloadResumable` with
  `upscaler:<ModelKey>`.
- Pause throws `DownloadPausedError`; `createSession` catches it, waits for the
  resume signal, and retries. The retry resumes from `persisted`.
- After the Cache API write succeeds, delete the partial and release the lease.

`hooks/useLiteRT.ts` passes `user` when an explicit upscale is requested and
`background` when the workspace prefetches.

### Navbar and locales

`components/AppProvider.tsx` replaces the ad-hoc `modelDownloads` memo with
`useSyncExternalStore(subscribeModelDownloads, getModelDownloadSnapshot)`.
`modelDownloads` becomes the snapshot's items. Both cache-clear paths call
`cancelAllModelDownloads()` in addition to clearing caches and states.

`components/ModelDownloadIndicator.tsx` renders `Paused · N%` for
`status === 'paused'` and the normal `N%` otherwise.

`ModelDownloadItem` gains `status: 'queued' | 'active' | 'paused'`.

Labels:

- AI: `Object Remover · Eren`, `Face Enhancer · Visage`,
  `Photo Colorizer · Mjolnir`, `Face Detection`.
- BG: `Chopper · BG remover`, `Diablo · BG remover (premium)`.
- Upscaler: the existing model name.

A queued job stays hidden until its first progress report; paused and active
jobs stay visible. This avoids flashing a row before bytes move.

Add `paused` to `modelLoading` in all nine locales (`en`, `es`, `fr`, `hi`,
`ja`, `ko`, `pt`, `ru`, `zh`) because `DICTIONARIES` is typed as
`Record<string, typeof en>`.

## Pause semantics and the deadlock this avoids

An earlier design kept the paused fetch handler waiting inside the worker until
resume. That deadlocks the BG worker: the preempting `INIT` sits behind the
paused handler in the same serialized `messageQueue`, so the resume that would
unblock the handler can never arrive.

The chosen pause is therefore destructive to the attempt, not to the bytes:

1. Set the pause flag.
2. Abort the active fetch body.
3. Await the IndexedDB write chain so every received batch is durable.
4. Throw `DownloadPausedError`; the worker handler returns and the queue frees.
5. Post `PAUSED` to the service.
6. On resume, the service re-posts the operation; `downloadResumable` reads
   `persisted` and issues a range request.

This costs one range request per preemption and keeps the worker responsive. A
pause timeout (~5 s) fails open into a normal release so a stuck flush cannot
freeze all downloads.

## Clear/downloaded-model cache

The clear paths (`handleClearModelCache` and the `cleared` broadcast handler)
cancel all scheduler jobs first, then clear the caches and reset UI state. The
existing clear epoch in the partial store makes in-flight writers abort; the
scheduler cancellation additionally stops queued jobs from starting.

## Edge cases

- Two callers request the same model: one lease, one transfer, shared promise;
  the higher priority wins.
- A user action arrives at 99% of a background download: pause, fetch the user
  model, resume the background download from `persisted`, usually one range.
- Pause arrives between fetch and write: the write chain flushes, then the
  pause error is thrown.
- Pause arrives after the last byte but before the cache write: the transfer is
  complete; finish the cache write and release rather than pausing.
- A paused job's tab is closed: bytes remain; the next visit resumes from
  `persisted`.
- A paused job's workspace unmounts: `cancelModelDownload` removes it without
  deleting partial bytes.
- Cache write fails after a complete transfer: keep the partial for a later
  cache retry, release the lease.
- Scheduler resumes a job whose model was already cached by another path:
  `downloadResumable`'s caller re-checks the cache before fetching.
- Clear occurs while paused: cancellation wins; the partial epoch prevents a
  stale resume from writing.
- `user` preempts `user`: the newest explicit action wins; the older one
  resumes after.
- Upscaler has no `Content-Length`: use the raw partial meta for candidate
  ordering and the registry/`Content-Range` total for validation when
  available.

## Verification

Automated:

- `npx tsc --noEmit`
- `CI=1 npm run build`
- `npm run test:model-parts` (existing plus new helper tests)
- New unit tests:
  - scheduler: grant, preempt by priority, LIFO resume, same-id dedupe,
    promote, cancel, auto-release on completion, snapshot stability.
  - pause controller: pause throws, reset clears, abort handler called.
  - `downloadResumable` with a mocked fetch: first download persists batches,
    resume issues `Range` from `persisted`, pause throws after flush, and
    `persist: false` works without IndexedDB.
- `git diff --check`

Manual runtime:

1. Throttle the network and start a BG Remover download (Chopper). Confirm the
   Navbar row appears with progress.
2. While it runs, trigger an AI tool that needs a model. Confirm the BG row
   shows `Paused · N%`, the AI model downloads first, then the BG row resumes
   and its network request starts at the saved byte.
3. Repeat with the Upscaler and Diablo, including a page reload mid-download to
   confirm resume from the persisted percentage.
4. Confirm inference/compilation already in progress is not interrupted.
5. Clear downloaded models during a download; confirm no partial records remain
   and no transfer restarts.
6. Start two downloads for the same model; confirm one transfer and one row.

## Open decisions left to the builder

- Exact scheduler request/lease names and whether the singleton exposes
  convenience wrappers; the pure class API above is fixed.
- Whether AI grant is a new message or an extension of the existing init
  message; the gate must happen before `postInit`.
- Pause timeout value within 3–5 s.
- Test harness details for the mocked fetch helper.
