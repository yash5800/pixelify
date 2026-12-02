/// <reference lib="webworker" />

import type {
  AiEngine,
  AiModelKey,
  AiTensorFeed,
  AiTensorOutput,
  AiWorkerRequest,
  AiWorkerResponse,
} from '../lib/onnx/types';
import {
  createModelPartWriter,
  deleteModelPart,
  pruneModelParts,
  readModelPartBlob,
  readModelPartMeta,
} from '../utils/modelParts';
import {
  MODEL_PART_BATCH_BYTES,
  downloadPercent,
  isPartialComplete,
  isValidResumeRange,
  parseContentRange,
  shouldFlushModelBatch,
  type ModelPartMeta,
} from '../utils/modelPartsCore';

/**
 * Shared ONNX Runtime Web worker for the browser-only image tools.
 *
 * Keeps a single ORT runtime & WASM thread pool alive across tool runs and
 * holds the tiny face detector alongside the active heavy model (`objectRemover`,
 * `faceEnhancer`, or `photoColorizer`), eliminating duplicate ORT downloads and session
 * recompilations.
 */

const nativeImport = new Function('url', 'return import(url)') as (
  url: string
) => Promise<any>;

/* Pin the exact ORT snapshot already used by the background remover worker. */
const ORT_VERSION = '1.26.0-dev.20260416-b7804b056c';
const ORT_BASE_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const ORT_BUNDLE_URL = `${ORT_BASE_CDN}ort.webgpu.bundle.min.mjs`;
const ORT_RUNTIME_CACHE = 'ort-runtime-v1';
const MODEL_CACHE = 'onnx-models';
const GPU_PROBE_TIMEOUT_MS = 3500;
const SOFTWARE_ADAPTER_RE = /swiftshader|software|llvmpipe|lavapipe/i;

const HEAVY_MODELS = new Set<AiModelKey>(['objectRemover', 'faceEnhancer', 'photoColorizer']);

const MODEL_BYTES: Record<AiModelKey, number> = {
  objectRemover: 106_291_403,
  faceEnhancer: 170_305_678,
  photoColorizer: 115_401_645,
  faceDetect: 232_589,
};

const MODEL_PART_BACKPRESSURE_BYTES = 32 * 1024 * 1024;

void pruneModelParts().catch(() => undefined);

const worker = self as DedicatedWorkerGlobalScope;
const post = (message: AiWorkerResponse, transfer: Transferable[] = []) => {
  worker.postMessage(message, transfer);
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : 'Unknown inference error';
}

function isMobileDevice(): boolean {
  const nav = (worker.navigator || self.navigator) as any;
  if (!nav) return false;
  if (nav.userAgentData?.mobile === true) return true;
  const ua = nav.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua)) {
    return true;
  }
  if (/Macintosh/i.test(ua) && typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 1) {
    return true;
  }
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 3) {
    return true;
  }
  return false;
}

interface WebGpuProbeResult {
  available: boolean;
  adapterKey: string;
  reason?: string;
}

let gpuProbePromise: Promise<WebGpuProbeResult> | null = null;

