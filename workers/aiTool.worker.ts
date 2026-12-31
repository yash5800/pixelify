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
  deleteModelPart,
  pruneModelParts,
} from '../utils/modelParts';
import { downloadPercent } from '../utils/modelPartsCore';
import {
  DownloadPauseController,
  DownloadPausedError,
  downloadResumable,
  isDownloadPaused,
  withModelLock,
} from '../utils/downloadResumable';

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
        // Must match the pinned webgpu bundle (asyncify build exports webgpuInit).
        mod.env.wasm.wasmPaths = {
          mjs: `${ORT_BASE_CDN}ort-wasm-simd-threaded.asyncify.mjs`,
          wasm: `${ORT_BASE_CDN}ort-wasm-simd-threaded.asyncify.wasm`,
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

interface InitParams {
  modelUrl: string;
  preferredEngine: AiEngine;
  forceWasm: boolean;
  skipWebgpu: boolean;
}

/** Last INIT params per model, so a run whose session was evicted after
 *  INIT-ready can lazily re-initialize instead of failing outright. */
const lastInitParams = new Map<AiModelKey, InitParams>();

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

interface ActiveAiDownload {
  controller: DownloadPauseController;
  downloading: boolean;
  pausedPosted: boolean;
  cancelled: boolean;
}

const activeDownloads = new Map<AiModelKey, ActiveAiDownload>();
const cancelledDownloads = new Set<AiModelKey>();

/** Post PAUSED at most once per attempt; a cancelled attempt stays silent. */
function postPausedOnce(model: AiModelKey): void {
  if (cancelledDownloads.has(model)) return;
  const entry = activeDownloads.get(model);
  if (!entry) {
    post({ type: 'PAUSED', model });
    return;
  }
  if (entry.pausedPosted) return;
  entry.pausedPosted = true;
  post({ type: 'PAUSED', model });
}

/**
 * Stream the model into the Cache API with real progress without holding an
 * extra duplicate JS copy via `.slice()`. The resumable helper owns the
 * IndexedDB partial store; this worker owns cache reads/writes and deletion.
 */
async function fetchModel(
  url: string,
  model: AiModelKey,
  expectedBytes: number,
  signal?: AbortSignal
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

    const downloadEntry = activeDownloads.get(model);
    const pauseController = downloadEntry?.controller;
    if (pauseController?.paused) {
      // A pause that arrived before the transfer started must not be lost.
      postPausedOnce(model);
      throw new DownloadPausedError(model);
    }
    if (downloadEntry) {
      downloadEntry.downloading = true;
      downloadEntry.pausedPosted = false;
    }

    try {
      const blob = await downloadResumable({
        model,
        url: target,
        expectedTotal: expectedBytes,
        persist: locked,
        pauseController,
        signal,
        discardForeignPartial: true,
        onProgress: (loaded, total) =>
          postDownloadProgress(model, loaded, total),
      });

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

      return new Uint8Array(await blob.arrayBuffer());
    } catch (error) {
      if (isDownloadPaused(error)) {
        postPausedOnce(model);
      }
      throw error;
    } finally {
      if (downloadEntry) {
        downloadEntry.downloading = false;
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

  const downloadEntry: ActiveAiDownload = {
    controller: new DownloadPauseController(),
    downloading: false,
    pausedPosted: false,
    cancelled: false,
  };
  cancelledDownloads.delete(model);
  activeDownloads.set(model, downloadEntry);

  try {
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

  return await withOrtMutex(async () => {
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
  } finally {
    if (activeDownloads.get(model) === downloadEntry) {
      activeDownloads.delete(model);
    }
    downloadEntry.controller.dispose();
  }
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
      const params = lastInitParams.get(modelKey);
      if (!params) {
        throw new Error(`The ${modelKey} model has not been initialized yet.`);
      }
      // The session existed at INIT-ready time but was evicted before this
      // run executed (another heavy model took the shared slot, or a
      // dispose landed in between). Re-initialize from the last INIT
      // params rather than failing the user's run.
      entry = await ensureModelInit(
        modelKey,
        params.modelUrl,
        params.preferredEngine,
        params.forceWasm,
        params.skipWebgpu
      );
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
    lastInitParams.set(data.model, {
      modelUrl: data.modelUrl,
      preferredEngine: data.preferredEngine,
      forceWasm: data.forceWasm === true,
      skipWebgpu: data.skipWebgpu === true,
    });
    void enqueueForModel(data.model, () =>
      ensureModelInit(
        data.model,
        data.modelUrl,
        data.preferredEngine,
        data.forceWasm === true,
        data.skipWebgpu === true
      ).then(() => undefined)
    ).catch((error) => {
      if (isDownloadPaused(error)) return;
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

  if (data.type === 'PAUSE_DOWNLOAD') {
    const entry = activeDownloads.get(data.model);
    if (!entry) {
      post({ type: 'PAUSED', model: data.model });
      return;
    }
    entry.controller.pause();
    if (!entry.downloading && !entry.pausedPosted) {
      entry.pausedPosted = true;
      post({ type: 'PAUSED', model: data.model });
    }
    return;
  }

  if (data.type === 'RESUME_DOWNLOAD') {
    activeDownloads.get(data.model)?.controller.resume();
    return;
  }

  if (data.type === 'CANCEL_DOWNLOAD') {
    const entry = activeDownloads.get(data.model);
    if (entry) {
      entry.cancelled = true;
      cancelledDownloads.add(data.model);
      entry.controller.dispose();
      activeDownloads.delete(data.model);
    }
    return;
  }

  if (data.type === 'RUN') {
    const modelKey = data.model ?? lastActiveModel ?? 'objectRemover';
    void enqueueForModel(modelKey, () =>
      runInference(data.id, data.model, data.feeds, data.outputNames)
    ).catch((error) => {
      if (isDownloadPaused(error)) return;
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
