import type { ModelPartMeta } from './modelPartsCore';
import {
  MODEL_PART_BATCH_BYTES,
  MODEL_PART_FLUSH_INTERVAL_MS,
  downloadPercent,
  isPartialComplete,
  isUsablePartial,
  isValidResumeRange,
  parseContentRange,
  shouldFlushModelBatch,
} from './modelPartsCore';
import {
  createModelPartWriter,
  deleteModelPart,
  readModelPartBlob,
  readModelPartMeta,
  readStoredModelPartMeta,
  type ModelPartWriter,
} from './modelParts';

/** Stop buffering new chunks until the writer drains past this threshold. */
const MODEL_PART_BACKPRESSURE_BYTES = 32 * 1024 * 1024;

const CLEARED_DURING_DOWNLOAD_MESSAGE =
  'Downloaded models were cleared while this model was downloading. Please try again.';

export class DownloadPausedError extends Error {
  public readonly modelId: string;

  constructor(modelId: string) {
    super(`Download paused: ${modelId}`);
    this.name = 'DownloadPausedError';
    this.modelId = modelId;
  }
}

export function isDownloadPaused(error: unknown): error is DownloadPausedError {
  return error instanceof DownloadPausedError;
}

/**
 * Controls one model attempt's abort signal. Pausing aborts the in-flight body
 * read; a later attempt calls `createSignal` again and resumes from the
 * persisted byte.
 */
export class DownloadPauseController {
  private pausedFlag = false;
  private controller: AbortController | null = null;
  private external: AbortSignal | null = null;
  private externalListener: (() => void) | null = null;

  public get paused(): boolean {
    return this.pausedFlag;
  }

  public pause(): void {
    this.pausedFlag = true;
    if (this.controller && !this.controller.signal.aborted) {
      this.controller.abort(new DOMException('Download paused.', 'AbortError'));
    }
  }

  public resume(): void {
    this.pausedFlag = false;
  }

  public reset(): void {
    this.pausedFlag = false;
    this.dispose();
  }

  public createSignal(external?: AbortSignal): AbortSignal {
    this.dispose();
    const controller = new AbortController();
    this.controller = controller;
    if (external) {
      this.external = external;
      if (external.aborted) {
        controller.abort(external.reason);
      } else {
        const listener = () => controller.abort(external.reason);
        external.addEventListener('abort', listener, { once: true });
        this.externalListener = listener;
      }
    }
    if (this.pausedFlag) {
      controller.abort(new DOMException('Download paused.', 'AbortError'));
    }
    return controller.signal;
  }

  public throwIfPaused(modelId: string): void {
    if (this.pausedFlag) throw new DownloadPausedError(modelId);
  }

  public dispose(): void {
    if (this.external && this.externalListener) {
      this.external.removeEventListener('abort', this.externalListener);
    }
    this.external = null;
    this.externalListener = null;
    this.controller = null;
  }
}

export interface DownloadResumableOptions {
  model: string;
  url: string;
  expectedTotal: number;
  onProgress?: (loaded: number, total: number) => void;
  persist: boolean;
  pauseController?: DownloadPauseController;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  /**
   * Delete a partial written for another URL before starting fresh. Used by AI
   * models, which have exactly one URL. Diablo keeps a failed URL's partial so
   * the candidate order can return to it later.
   */
  discardForeignPartial?: boolean;
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('Download cancelled.', 'AbortError');
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw abortReason(signal);
}

function readWithAbort(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal: AbortSignal | undefined
): Promise<ReadableStreamReadResult<Uint8Array>> {
  if (!signal) return reader.read();
  if (signal.aborted) return Promise.reject(abortReason(signal));
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      cleanup();
      reject(abortReason(signal));
    };
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    signal.addEventListener('abort', onAbort, { once: true });
    reader.read().then(
      (result) => {
        cleanup();
        resolve(result);
      },
      (error) => {
        cleanup();
        reject(error);
      }
    );
  });
}

async function readUnknownLength(
  response: Response,
  signal: AbortSignal | undefined,
  pauseController: DownloadPauseController | undefined,
  model: string
): Promise<Blob> {
  const chunks: BlobPart[] = [];
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    for (;;) {
      pauseController?.throwIfPaused(model);
      throwIfAborted(signal);
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await readWithAbort(reader, signal);
      } catch (error) {
        await reader.cancel().catch(() => undefined);
        throw error;
      }
      if (pauseController?.paused) {
        await reader.cancel().catch(() => undefined);
        throw new DownloadPausedError(model);
      }
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        throw abortReason(signal);
      }
      if (result.done) break;
      if (result.value) chunks.push(result.value as unknown as BlobPart);
    }
  } else {
    chunks.push(await response.arrayBuffer());
  }
  pauseController?.throwIfPaused(model);
  return new Blob(chunks, { type: 'application/octet-stream' });
}

/**
 * Stream a model with real progress, persisting batches to the shared partial
 * store so an interrupted or paused transfer resumes from its last durable
 * byte. The Cache API belongs to the caller.
 */