async function detectWebGPU(
  timeoutMs = GPU_PROBE_TIMEOUT_MS
): Promise<WebGpuProbeResult> {
  if (gpuProbePromise) return gpuProbePromise;

  gpuProbePromise = (async (): Promise<WebGpuProbeResult> => {
    if (isMobileDevice()) {
      return {
        available: false,
        adapterKey: 'mobile-wasm',
        reason: 'Mobile device detected: using CPU (WASM) to prevent memory crashes.',
      };
    }

    const gpu = (worker.navigator as any)?.gpu;
    if (!gpu || typeof gpu.requestAdapter !== 'function') {
      return { available: false, adapterKey: 'no-webgpu' };
    }

    try {
      let adapterTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const adapter = await Promise.race([
        gpu.requestAdapter({ powerPreference: 'high-performance' }),
        new Promise<null>((resolve) => {
          adapterTimeoutId = setTimeout(() => resolve(null), timeoutMs);
        }),
      ]);
      if (adapterTimeoutId !== undefined) clearTimeout(adapterTimeoutId);
      if (!adapter) return { available: false, adapterKey: 'no-adapter' };

      const info = adapter.info;
      const description = [
        info?.vendor,
        info?.architecture,
        info?.device,
        info?.description,
      ]
        .filter(Boolean)
        .join(' ');
      const adapterKey =
        [info?.vendor, info?.architecture, info?.device]
          .filter(Boolean)
          .join('|') || 'webgpu';

      if (adapter.isFallbackAdapter || SOFTWARE_ADAPTER_RE.test(description)) {
        return {
          available: false,
          adapterKey: `software:${adapterKey}`,
          reason:
            'Software WebGPU adapter detected; using CPU (WASM) for faster inference.',
        };
      }

      let timedOut = false;
      let deviceTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const devicePromise: Promise<any> = adapter.requestDevice();
      void devicePromise
        .then((device) => {
          if (timedOut) {
            try {
              device?.destroy?.();
            } catch {
              /* probe cleanup is best effort */
            }
          }
        })
        .catch(() => undefined);

      const device = await Promise.race([
        devicePromise,
        new Promise<null>((resolve) => {
          deviceTimeoutId = setTimeout(() => {
            timedOut = true;
            resolve(null);
          }, timeoutMs);
        }),
      ]);
      if (deviceTimeoutId !== undefined) clearTimeout(deviceTimeoutId);
      if (!device) return { available: false, adapterKey: `no-device:${adapterKey}` };
      try {
        device.destroy?.();
      } catch {
        /* probe cleanup is best effort */
      }
      return { available: true, adapterKey };
    } catch {
      return { available: false, adapterKey: 'probe-error' };
    }
  })();

  return gpuProbePromise;
}

let ortPromise: Promise<any> | null = null;

async function importCachedOrtBundle(): Promise<any> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(ORT_RUNTIME_CACHE);
      let cached = await cache.match(ORT_BUNDLE_URL);
      if (!cached) {
        const res = await fetch(ORT_BUNDLE_URL);
        if (res.ok) {
          await cache.put(ORT_BUNDLE_URL, res.clone());
          cached = res;
        }
      }
      if (cached) {
        const blob = await cached.blob();
        const blobUrl = URL.createObjectURL(
          new Blob([blob], { type: 'text/javascript' })
        );
        try {
          return await nativeImport(blobUrl);
        } finally {
          URL.revokeObjectURL(blobUrl);
        }
      }
    } catch {
      /* fallback to direct CDN import */
    }
  }
  return nativeImport(ORT_BUNDLE_URL);
}

async function loadOrtRuntime(): Promise<any> {
  if (!ortPromise) {
    ortPromise = (async () => {
      const ort = await importCachedOrtBundle();
      const mod = ort.default ?? ort;

      if (mod?.env?.wasm) {
        mod.env.wasm.wasmPaths = {
          mjs: `${ORT_BASE_CDN}ort-wasm-simd-threaded.jsep.mjs`,
          wasm: `${ORT_BASE_CDN}ort-wasm-simd-threaded.jsep.wasm`,
        };
        const cores = (worker.navigator as any)?.hardwareConcurrency ?? 4;
        const isolated = (worker as any).crossOriginIsolated === true;
        mod.env.wasm.numThreads = isolated ? Math.min(6, Math.max(1, cores)) : 1;
        mod.env.wasm.simd = true;
        mod.env.wasm.proxy = false;
        mod.env.logLevel = 'warning';
      }

      if (mod?.env?.webgpu) {
        try {
          mod.env.webgpu.powerPreference = 'high-performance';
        } catch {
          /* optional hint */
        }
      }

      if (!mod?.InferenceSession?.create) {
        throw new Error(
          'ONNX Runtime Web failed to initialize (module incomplete).'
        );
      }
      return mod;
    })().catch((error) => {
      ortPromise = null;
      throw error;
    });
  }
  return ortPromise;
}

