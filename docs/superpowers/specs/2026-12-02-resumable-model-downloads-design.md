# Resumable model downloads

Date: 2026-12-02
Status: approved

## Intent

Today a first-time model download keeps every byte in a worker's memory array
and only writes to the `onnx-models` Cache API after the whole file arrives. A
connection drop at 90% discards everything, so the next attempt starts at byte
0. For 100–170 MB models this is a costly failure, especially on mobile or
metered connections.

The goal is to persist received bytes while the file streams, resume with an
HTTP Range request after a drop or a later visit, and delete the partial data
as soon as the completed model is in the existing model cache.

## Goals

- Survive a network drop, tab close, or browser restart mid-download.
- Resume from the last persisted byte, not from zero.
- Keep normal download speed unchanged: persistence must stay off the network
  critical path.
- Leave no partial records after a successful download.
- Remove partials when the user clears downloaded models.
- Fall back cleanly to the current from-scratch behavior when persistence is
  unavailable or storage fails.
- Never combine bytes from two different versions of a model file.

## Non-goals

- OPFS or filesystem-specific storage.
- Service-worker background downloads or Background Sync.
- Cross-device or cross-browser transfer.
- Resuming the ORT runtime bundle download.
- Changing the Upscaler or BG Remover download paths.
- New download UI beyond the percentage already shown.

## Anti-goals

- A visible slowdown on fast connections.
- Partial records surviving forever or after cache clearing.
- Corrupt model bytes being accepted as complete.
- Resuming a partial against a changed remote file.

## Constraints

- Runs inside the dedicated AI worker (`workers/aiTool.worker.ts`).
- The completed model still lands in the existing `onnx-models` Cache API so
  cache lookup, service-worker bypass, and clearing keep working unchanged.
- Hugging Face serves byte ranges: a range request returns `206` with
  `Content-Range`, and CORS allows `Range` and `If-Range` (verified against the
  current `Eren.onnx` URL).
- The final CDN response exposes `ETag` and `Content-Range`
  (`access-control-expose-headers: *`).
- The app already calls `navigator.storage.persist()` on startup, so partial
  data receives the same persistence treatment as the model cache.

## Approaches considered

### A. IndexedDB batch store — chosen

Stream into memory as today, but every ~8 MB write a Blob batch and update a
small metadata record in IndexedDB. Resume by reading the metadata and batches,
then issuing one `Range` request from the persisted byte count. On completion,
assemble, cache, and delete the partial records.

- Works in every browser the app targets.
- Writes are asynchronous and batched, so they can stay off the network path.
- Cleanup is a normal transaction.
- Trade-off: a hard crash can lose at most the unflushed batch; storage is
  briefly duplicated while the completed model is written to the Cache API.

### B. OPFS partial file

Write into an origin-private file and resume from its size.

- More efficient for very large files and avoids IndexedDB records.
- More API and compatibility surface, needs a fallback, and still duplicates
  storage when the finished file is copied into the Cache API.
- Not chosen because the performance gain over batched asynchronous IDB writes
  is small relative to network time, while the edge cases are larger.

### C. In-memory retry only

Retry a dropped fetch with `Range` while the tab stays open.

- Simple, but does not survive a reload or a later visit, which is the main
  scenario. Rejected.

## Design

### Partial store

New module `utils/modelParts.ts`, shared by the worker and the cache-clear
utility. It must not reference `window` at module scope.

IndexedDB database `pixelify-model-parts`, version 1:

- `meta` store, key path `model`:
  `{ model, url, etag, total, persisted, nextSeq, updatedAt }`
- `chunks` store, key path `['model', 'seq']`, index `byModel` on `model`:
  `{ model, seq, blob }`
- `control` store, key path `key`: `{ key: 'epoch', value: string }`

`persisted` counts bytes durably stored in `chunks`; `nextSeq` is the next batch
number. Chunks are read back in `seq` order.

The `control` record is a clear-generation marker. A worker captures the epoch
when it starts persisting a model, and every batch transaction reads the epoch
inside the same transaction. If the epoch changed, the worker stops persisting
instead of writing bytes that belong to a cleared download. This makes "clear
downloaded models" effective across tabs without deleting the database while
other connections are open.

### Fetch and resume

In `fetchModel`:

1. Check the Cache API first, exactly as today.
2. Load the partial metadata. Discard it if the URL differs, the byte counts are
   inconsistent, or it is older than 7 days.
3. If a partial exists, report its percentage immediately through the existing
   `PROGRESS` message, then request `Range: bytes=<persisted>-` with
   `If-Range: <etag>` when an ETag was stored.
4. A `206` response must start at the persisted byte and match the stored total;
   otherwise clear the partial and restart from byte 0. A `200` means the file
   changed or the server ignored the range: clear the partial and use that
   response body from byte 0. A `416` clears the partial and retries once
   without a range.
5. If no partial exists, fetch normally and capture the response ETag and total.
6. Stream the body. Keep chunks in memory for assembly, and fill an 8 MB batch.
   Account progress from bytes received, not bytes persisted.
7. Flush each full batch through a serialized write chain: one transaction
   re-reads the clear epoch, then adds the Blob and advances `persisted`/
   `nextSeq`. Do not await the chain during reads unless more than 32 MB of
   writes are queued; then await the oldest writes to bound memory use.