export async function downloadResumable(
  options: DownloadResumableOptions
): Promise<Blob> {
  const {
    model,
    url: target,
    expectedTotal,
    onProgress,
    pauseController,
    fetchImpl = fetch,
  } = options;
  const externalSignal = options.signal;
  const signal = pauseController
    ? pauseController.createSignal(externalSignal)
    : externalSignal;
  let persist = options.persist;

  try {
    let partial: ModelPartMeta | null = null;
    if (persist) {
      const raw = await readStoredModelPartMeta(model);
      const rawUrl = raw?.url ?? null;
      if (raw) {
        const usable = isUsablePartial(raw, target, expectedTotal);
        if (usable) {
          partial = await readModelPartMeta(model, target, expectedTotal);
          if (!partial) {
            // Metadata looked valid but the chunk prefix is torn; start clean.
            await deleteModelPart(model);
          }
        } else if (
          rawUrl !== null &&
          (rawUrl === target || options.discardForeignPartial)
        ) {
          await deleteModelPart(model);
        }
      }
    }

    if (partial && isPartialComplete(partial)) {
      const completeBlob = await readModelPartBlob(model, partial);
      if (completeBlob && completeBlob.size === partial.total) {
        onProgress?.(completeBlob.size, completeBlob.size);
        return completeBlob;
      }
      await deleteModelPart(model);
      partial = null;
    }

    let resumeMeta = partial;
    let prefixBytes = resumeMeta?.persisted ?? 0;
    let restarted = false;
    let lastPercent = -1;

    const report = (loaded: number, total: number, force = false): void => {
      const percent = downloadPercent(loaded, total);
      if (!force && percent === lastPercent) return;
      lastPercent = percent;
      onProgress?.(loaded, total);
    };

    report(prefixBytes, resumeMeta?.total || expectedTotal, true);

    for (;;) {
      pauseController?.throwIfPaused(model);
      throwIfAborted(signal);

      const headers = new Headers();
      if (resumeMeta) {
        headers.set('Range', `bytes=${resumeMeta.persisted}-`);
        if (resumeMeta.etag) headers.set('If-Range', resumeMeta.etag);
      }

      const response = await fetchImpl(target, { headers, signal });
      let rangeTotal: number | null = null;

      if (resumeMeta) {
        if (response.status === 416) {
          await response.body?.cancel().catch(() => undefined);
          if (restarted) {
            throw new Error(
              'The model download could not be resumed. Please try again.'
            );
          }
          restarted = true;
          await deleteModelPart(model);
          resumeMeta = null;
          prefixBytes = 0;
          report(0, expectedTotal, true);
          continue;
        }

        if (response.status === 200) {
          await deleteModelPart(model);
          resumeMeta = null;
          prefixBytes = 0;
          report(0, expectedTotal, true);
        } else if (response.status === 206) {
          const range = parseContentRange(
            response.headers.get('content-range')
          );
          if (!range || !isValidResumeRange(resumeMeta, range)) {
            await response.body?.cancel().catch(() => undefined);
            if (restarted) {
              throw new Error(
                'The model download could not be resumed. Please try again.'
              );
            }
            restarted = true;
            await deleteModelPart(model);
            resumeMeta = null;
            prefixBytes = 0;
            report(0, expectedTotal, true);
            continue;
          }
          rangeTotal = range.total;
        } else {
          throw new Error(
            `Could not download the ${model} model (HTTP ${response.status}).`
          );
        }
      } else if (!response.ok) {
        throw new Error(
          `Could not download the ${model} model (HTTP ${response.status}).`
        );
      }

      const headerTotal = Number(response.headers.get('content-length') || 0);
      const total =
        rangeTotal ?? (headerTotal > 0 ? headerTotal : expectedTotal);

      if (total <= 0) {
        const blob = await readUnknownLength(
          response,
          signal,
          pauseController,
          model
        );
        onProgress?.(blob.size, blob.size);
        return blob;
      }

      let writer: ModelPartWriter | null = null;
      if (persist) {
        writer = await createModelPartWriter(
          model,
          target,
          response.headers.get('etag') ?? resumeMeta?.etag ?? null,
          total,
          resumeMeta
            ? { persisted: resumeMeta.persisted, nextSeq: resumeMeta.nextSeq }
            : null
        );
        if (!writer) persist = false;
      }

      const suffixChunks: Uint8Array[] = [];
      let suffixBytes = 0;
      let batch: Uint8Array[] = [];
      let batchBytes = 0;
      let persistAttempt = writer !== null;
      let lastBatchFlushAt = performance.now();

      const queueBatch = (): Promise<void> | null => {
        if (!writer || !persistAttempt || batchBytes <= 0) {
          batch = [];
          batchBytes = 0;
          return null;
        }
        const blob = new Blob(batch as BlobPart[], {
          type: 'application/octet-stream',
        });
        batch = [];
        batchBytes = 0;
        return writer.append(blob).then(() => undefined);
      };

      try {
        if (response.body && typeof response.body.getReader === 'function') {
          const reader = response.body.getReader();
          for (;;) {
            pauseController?.throwIfPaused(model);
            throwIfAborted(signal);

            let result: ReadableStreamReadResult<Uint8Array>;
            try {
              result = await readWithAbort(reader, signal);
            } catch (error) {
              await reader.cancel().catch(() => undefined);
              throw error;
            }

            if (pauseController?.paused) {
              await reader.cancel().catch(() => undefined);
              throw new DownloadPausedError(model);
            }
            if (signal?.aborted) {
              await reader.cancel().catch(() => undefined);
              throw abortReason(signal);
            }

            if (result.done) break;
            const value = result.value;
            if (!value) continue;

            suffixChunks.push(value);
            suffixBytes += value.byteLength;

            if (writer && persistAttempt) {
              batch.push(value);
              batchBytes += value.byteLength;
              const now = performance.now();
              if (
                shouldFlushModelBatch(
                  batchBytes,
                  now - lastBatchFlushAt
                )
              ) {
                const timeTriggered = batchBytes < MODEL_PART_BATCH_BYTES;
                const append = queueBatch();
                lastBatchFlushAt = now;
                if (timeTriggered && append) await append;
              }
              if (writer.pendingBytes > MODEL_PART_BACKPRESSURE_BYTES) {
                await writer.flush();
              }
            }

            if (writer?.epochChanged) {
              await reader.cancel().catch(() => undefined);
              throw new Error(CLEARED_DURING_DOWNLOAD_MESSAGE);
            }
            if (writer?.failed) {
              persistAttempt = false;
              batch = [];
              batchBytes = 0;
            }

            report(prefixBytes + suffixBytes, total);
          }
        } else {
          const buffer = new Uint8Array(
            await (await response.blob()).arrayBuffer()
          );
          pauseController?.throwIfPaused(model);
          throwIfAborted(signal);
          if (buffer.byteLength > 0) {
            suffixChunks.push(buffer);
            suffixBytes = buffer.byteLength;
            if (writer && persistAttempt) {
              batch.push(buffer);
              batchBytes = buffer.byteLength;
              void queueBatch();
            }
            report(prefixBytes + suffixBytes, total);
          }
        }

        void queueBatch();

        if (writer) {
          await writer.flush();
          if (writer.epochChanged) {
            throw new Error(CLEARED_DURING_DOWNLOAD_MESSAGE);
          }
          if (writer.failed) persistAttempt = false;
        }

        const assembledBytes = prefixBytes + suffixBytes;
        if (assembledBytes !== total) {
          throw new Error(
            `The model download ended early (${assembledBytes} of ${total} bytes). Please try again.`
          );
        }

        let prefixBlob: Blob | null = null;
        if (resumeMeta && prefixBytes > 0) {
          prefixBlob = await readModelPartBlob(model, resumeMeta);
          if (!prefixBlob) {
            await deleteModelPart(model);
            if (restarted) {
              throw new Error(
                'The model download could not be resumed. Please try again.'
              );
            }
            restarted = true;
            resumeMeta = null;
            prefixBytes = 0;
            report(0, expectedTotal, true);
            continue;
          }
        }

        const parts: BlobPart[] = [];
        if (prefixBlob) parts.push(prefixBlob);
        parts.push(...(suffixChunks as BlobPart[]));
        const blob = new Blob(parts, { type: 'application/octet-stream' });

        if (blob.size !== total) {
          throw new Error('The model file is empty or could not be read.');
        }

        onProgress?.(blob.size, blob.size);
        return blob;
      } catch (error) {
        if (
          writer &&
          persistAttempt &&
          !writer.failed &&
          !writer.epochChanged
        ) {
          void queueBatch();
          await writer.flush().catch(() => false);
        }
        if (pauseController?.paused) {
          throw new DownloadPausedError(model);
        }
        if (externalSignal?.aborted) {
          throw abortReason(externalSignal);
        }
        if (writer?.epochChanged) {
          throw new Error(CLEARED_DURING_DOWNLOAD_MESSAGE);
        }
        throw error;
      }
    }
  } finally {
    pauseController?.dispose();
  }
}

/**
 * Try the per-model Web Lock without waiting. If the lock is held by another
 * tab, stream without persistence instead of stalling the download.
 */
export async function withModelLock<T>(
  model: string,
  fn: (locked: boolean) => Promise<T>
): Promise<T> {
  const locks = (globalThis.navigator as any)?.locks as
    | {
        request: (
          name: string,
          options: { ifAvailable: boolean },
          callback: (lock: unknown) => Promise<T>
        ) => Promise<T>;
      }
    | undefined;

  if (!locks || typeof locks.request !== 'function') {
    return fn(false);
  }

  let entered = false;
  try {
    return await locks.request(
      `pixelify-model:${model}`,
      { ifAvailable: true },
      (lock: unknown) => {
        entered = true;
        return fn(lock !== null);
      }
    );
  } catch (error) {
    if (entered) throw error;
    return fn(false);
  }
}