interface SessionEntry {
  model: AiModelKey;
  modelUrl: string;
  preferredEngine: AiEngine;
  forceWasm: boolean;
  skipWebgpu: boolean;
  webgpuInitFailed: boolean;
  session: any;
  engine: AiEngine;
  bytesLength: number;
}

const sessions = new Map<AiModelKey, SessionEntry>();
const initPromises = new Map<AiModelKey, Promise<SessionEntry>>();
let lastActiveModel: AiModelKey | null = null;

/** Serialize ORT session creation/execution so concurrent models don't contend on ORT globals. */
let ortExecMutex: Promise<void> = Promise.resolve();
function withOrtMutex<T>(fn: () => Promise<T>): Promise<T> {
  const next = ortExecMutex.then(fn, fn);
  ortExecMutex = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function absoluteModelUrl(url: string): string {
  try {
    return new URL(url, worker.location.origin).toString();
  } catch {
    return url;
  }
}

async function readCachedModel(
  cache: Cache | null,
  target: string,
  model: AiModelKey
): Promise<Uint8Array | null> {
  if (!cache) return null;
  const cached = await cache.match(target).catch(() => undefined);
  if (!cached) return null;

  const buffer = await cached.arrayBuffer().catch(() => null);
  if (!buffer || buffer.byteLength <= 1024) return null;

  post({
    type: 'PROGRESS',
    stage: 'download',
    model,
    progress: 100,
    loaded: buffer.byteLength,
    total: buffer.byteLength,
  });
  return new Uint8Array(buffer);
}

async function writeModelCache(
  cache: Cache | null,
  target: string,
  blob: Blob
): Promise<boolean> {
  if (!cache) return false;
  try {
    await cache.put(
      target,
      new Response(blob.slice(0), {
        status: 200,
        headers: {
          'content-type': 'application/octet-stream',
          'content-length': String(blob.size),
        },
      })
    );
    return true;
  } catch (error) {
    console.warn('[Pixelify AI] Model caching failed (best effort):', error);
    return false;
  }
}

function postDownloadProgress(
  model: AiModelKey,
  loaded: number,
  total: number
): void {
  post({
    type: 'PROGRESS',
    stage: 'download',
    model,
    progress: Math.min(99, downloadPercent(loaded, total)),
    loaded,
    total,
  });
}

async function withModelLock<T>(
  model: AiModelKey,
  fn: (locked: boolean) => Promise<T>
): Promise<T> {
  const locks = (worker.navigator as any)?.locks as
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

/**
 * Stream the model into the Cache API with real progress without holding an
 * extra duplicate JS copy via `.slice()`.
 *
 * While a Web Lock is held, received bytes are also batched into IndexedDB so
 * an interrupted download can resume with a single Range request.
 */
async function fetchModel(
  url: string,
  model: AiModelKey,
  expectedBytes: number
): Promise<Uint8Array> {
  const target = absoluteModelUrl(url);
  const cache =
    typeof caches !== 'undefined'
      ? await caches.open(MODEL_CACHE).catch(() => null)
      : null;

  const cachedBeforeLock = await readCachedModel(cache, target, model);
  if (cachedBeforeLock) return cachedBeforeLock;

  return withModelLock(model, async (locked) => {
    if (locked) {
      const cached = await readCachedModel(cache, target, model);
      if (cached) return cached;
    }

    let partial: ModelPartMeta | null = null;
    if (locked) {
      partial = await readModelPartMeta(model, target, expectedBytes);
      if (!partial) {
        await deleteModelPart(model);
      } else if (isPartialComplete(partial)) {
        const completeBlob = await readModelPartBlob(model, partial);
        if (completeBlob && completeBlob.size >= 1024) {
          post({
            type: 'PROGRESS',
            stage: 'download',
            model,
            progress: 100,
            loaded: completeBlob.size,
            total: completeBlob.size,
          });
          const stored = await writeModelCache(cache, target, completeBlob);
          if (stored) await deleteModelPart(model);
          const buffer = await completeBlob.arrayBuffer();
          return new Uint8Array(buffer);
        }
        await deleteModelPart(model);
        partial = null;
      }
    }

    let resumeMeta = partial;
    let prefixBytes = resumeMeta?.persisted ?? 0;
    let restarted = false;

    if (resumeMeta) {
      postDownloadProgress(model, prefixBytes, resumeMeta.total);
    } else {
      postDownloadProgress(model, 0, expectedBytes);
    }

    for (;;) {
      const headers = new Headers();
      if (resumeMeta) {
        headers.set('Range', `bytes=${resumeMeta.persisted}-`);
        if (resumeMeta.etag) headers.set('If-Range', resumeMeta.etag);
      }

      const response = await fetch(target, { headers });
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
          postDownloadProgress(model, 0, expectedBytes);
          continue;
        }

        if (response.status === 200) {
          await deleteModelPart(model);
          resumeMeta = null;
          prefixBytes = 0;
          postDownloadProgress(model, 0, expectedBytes);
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
            postDownloadProgress(model, 0, expectedBytes);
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
        rangeTotal ?? (headerTotal > 0 ? headerTotal : expectedBytes);

      const writer = locked
        ? await createModelPartWriter(
            model,
            target,
            response.headers.get('etag') ?? resumeMeta?.etag ?? null,
            total,
            resumeMeta
              ? { persisted: resumeMeta.persisted, nextSeq: resumeMeta.nextSeq }
              : null
          )
        : null;

      const suffixChunks: Uint8Array[] = [];
      let suffixBytes = 0;
      let batch: Uint8Array[] = [];
      let batchBytes = 0;
      let persist = writer !== null;
      let lastPercent = -1;
      let lastBatchFlushAt = performance.now();

      const postProgress = () => {
        const loaded = prefixBytes + suffixBytes;
        const percent = Math.min(99, downloadPercent(loaded, total));
        if (percent === lastPercent) return;
        lastPercent = percent;
        postDownloadProgress(model, loaded, total);
      };

      const queueBatch = (): Promise<void> | null => {
        if (!writer || !persist || batchBytes <= 0) {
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
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) continue;

            suffixChunks.push(value);
            suffixBytes += value.byteLength;

            if (writer && persist) {
              batch.push(value);
              batchBytes += value.byteLength;
              const now = performance.now();
              if (shouldFlushModelBatch(batchBytes, now - lastBatchFlushAt)) {
                // Time-triggered batches are awaited so the persisted prefix
                // tracks the progress bar; a reload then resumes within a
                // second of transfer instead of losing a whole 8 MiB batch.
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
              throw new Error(
                'Downloaded models were cleared while this model was downloading. Please try again.'
              );
            }
            if (writer?.failed) {
              persist = false;
              batch = [];
              batchBytes = 0;
            }

            postProgress();
          }
        } else {
          const buffer = new Uint8Array(
            await (await response.blob()).arrayBuffer()
          );
          if (buffer.byteLength > 0) {
            suffixChunks.push(buffer);
            suffixBytes = buffer.byteLength;
            if (writer && persist) {
              batch.push(buffer);
              batchBytes = buffer.byteLength;
              void queueBatch();
            }
            postProgress();
          }
        }

        void queueBatch();

        if (writer) {
          await writer.flush();
          if (writer.epochChanged) {
            throw new Error(
              'Downloaded models were cleared while this model was downloading. Please try again.'
            );
          }
          if (writer.failed) persist = false;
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
            postDownloadProgress(model, 0, expectedBytes);
            continue;
          }
        }

        const parts: BlobPart[] = [];
        if (prefixBlob) parts.push(prefixBlob);
        parts.push(...(suffixChunks as BlobPart[]));
        const blob = new Blob(parts, { type: 'application/octet-stream' });

        if (blob.size !== total || blob.size < 1024) {
          throw new Error('The model file is empty or could not be read.');
        }

        post({
          type: 'PROGRESS',
          stage: 'download',
          model,
          progress: 100,
          loaded: blob.size,
          total: blob.size,
        });

        const stored = await writeModelCache(cache, target, blob);
        if (locked && stored) {
          await deleteModelPart(model);
        }

        const arrayBuffer = await blob.arrayBuffer();
        return new Uint8Array(arrayBuffer);
      } catch (error) {
        if (writer && persist && !writer.failed && !writer.epochChanged) {
          void queueBatch();
          await writer.flush().catch(() => false);
        }
        throw error;
      }
    }
  });
}