8. On `done`, await the write chain, require `persisted + received` to equal
   the total, and assemble the Blob. On a resumed download, read the prefix
   chunks from IndexedDB in `seq` order and concatenate them with the in-memory
   suffix. Then write the assembled file to `onnx-models` as today.
9. Delete the partial records only after the cache write succeeds. If the cache
   write fails, keep the complete partial so a later attempt can retry without
   another network download.
10. On a network error or abort, stop reading, await the pending write chain,
    and leave the valid prefix in place; the next attempt resumes from
    `persisted`.

### Performance rules

- The network reader never waits on IndexedDB under normal conditions.
- Batches are 8 MB Blobs, not one record per network chunk.
- IDB transactions use `durability: 'relaxed'` where supported. A network-drop
  resume does not need power-loss durability.
- A first download performs only a single metadata lookup and reads no stored
  chunks back from IndexedDB.
- A resume performs one GET with `Range`; no extra HEAD request.
- Writes are best-effort. On a fresh download, an IndexedDB failure disables
  persistence for that attempt and clears the partial; the network download
  continues in memory. On a resumed download, an ordinary write failure
  (quota, transient IDB error) stops further persistence but keeps the existing
  prefix, so the current range response can finish and be assembled with that
  prefix. If the prefix itself cannot be read back, the attempt aborts, clears
  the partial, and restarts from byte 0 rather than producing a file with a
  missing prefix. If the epoch changed (the user cleared models), the prefix is
  gone by definition: abort the attempt entirely; the next user-initiated run
  starts from byte 0. Do not restart automatically, because a restart could
  write new partials after the clear.

### Cleanup

- Successful download: delete the model's `meta` and all `chunks`.
- `clearDownloadedModelCaches()`: clear `meta` and `chunks` and bump the
  `control` epoch in one transaction. The database shell may remain, which
  avoids `deleteDatabase` blocking on another tab's open connection. Because
  every batch transaction re-checks the epoch, a worker in any tab either
  commits before the clear (and is wiped) or sees the new epoch and stops
  writing. An in-flight download in another tab aborts on its next batch
  instead of restarting, so it cannot write new partials after the clear. No
  partial record survives the clear, even before the existing `cleared`
  broadcast terminates other tabs' workers.
- The clear flow does not need a new broadcast or acknowledgement protocol, and
  no worker flush can deadlock the clear.
- On worker prewarm or first partial use, prune entries older than 7 days.
- Changed model URL or ETag: delete the stale partial before starting over.

### Multi-tab safety

Two tabs downloading the same model must not append interleaved chunks. Try a
Web Lock named `pixelify-model:<model>` with `{ ifAvailable: true }`:

- If granted, the tab owns partial persistence for that model for the duration
  of the fetch. Re-check `onnx-models` after acquiring the lock and return the
  cached model if another tab finished it.
- If not granted, or if Web Locks is unavailable, skip both partial reads and
  partial writes for that attempt and download normally. The bytes stay in
  memory and the model still lands in `onnx-models`; only resume support is
  lost for that tab.
- Never wait for the lock. Waiting would post no worker messages, so the
  existing 25-second init watchdog could terminate the worker mid-wait. This
  design does not change the watchdog or add heartbeats.
- A tab that skips persistence never reads a partial that another tab may be
  writing, so chunks cannot be mixed.

### UI

No new controls. The existing overlay and thumbnail already render
`state.progress`, so a resumed download starts at its real saved percentage and
continues. The existing "Downloading <model>" label remains accurate.

## Edge cases

- Partial already complete: assemble, cache, delete, and skip the network.
- Server returns fewer bytes than expected: keep the partial and report the
  failure; the next attempt resumes.
- Server sends no `Content-Length`: use the registry's expected size and still
  verify the final byte count.
- ETag absent: resume by range and compare the `Content-Range` total; if either
  is missing, discard the partial and start over.
- Cache API write fails: keep the complete partial for a later cache retry.
- Browser evicts IDB data: the next attempt starts from zero, as today.
- Storage quota is too small: persistence is skipped and the normal download
  proceeds.

## Verification

Automated:

- `npx tsc --noEmit`
- `CI=1 npm run build`
- Static checks that:
  - the worker uses `Range`/`If-Range` and the partial store;
  - successful completion deletes partials;
  - cache clearing leaves no partial records and bumps the clear epoch;
  - the cache-first path is unchanged.

Manual runtime:

1. Throttle the network in DevTools and start a fresh model download.
2. Go offline around 40–90%.
3. Reload, return to the tool, and retry.
4. Confirm one `206` request starts at the saved byte, the overlay starts at
   the saved percentage, and the download completes.
5. Confirm `onnx-models` contains the model and `pixelify-model-parts` is empty.
6. Re-run with "clear downloaded models" and confirm no partial records remain
   (the empty database shell may remain).
7. Change the stored ETag (or the remote file) and confirm the partial is
   discarded instead of being appended.

## Open decisions left to the builder

- Exact helper names and whether the streaming loop stays in
  `workers/aiTool.worker.ts` or moves to a small module.
- Batch size and backpressure threshold within the stated performance rules.
- Test harness approach, given the repository has no test runner.