async function createSession(
  ort: any,
  bytes: Uint8Array,
  engine: AiEngine
): Promise<any> {
  return ort.InferenceSession.create(bytes, {
    executionProviders: [engine],
    graphOptimizationLevel: 'all',
    executionMode: 'sequential',
    enableMemPattern: true,
    enableCpuMemArena: true,
  });
}

async function releaseModelSession(model: AiModelKey): Promise<void> {
  const entry = sessions.get(model);
  sessions.delete(model);
  if (entry?.session) {
    try {
      await entry.session.release?.();
    } catch {
      /* best effort */
    }
  }
}

async function releaseOtherHeavyModels(keep: AiModelKey): Promise<void> {
  if (!HEAVY_MODELS.has(keep)) return;
  for (const key of Array.from(sessions.keys())) {
    if (key !== keep && HEAVY_MODELS.has(key)) {
      await releaseModelSession(key);
    }
  }
}

async function buildSessionEntry(
  model: AiModelKey,
  modelUrl: string,
  preferredEngine: AiEngine,
  forceWasm: boolean,
  skipWebgpu: boolean
): Promise<SessionEntry> {
  const existing = sessions.get(model);
  if (
    existing &&
    existing.modelUrl === modelUrl &&
    (!forceWasm || existing.engine === 'wasm')
  ) {
    return existing;
  }

  if (existing) {
    await releaseModelSession(model);
  }

  post({ type: 'STATUS', model, stage: 'detecting-webgpu' });

  // Run runtime load, WebGPU capability probe, and model fetch concurrently so
  // network/cache reads don't wait behind the GPU probe.
  const [ort, gpuProbe, downloadedBytes] = await Promise.all([
    loadOrtRuntime(),
    forceWasm || skipWebgpu || preferredEngine === 'wasm'
      ? Promise.resolve<WebGpuProbeResult>({
          available: false,
          adapterKey: forceWasm ? 'forced-wasm' : 'skipped',
        })
      : detectWebGPU(),
    fetchModel(modelUrl, model, MODEL_BYTES[model]),
  ]);

  let bytes: Uint8Array | null = downloadedBytes;
  const bytesLength = bytes.byteLength;
  const webgpuAvailable = gpuProbe.available;
  const requested: AiEngine =
    forceWasm || skipWebgpu ? 'wasm' : preferredEngine;
  let engine: AiEngine =
    requested === 'webgpu' && webgpuAvailable ? 'webgpu' : 'wasm';

  post({
    type: 'CAPABILITIES',
    model,
    engine,
    webgpuAvailable,
    requestedEngine: preferredEngine,
    adapterKey: gpuProbe.adapterKey,
    reason:
      gpuProbe.reason ||
      (requested === 'webgpu' && !webgpuAvailable
        ? 'No usable WebGPU adapter was found; using CPU (WASM).'
        : (forceWasm || skipWebgpu) && preferredEngine === 'webgpu'
          ? 'Using CPU (WASM) for this model on this device.'
          : undefined),
  });

  return withOrtMutex(async () => {
    await releaseOtherHeavyModels(model);

    let session: any = null;
    let sessionEngine: AiEngine = engine;
    let webgpuInitFailed = false;

    if (engine === 'webgpu') {
      post({
        type: 'STATUS',
        model,
        stage: 'compiling-webgpu',
        engine: 'webgpu',
      });
      try {
        session = await createSession(ort, bytes!, 'webgpu');
        sessionEngine = 'webgpu';
      } catch (error) {
        const reason = errorMessage(error);
        webgpuInitFailed = true;
        post({
          type: 'ENGINE_FALLBACK',
          model,
          from: 'webgpu',
          to: 'wasm',
          stage: 'initialization',
          reason,
        });
        session = null;
      }
    }

    if (!session) {
      post({ type: 'STATUS', model, stage: 'compiling-wasm', engine: 'wasm' });
      session = await createSession(ort, bytes!, 'wasm');
      sessionEngine = 'wasm';
    }

    // Release raw weight bytes from JS heap now that the ORT session owns them.
    bytes = null;

    const entry: SessionEntry = {
      model,
      modelUrl,
      preferredEngine,
      forceWasm,
      skipWebgpu,
      webgpuInitFailed,
      session,
      engine: sessionEngine,
      bytesLength,
    };
    sessions.set(model, entry);

    post({
      type: 'READY',
      model,
      engine: sessionEngine,
      webgpuAvailable,
      adapterKey: gpuProbe.adapterKey,
      bytes: bytesLength,
    });

    return entry;
  });
}

async function ensureModelInit(
  model: AiModelKey,
  modelUrl: string,
  preferredEngine: AiEngine,
  forceWasm: boolean,
  skipWebgpu: boolean
): Promise<SessionEntry> {
  const existing = sessions.get(model);
  if (
    existing &&
    existing.modelUrl === modelUrl &&
    (!forceWasm || existing.engine === 'wasm')
  ) {
    post({
      type: 'READY',
      model,
      engine: existing.engine,
      webgpuAvailable: existing.engine === 'webgpu',
      bytes: existing.bytesLength,
    });
    return existing;
  }

  const inflight = initPromises.get(model);
  if (inflight) return inflight;

  const promise = buildSessionEntry(
    model,
    modelUrl,
    preferredEngine,
    forceWasm,
    skipWebgpu
  ).finally(() => {
    if (initPromises.get(model) === promise) {
      initPromises.delete(model);
    }
  });

  initPromises.set(model, promise);
  return promise;
}

function disposeFeeds(tensorMap: Record<string, any>): void {
  for (const tensor of Object.values(tensorMap)) {
    try {
      tensor?.dispose?.();
    } catch {
      /* best effort */
    }
  }
}

async function runInference(
  id: string,
  requestedModel: AiModelKey | undefined,
  feeds: AiTensorFeed[],
  outputNames: string[]
): Promise<void> {
  const modelKey = requestedModel ?? lastActiveModel;
  if (!modelKey) {
    throw new Error('The AI model has not been initialized yet.');
  }

  let entry = sessions.get(modelKey);
  if (!entry) {
    const inflight = initPromises.get(modelKey);
    if (inflight) {
      entry = await inflight;
    } else {
      throw new Error(`The ${modelKey} model has not been initialized yet.`);
    }
  }

  const ort = await loadOrtRuntime();
  const startedAt = performance.now();

  const buildFeeds = () => {
    const result: Record<string, any> = {};
    for (const feed of feeds) {
      result[feed.name] = new ort.Tensor('float32', feed.data, feed.dims);
    }
    return result;
  };

  const outputs = await withOrtMutex(async () => {
    const active = sessions.get(modelKey) ?? entry!;
    let inputTensors: Record<string, any> = buildFeeds();
    let results: Record<string, any> = {};

    try {
      results = await active.session.run(inputTensors);
    } catch (error) {
      disposeFeeds(inputTensors);
      disposeFeeds(results);

      if (active.engine !== 'webgpu') throw error;

      const reason = errorMessage(error);
      post({
        type: 'ENGINE_FALLBACK',
        model: modelKey,
        from: 'webgpu',
        to: 'wasm',
        stage: 'inference',
        reason,
      });
      post({
        type: 'STATUS',
        model: modelKey,
        stage: 'recovering-with-wasm',
        engine: 'wasm',
      });

      await releaseModelSession(modelKey);
      const fallbackBytes = await fetchModel(
        active.modelUrl,
        modelKey,
        MODEL_BYTES[modelKey]
      );
      const wasmSession = await createSession(ort, fallbackBytes, 'wasm');
      const fallbackEntry: SessionEntry = {
        ...active,
        session: wasmSession,
        engine: 'wasm',
        webgpuInitFailed: true,
      };
      sessions.set(modelKey, fallbackEntry);

      inputTensors = buildFeeds();
      try {
        results = await wasmSession.run(inputTensors);
      } catch (fallbackError) {
        disposeFeeds(inputTensors);
        disposeFeeds(results);
        const err = new Error(errorMessage(fallbackError));
        (err as any).engineFailed = true;
        throw err;
      }
    }

    try {
      return outputNames.map((name) => {
        const tensor = results[name];
        if (!tensor || !tensor.data) {
          throw new Error(`The model did not return the "${name}" tensor.`);
        }
        const dims = Array.from(tensor.dims as ArrayLike<number>).map(Number);
        return {
          name,
          data: new Float32Array(tensor.data as Float32Array),
          dims,
        };
      });
    } finally {
      disposeFeeds(inputTensors);
      disposeFeeds(results);
    }
  });

  post(
    {
      type: 'RESULT',
      id,
      outputs,
      elapsedMs: Math.round(performance.now() - startedAt),
    },
    outputs.map((output) => output.data.buffer as ArrayBuffer)
  );
}

const modelRunQueues = new Map<AiModelKey, Promise<void>>();

function enqueueForModel(
  model: AiModelKey,
  task: () => Promise<void>
): Promise<void> {
  const prev = modelRunQueues.get(model) ?? Promise.resolve();
  const next = prev.then(task, task);
  modelRunQueues.set(
    model,
    next.then(
      () => undefined,
      () => undefined
    )
  );
  return next;
}

worker.addEventListener('message', (event: MessageEvent<AiWorkerRequest>) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'PREWARM') {
    void Promise.all([loadOrtRuntime(), detectWebGPU()]).catch(() => undefined);
    return;
  }

  if (data.type === 'INIT') {
    lastActiveModel = data.model;
    void enqueueForModel(data.model, () =>
      ensureModelInit(
        data.model,
        data.modelUrl,
        data.preferredEngine,
        data.forceWasm === true,
        data.skipWebgpu === true
      ).then(() => undefined)
    ).catch((error) => {
      post({
        type: 'ERROR',
        model: data.model,
        stage: 'initialization',
        message: errorMessage(error),
        engineFailed: (error as any)?.engineFailed === true,
      });
    });
    return;
  }

  if (data.type === 'RUN') {
    const modelKey = data.model ?? lastActiveModel ?? 'objectRemover';
    void enqueueForModel(modelKey, () =>
      runInference(data.id, data.model, data.feeds, data.outputNames)
    ).catch((error) => {
      post({
        type: 'ERROR',
        id: data.id,
        model: data.model,
        stage: 'inference',
        message: errorMessage(error),
        engineFailed: (error as any)?.engineFailed === true,
      });
    });
    return;
  }

  if (data.type === 'DISPOSE') {
    const target = data.model;
    void (async () => {
      if (target) {
        await releaseModelSession(target);
      } else {
        for (const key of Array.from(sessions.keys())) {
          await releaseModelSession(key);
        }
      }
      post({ type: 'DISPOSED', model: target });
    })();
  }
});
