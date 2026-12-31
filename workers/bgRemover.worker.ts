/// <reference lib="webworker" />

// Transformers.js is loaded at runtime from the CDN (same distribution method
// the app already uses for ONNX Runtime Web). This keeps the bundler from
// pulling the whole onnxruntime-web ESM/wasm asset graph into the worker chunk.
// The main thread pre-caches the bundle in the Cache API and hands a same-origin
// blob URL over via the INIT message, so warm visits never touch the CDN.
import { TRANSFORMERS_CDN, TRANSFORMERS_VERSION } from '../utils/runtime';
import {
  DownloadPauseController,
  DownloadPausedError,
  downloadResumable,
  isDownloadPaused,
  withModelLock,
} from '../utils/downloadResumable';
import { deleteModelPart, readStoredModelPartMeta } from '../utils/modelParts';
import { downloadPercent } from '../utils/modelPartsCore';

interface TransformersModule {
  pipeline: (task: string, model: string, options?: any) => Promise<any>;
  env: any;
}

const nativeImport = new Function('url', 'return import(url)') as (
  url: string
) => Promise<TransformersModule>;

let pipeline: TransformersModule['pipeline'] | undefined;
let env: TransformersModule['env'] | undefined;
let transformersLoading: Promise<void> | null = null;

async function loadTransformers(preferredUrl?: string): Promise<void> {
  if (env && pipeline) return;
  if (!transformersLoading) {
    transformersLoading = (async () => {
      const mod = await nativeImport(preferredUrl || TRANSFORMERS_CDN);
      pipeline = mod.pipeline;
      env = mod.env;

      // Model weights are fetched from the model repository; no local-model lookup.
      env.allowLocalModels = false;
      env.useBrowserCache = true;

      // Intercept ONNX model fetches to check browser cache, stream download with progress, and cache to transformers-cache.
      const originalFetch = env.fetch || (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);
      if (originalFetch) {
        env.fetch = async (input: string | URL | Request, init?: any) => {
          const urlStr = typeof input === 'string' ? input : input instanceof Request ? input.url : input.href;
          const isWeightsRequest = urlStr.endsWith('.onnx') || urlStr.includes('onnx/model') || urlStr.endsWith('chopper.onnx');

          if (isWeightsRequest) {
            const targetUrl = modelUrlOverride || urlStr;
            const isHf = targetUrl.includes('huggingface.co');
            const cache = typeof caches !== 'undefined' ? await caches.open('transformers-cache').catch(() => null) : null;

            // 1. Check cache first
            let cached = await cache?.match(targetUrl);
            if (!cached && targetUrl !== urlStr) {
              cached = await cache?.match(urlStr);
            }
            if (cached) {
              const ab = await cached.arrayBuffer();
              if (ab && ab.byteLength > 100_000) {
                reportWebGpuAssetsReady();
                console.log(`[Pixelify BG] Loaded Chopper model from ${isHf ? 'Hugging Face' : 'public/models'} (Browser Cache): ${(ab.byteLength / (1024 * 1024)).toFixed(1)} MB`);
                return new Response(ab, {
                  status: 200,
                  headers: {
                    'content-type': 'application/octet-stream',
                    'content-length': String(ab.byteLength),
                  },
                });
              }
            }

            // 2. Stream download from remote URL with chunked progress reporting
            console.log(`[Pixelify BG] Downloading Chopper model from ${isHf ? 'Hugging Face' : 'public/models'}: ${targetUrl}`);
            // Resume validation compares the persisted total with expectedTotal,
            // so an existing partial for this URL must supply its real size
            // (the plan's 44 MB is only a fallback estimate).
            const rawChopperPartial = await readStoredModelPartMeta('bg:chopper');
            const chopperExpectedTotal =
              rawChopperPartial &&
              rawChopperPartial.url === targetUrl &&
              rawChopperPartial.total > 0
                ? rawChopperPartial.total
                : 44 * 1024 * 1024;
            post({
              type: 'PROGRESS',
              stage: 'model-download',
              progress: 0,
              loaded: 0,
              total: chopperExpectedTotal,
              isWeights: true,
              model: 'chopper',
              file: 'chopper.onnx',
            });

            await downloadRequest('chopper');
            const controller = new DownloadPauseController();
            beginBgDownload('chopper', controller);

            let blob: Blob;
            let cacheStored = false;
            let locked = false;
            try {
              const result = await withModelLock('bg:chopper', async (hasLock) => {
                const downloaded = await downloadResumable({
                  model: 'bg:chopper',
                  url: targetUrl,
                  expectedTotal: chopperExpectedTotal,
                  persist: hasLock,
                  pauseController: controller,
                  discardForeignPartial: hasLock,
                  onProgress: (loaded, total) => {
                    post({
                      type: 'PROGRESS',
                      stage: 'model-download',
                      progress: Math.min(99, downloadPercent(loaded, total)),
                      loaded,
                      total,
                      isWeights: true,
                      model: 'chopper',
                      file: 'chopper.onnx',
                    });
                  },
                });

                // 3. Save into browser Cache API under both targetUrl and the
                // original transformers request URL.
                let stored = false;
                if (cache && downloaded.size > 100_000) {
                  try {
                    const headers = {
                      'content-type': 'application/octet-stream',
                      'content-length': String(downloaded.size),
                    };
                    await cache.put(targetUrl, new Response(downloaded, { status: 200, headers }));
                    if (urlStr !== targetUrl) {
                      await cache.put(urlStr, new Response(downloaded, { status: 200, headers }));
                    }
                    stored = true;
                  } catch (err) {
                    console.warn('[Pixelify BG] Caching Chopper weights failed (best effort):', err);
                  }
                }
                return { blob: downloaded, stored, locked: hasLock };
              });
              blob = result.blob;
              cacheStored = result.stored;
              locked = result.locked;
            } catch (error) {
              if (isDownloadPaused(error) || controller.paused) {
                postBgPausedOnce('chopper');
              }
              throw error;
            } finally {
              clearBgDownload('chopper');
            }

            if (locked && cacheStored) {
              await deleteModelPart('bg:chopper');
            }

            if (!blob || blob.size === 0) {
              throw new Error('Chopper model weights are empty or could not be read.');
            }

            console.log(`[Pixelify BG] Successfully downloaded and cached Chopper model from ${isHf ? 'Hugging Face' : 'public/models'} (${(blob.size / (1024 * 1024)).toFixed(1)} MB)`);

            reportWebGpuAssetsReady();
            post({
              type: 'PROGRESS',
              stage: 'model-download',
              progress: 100,
              loaded: blob.size,
              total: blob.size,
              isWeights: true,
              model: 'chopper',
              file: 'chopper.onnx',
            });

            return new Response(blob, {
              status: 200,
              headers: {
                'content-type': 'application/octet-stream',
                'content-length': String(blob.size),
              },
            });
          }

          if (urlStr.endsWith('.onnx') || urlStr.includes('onnx/model')) {
            const isHf = urlStr.includes('huggingface.co');
            console.log(`[Pixelify BG] Downloading background remover model from ${isHf ? 'Hugging Face' : 'public/models'}: ${urlStr}`);
          }
          return originalFetch(input, init);
        };
      }

      // Tune ORT WASM threading: multi-thread only when crossOriginIsolated.
      const onnxEnv = env.backends?.onnx;
      if (onnxEnv?.wasm) {
        const cores = (self.navigator as any)?.hardwareConcurrency ?? 4;
        const isolated = (self as any).crossOriginIsolated === true;
        // Leave one core for the page thread. Using every core makes the UI
        // (React renders + scrolling) stutter while inference runs.
        onnxEnv.wasm.numThreads = isolated ? Math.max(1, Math.min(3, cores - 1)) : 1;
      }
    })();
  }
  await transformersLoading;
}

type Engine = 'webgpu' | 'wasm';
type BgModelKey = 'chopper' | 'diablo';
type WorkerMessage = {
  type?: string;
  id?: string | number;
  url?: string;
  model?: BgModelKey;
  forceWasm?: boolean;
  knownWebgpuFailure?: string;
  /** Same-origin blob URL for the transformers.js runtime (main-thread cache). */
  runtimeUrl?: string;
  /** Optional custom model URL from env (e.g. Hugging Face resolve URL for Chopper). */
  modelUrl?: string;
  /** Optional custom model URL from env (e.g. Hugging Face resolve URL for Diablo). */
  diabloModelUrl?: string;
};

const MODEL_ID = 'studioludens/birefnet-lite-512';
const GPU_PROBE_TIMEOUT_MS = 3500;
const WEBGPU_MODEL_INIT_TIMEOUT_MS = 15000;

/* ============================================================
   DIABLO - Studio ultra-precision matting network.
   Runs as a raw ONNX model through onnxruntime-web from CDN.
   Pinned to the exact ORT snapshot transformers.js 4.2.0 ships
   with, so both runtimes share the same engine generation.
   ============================================================ */
const ORT_VERSION = '1.26.0-dev.20260416-b7804b056c';
const ORT_BASE_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const ORT_BUNDLE_URL = `${ORT_BASE_CDN}ort.webgpu.bundle.min.mjs`;
const HF_DEFAULT_DIABLO_URL = 'https://huggingface.co/Joker5800/pixelify/resolve/main/Diablo.onnx';
const LOCAL_DIABLO_MODEL_URL = '/models/Diablo.onnx';
const DEFAULT_DIABLO_MODEL_URL = HF_DEFAULT_DIABLO_URL;
const DIABLO_MODEL_CACHE = 'onnx-models';
const DIABLO_INPUT_SIZE = 1024;
const IMAGENET_MEAN = [0.485, 0.456, 0.406];
const IMAGENET_STD = [0.229, 0.224, 0.225];

/** Set from the INIT message: same-origin blob URL for transformers.js. */
let runtimeUrlOverride: string | undefined;
let modelUrlOverride: string | undefined;
let diabloModelUrlOverride: string | undefined;

/**
 * True when a WebGPU pipeline was used (or attempted) for inference in this
 * worker's lifetime. Once a WebGPU device faults (device lost, buffer mapping
 * failure, OOM), ORT's WebGPU state stays poisoned for this worker, so any
 * subsequent suspicious error must be treated as an engine fault that only a
 * full worker restart + fresh forceWasm worker can recover from.
 */
let webgpuTouched = false;

/** Broad detection of WebGPU engine faults (device lost, OrtRun buffer mapping, OOM...). */
function looksLikeWebgpuFault(message: string): boolean {
  return /webgpu|invalid buffer|device lost|out of memory|buffer mapping|mapping webgpu/i.test(message);
}

const worker = self as DedicatedWorkerGlobalScope;
const post = (message: Record<string, unknown>) => worker.postMessage(message);

interface ActiveBgDownload {
  model: BgModelKey;
  controller: DownloadPauseController;
  downloading: boolean;
  pausedPosted: boolean;
}

interface DownloadGrant {
  resolve: () => void;
  reject: (error: unknown) => void;
}

let activeBgDownload: ActiveBgDownload | null = null;
const downloadGrantResolvers = new Map<BgModelKey, DownloadGrant>();
const pausedNotified = new Set<BgModelKey>();

/** Ask the main thread for the single download slot before any network read. */
function downloadRequest(model: BgModelKey): Promise<void> {
  // A superseded request must not leave its handler waiting forever.
  settleDownloadGrant(
    model,
    new DOMException('Download request superseded.', 'AbortError')
  );
  post({ type: 'DOWNLOAD_REQUEST', model });
  return new Promise<void>((resolve, reject) => {
    downloadGrantResolvers.set(model, { resolve, reject });
  });
}

function settleDownloadGrant(model: BgModelKey, error?: unknown): boolean {
  const pending = downloadGrantResolvers.get(model);
  if (!pending) return false;
  downloadGrantResolvers.delete(model);
  if (error === undefined) pending.resolve();
  else pending.reject(error);
  return true;
}

function beginBgDownload(
  model: BgModelKey,
  controller: DownloadPauseController
): void {
  pausedNotified.delete(model);
  activeBgDownload = {
    model,
    controller,
    downloading: true,
    pausedPosted: false,
  };
}

function clearBgDownload(model?: BgModelKey): void {
  if (!model || activeBgDownload?.model === model) {
    activeBgDownload = null;
  }
}

/** Post PAUSED at most once per attempt on the main thread's behalf. */
function postBgPausedOnce(model: BgModelKey): void {
  if (pausedNotified.has(model)) return;
  pausedNotified.add(model);
  if (activeBgDownload?.model === model) {
    activeBgDownload.pausedPosted = true;
  }
  post({ type: 'PAUSED', model });
}

function requestedBgModel(model: BgModelKey | undefined): BgModelKey {
  if (model === 'chopper' || model === 'diablo') return model;
  return activeBgDownload?.model ?? 'chopper';
}

/**
 * Conservative mobile device detection within Web Worker environment.
 * Note: window, document, and matchMedia are NOT available in Web Workers.
 * Mobile WebGPU often crashes the browser process outright with uncatchable OOM;
 * forcing WASM (Standard) on mobile ensures rock-solid stability.
 */
function isMobileDevice(): boolean {
  const nav = (worker.navigator || self.navigator) as any;
  if (!nav) return false;

  // 1. Modern Client Hints (e.g. Chrome on Android)
  if (nav.userAgentData?.mobile === true) return true;

  const ua = nav.userAgent || '';

  // 2. Mobile User-Agent tokens
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua)) {
    return true;
  }

  // 3. iPad on iOS 13+ (reports as Macintosh desktop UA, but has multi-touch points)
  if (/Macintosh/i.test(ua) && typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 1) {
    return true;
  }

  // 4. Low device memory indicator (<= 3GB RAM is mobile / low-spec)
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 3) {
    return true;
  }

  return false;
}

let removerPromise: Promise<any> | null = null;
let chosenEngine: Engine | null = null;
let preferredEngine: Engine | null = null;
let webgpuAvailable = false;
/** True when the probe adapter exposes shader-f16, i.e. fp16 weights will run fast. */
let webgpuSupportsF16 = false;
let lastWebgpuError: string | null = null;
let initStartedAt = 0;
let markWebGpuAssetsReady: (() => void) | null = null;
let knownWebgpuFailureReason: string | null = null;

function reportWebGpuAssetsReady(): void {
  markWebGpuAssetsReady?.();
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : 'Unknown error';
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (typeof error === 'object' &&
      error !== null &&
      (error as { name?: unknown }).name === 'AbortError')
  );
}

function postStatus(stage: string, extra: Record<string, unknown> = {}) {
  post({ type: 'STATUS', stage, engine: chosenEngine, ...extra });
}

function progressCallback(event: any) {
  // Transformers.js emits progress events while downloading model files. Keep
  // this distinct from model compilation/initialization, which has no % callback.
  if (event?.status === 'progress') {
    const total = Number(event.total || 0);
    const loaded = Number(event.loaded || 0);
    const file = String(event.file || '');
    // Transformers.js downloads several config files (<1MB) and the actual model weights (>5MB or .onnx)
    const isWeights = file.endsWith('.onnx') || total > 5 * 1024 * 1024;
    const progress = total > 0 ? Math.max(0, Math.min(100, Math.round((loaded / total) * 100))) : null;
    if (isWeights && progress === 100) reportWebGpuAssetsReady();
    post({
      type: 'PROGRESS',
      stage: 'model-download',
      ...(progress === null ? {} : { progress }),
      file: event.file,
      loaded,
      total: total || null,
      isWeights,
      model: 'chopper',
    });
  } else if (event?.status) {
    if (event.status === 'done' && String(event.file || '').endsWith('.onnx')) {
      reportWebGpuAssetsReady();
    }
    post({ type: 'STATUS', stage: String(event.status), detail: event.file, model: 'chopper' });
  }
}

/**
 * A time-bounded WebGPU probe. requestAdapter() alone can report an adapter
 * even when device creation is not possible, so also try requestDevice().
 * This is only a capability probe; pipeline initialization is the real test.
 */
async function detectWebGPU(timeoutMs = GPU_PROBE_TIMEOUT_MS): Promise<boolean> {
  const gpu = (worker.navigator as any)?.gpu;
  if (!gpu || typeof gpu.requestAdapter !== 'function') return false;

  let adapter: any = null;
  try {
    let adapterTimeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      adapter = await Promise.race([
        gpu.requestAdapter(),
        new Promise<null>((resolve) => {
          adapterTimeoutId = setTimeout(() => resolve(null), timeoutMs);
        }),
      ]);
    } finally {
      if (adapterTimeoutId !== undefined) clearTimeout(adapterTimeoutId);
    }
    if (!adapter) return false;
    try {
      webgpuSupportsF16 = typeof adapter.features?.has === 'function' && adapter.features.has('shader-f16');
    } catch {
      webgpuSupportsF16 = false;
    }

    let timedOut = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const devicePromise: Promise<any> = adapter.requestDevice();
    // If requestDevice resolves after the timeout, destroy the late probe device.
    void devicePromise.then((device) => {
      if (timedOut) {
        try { device?.destroy?.(); } catch { /* best effort */ }
      }
    }).catch(() => undefined);

    const device = await Promise.race([
      devicePromise,
      new Promise<null>((resolve) => {
        timeoutId = setTimeout(() => {
          timedOut = true;
          resolve(null);
        }, timeoutMs);
      }),
    ]);
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    if (!device) return false;
    try { device.destroy?.(); } catch { /* probe cleanup is best effort */ }
    return true;
  } catch {
    return false;
  }
}

async function createPipeline(engine: Engine): Promise<any> {
  await loadTransformers(runtimeUrlOverride);
  const activeModel = modelUrlOverride ? 'Chopper (Custom Hugging Face)' : MODEL_ID;
  postStatus('loading-model', { requestedEngine: engine, model: activeModel });
  // fp16 is the single biggest inference win for the default model: half the
  // weights to fetch, half the VRAM, and roughly 2x the matmul throughput on
  // GPUs with shader-f16. Custom weight URLs are always fp32, and CPU/WASM has
  // no fast fp16 path, so those keep fp32.
  const dtype = engine === 'webgpu' && !modelUrlOverride && webgpuSupportsF16 ? 'fp16' : 'fp32';
  return pipeline!('background-removal', MODEL_ID, {
    device: engine,
    dtype,
    progress_callback: progressCallback,
  } as any);
}

/**
 * Bound only WebGPU model compilation. The timer starts after the weight file
 * is available, so a slow first download does not trigger the CPU fallback.
 */
async function createWebGpuPipelineWithTimeout(): Promise<any> {
  let resolveAssetsReady!: () => void;
  const assetsReady = new Promise<void>((resolve) => { resolveAssetsReady = resolve; });
  let assetsReadyReported = false;
  markWebGpuAssetsReady = () => {
    if (assetsReadyReported) return;
    assetsReadyReported = true;
    resolveAssetsReady();
  };

  let timedOut = false;
  let settled = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const pipelinePromise = createPipeline('webgpu');
  const timeoutPromise = assetsReady.then(() => new Promise<never>((_, reject) => {
    if (settled) return;
    timeoutId = setTimeout(() => {
      timedOut = true;
      const error = new Error(`WebGPU model initialization exceeded ${WEBGPU_MODEL_INIT_TIMEOUT_MS}ms after model assets were ready.`);
      (error as any).webgpuInitTimeout = true;
      reject(error);
    }, WEBGPU_MODEL_INIT_TIMEOUT_MS);
  }));

  // A timed-out pipeline may still resolve later. Release it instead of
  // keeping an abandoned GPU session resident alongside the WASM fallback.
  void pipelinePromise.then((remover) => {
    if (timedOut) void disposePipeline(remover);
  }).catch(() => undefined);

  try {
    return await Promise.race([pipelinePromise, timeoutPromise]);
  } finally {
    settled = true;
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    markWebGpuAssetsReady = null;
  }
}

/** Best-effort release. Transformers.js versions differ in which object exposes dispose(). */
async function disposePipeline(remover: any): Promise<void> {
  if (!remover) return;
  try {
    if (typeof remover.dispose === 'function') {
      await remover.dispose();
    }
  } catch { /* best effort */ }
  try {
    if (typeof remover.model?.dispose === 'function') {
      await remover.model.dispose();
    }
  } catch { /* best effort */ }
  try {
    if (typeof remover.model?.session?.release === 'function') {
      await remover.model.session.release();
    }
  } catch { /* best effort */ }
  try {
    if (Array.isArray(remover.model?.sessions)) {
      for (const s of remover.model.sessions) {
        await s?.release?.();
      }
    }
  } catch { /* best effort */ }
  try {
    if (typeof remover.processor?.dispose === 'function') {
      await remover.processor.dispose();
    }
  } catch { /* best effort */ }
}

/** Complete release of Chopper (Transformers pipeline) from RAM */
async function disposeChopper(): Promise<void> {
  if (!removerPromise) return;
  console.log('[Pixelify BG Worker] 🧹 Unloading Chopper model from RAM...');
  const promise = removerPromise;
  removerPromise = null;
  chosenEngine = null;
  webgpuTouched = false;
  try {
    const remover = await promise;
    await disposePipeline(remover);
    console.log('[Pixelify BG Worker] 🗑️ Chopper model pipeline disposed and released from RAM.');
  } catch (err) {
    console.warn('[Pixelify BG Worker] Chopper dispose encountered error:', err);
  }
}

/**
 * Create WebGPU first, but never treat the probe as proof that this model works.
 * A failed WebGPU pipeline initialization is retried on WASM before giving up.
 * NOTE: deliberately does NOT modify preferredEngine - the engine intent is set
 * once in getRemover() so late-breaking WebGPU faults still classify correctly.
 */
async function createResilientPipeline(preferred: Engine): Promise<any> {
  if (preferred === 'webgpu') {
    postStatus('initializing-webgpu', { requestedEngine: 'webgpu' });
    const initAt = performance.now();
    try {
      const remover = await createWebGpuPipelineWithTimeout();
      chosenEngine = 'webgpu';
      lastWebgpuError = null;
      console.info(`[Pixelify BG Worker] Chopper WebGPU model initialization: ${Math.round(performance.now() - initAt)}ms`);
      postStatus('ready', { engine: 'webgpu' });
      return remover;
    } catch (error) {
      lastWebgpuError = errorMessage(error);
      console.info(`[Pixelify BG Worker] Chopper WebGPU initialization failed after ${Math.round(performance.now() - initAt)}ms; using WASM.`, lastWebgpuError);
      post({
        type: 'ENGINE_FALLBACK',
        from: 'webgpu',
        to: 'wasm',
        stage: 'initialization',
        reason: lastWebgpuError,
        model: 'chopper',
        workerRestartRequired: (error as any)?.webgpuInitTimeout === true,
      });
      postStatus('initializing-wasm', { reason: lastWebgpuError });
    }
  } else {
    postStatus('initializing-wasm', { requestedEngine: 'wasm' });
  }

  const remover = await createPipeline('wasm');
  chosenEngine = 'wasm';
  postStatus('ready', { engine: 'wasm' });
  return remover;
}

async function getRemover(forceWasm = false): Promise<any> {
  // A manual WASM override must not silently reuse a previously-created GPU pipeline.
  if (forceWasm && removerPromise && chosenEngine === 'webgpu') {
    const oldPromise = removerPromise;
    removerPromise = null;
    chosenEngine = null;
    webgpuTouched = false;
    try { await disposePipeline(await oldPromise); } catch { /* ignore failed old init */ }
  }

  if (!removerPromise) {
    const promise = (async () => {
      const isMobile = isMobileDevice();
      const probeStartedAt = performance.now();
      const hasWebGpu = forceWasm
        ? !!knownWebgpuFailureReason
        : await detectWebGPU();
      console.info(`[Pixelify BG Worker] Chopper WebGPU preflight: ${Math.round(performance.now() - probeStartedAt)}ms, available=${hasWebGpu}`);
      webgpuAvailable = hasWebGpu;

      // Mobile devices enforce WASM (Standard CPU) to prevent uncatchable tab crashes/OOM
      const engine: Engine = (forceWasm || isMobile) ? 'wasm' : (hasWebGpu ? 'webgpu' : 'wasm');
      // The engine *intent* decides whether post-failure errors count as WebGPU
      // faults. Never overwrite it later (createResilientPipeline must not).
      preferredEngine = engine;
      const fallbackReason = isMobile && hasWebGpu
        ? 'Mobile device detected: using Standard (CPU) mode to prevent browser memory crashes.'
        : forceWasm ? knownWebgpuFailureReason || undefined : undefined;

      post({
        type: 'CAPABILITIES',
        engine,
        webgpuAvailable,
        forceWasm,
        isMobile,
        model: 'chopper',
        reason: fallbackReason,
      });
      return createResilientPipeline(engine);
    })();
    removerPromise = promise;
    try {
      return await promise;
    } catch (error) {
      // Do not cache rejected promises: a later INIT can retry.
      if (removerPromise === promise) removerPromise = null;
      chosenEngine = null;
      throw error;
    }
  }
  return removerPromise;
}

/**
 * If the GPU dies during inference (device lost, unsupported operator, driver
 * reset, memory pressure), replace the pipeline with WASM and retry this image
 * exactly once. WASM errors are surfaced rather than retried forever.
 */
async function runInference(inputBlob: Blob, forceWasm = false, existingRemover?: any): Promise<any> {
  const remover = existingRemover || (await getRemover(forceWasm));
  if (chosenEngine === 'webgpu') webgpuTouched = true;
  try {
    return await remover(inputBlob);
  } catch (error) {
    if (chosenEngine !== 'webgpu') throw error;

    lastWebgpuError = errorMessage(error);
    post({
      type: 'ENGINE_FALLBACK',
      from: 'webgpu',
      to: 'wasm',
      stage: 'inference',
      reason: lastWebgpuError,
      model: 'chopper',
    });
    postStatus('recovering-with-wasm', { reason: lastWebgpuError });

    try {
      await disposePipeline(remover);
      removerPromise = null;
      chosenEngine = null;
      const wasmRemover = await createResilientPipeline('wasm');
      removerPromise = Promise.resolve(wasmRemover);
      webgpuTouched = false;
      return await wasmRemover(inputBlob);
    } catch (fallbackError) {
      // The in-worker WASM recovery failed: the ORT runtime (or shared env) is
      // too damaged to recover here. Mark the error so the main thread
      // terminates this worker and recreates a fresh forceWasm worker.
      const err = fallbackError instanceof Error ? fallbackError : new Error(errorMessage(fallbackError));
      (err as any).engineFailed = true;
      throw err;
    }
  }
}

async function loadInputBlob(url: string): Promise<Blob> {
  if (typeof url !== 'string' || !url) throw new Error('REMOVE_BG requires a valid image URL.');
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not read input image (HTTP ${response.status}).`);
  const blob = await response.blob();
  if (!blob.size) throw new Error('The selected image is empty or could not be read.');
  return blob;
}

/* ============================================================
   DIABLO runtime (raw ORT session over Studio 1024 ONNX weights)
   ============================================================ */

let ortModulePromise: Promise<any> | null = null;

/** Import onnxruntime-web bundle and pin its WASM artifact paths. */
async function loadOrtRuntime(): Promise<any> {
  if (!ortModulePromise) {
    ortModulePromise = (async () => {
      const ort = await nativeImport(ORT_BUNDLE_URL) as any;
      const mod = ort.default ?? ort;
      if (mod?.env?.wasm) {
        // Must match the pinned webgpu bundle (asyncify build exports webgpuInit).
        mod.env.wasm.wasmPaths = {
          mjs: `${ORT_BASE_CDN}ort-wasm-simd-threaded.asyncify.mjs`,
          wasm: `${ORT_BASE_CDN}ort-wasm-simd-threaded.asyncify.wasm`,
        };
        const cores = (self.navigator as any)?.hardwareConcurrency ?? 4;
        const isolated = (self as any).crossOriginIsolated === true;
        mod.env.wasm.numThreads = isolated ? Math.max(1, Math.min(3, cores - 1)) : 1;
        mod.env.logLevel = 'warning';
      }
      if (!mod?.InferenceSession?.create) {
        throw new Error('On-device runtime failed to initialize (ORT module incomplete).');
      }
      return mod;
    })().catch((error) => {
      ortModulePromise = null;
      throw error;
    });
  }
  return ortModulePromise;
}

interface DiabloModelSource {
  source: string | Uint8Array;
  cleanup?: () => void;
}

/** Fetch the Diablo weights, preferring the Cache API copy across visits with zero JS heap bloat. */
async function getDiabloModelSource(): Promise<DiabloModelSource> {
  const targetUrl = diabloModelUrlOverride || DEFAULT_DIABLO_MODEL_URL;
  const isAbsolute = targetUrl.startsWith('http://') || targetUrl.startsWith('https://');
  const cacheUrl = isAbsolute ? targetUrl : new URL(targetUrl, self.location.origin).toString();

  console.log(`[Diablo Model] 🔍 Checking browser cache for weights: ${cacheUrl}`);

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(DIABLO_MODEL_CACHE);
      let cached = await cache.match(cacheUrl);
      if (!cached && cacheUrl !== DEFAULT_DIABLO_MODEL_URL) {
        cached = await cache.match(DEFAULT_DIABLO_MODEL_URL);
      }
      if (!cached && cacheUrl !== HF_DEFAULT_DIABLO_URL) {
        cached = await cache.match(HF_DEFAULT_DIABLO_URL);
      }
      if (!cached && cacheUrl !== LOCAL_DIABLO_MODEL_URL) {
        cached = await cache.match(LOCAL_DIABLO_MODEL_URL);
      }
      if (!cached) {
        const keys = await cache.keys();
        for (const req of keys) {
          if (req.url.toLowerCase().includes('diablo.onnx') || req.url.toLowerCase().includes('diablo')) {
            cached = await cache.match(req);
            break;
          }
        }
      }
      if (cached) {
        const ab = await cached.arrayBuffer();
        if (ab && ab.byteLength > 100_000) {
          const isHf = cacheUrl.includes('huggingface.co');
          console.log(`[Diablo Model] 📦 Cache Hit! Loaded Diablo model weights from browser cache: ${(ab.byteLength / (1024 * 1024)).toFixed(2)} MB (${isHf ? 'Hugging Face' : 'public/models'})`);
          return {
            source: new Uint8Array(ab),
          };
        }
      }
    } catch { /* cache unavailable; stream from network */ }
  }

  const isHf = targetUrl.includes('huggingface.co');
  console.log(`[Diablo Model] 🌐 Cache Miss. Downloading Diablo weights from: ${targetUrl} (${isHf ? 'Hugging Face' : 'public/models'})`);

  const DEFAULT_DIABLO_SIZE = 200 * 1024 * 1024;
  const fallbackUrl = isHf ? LOCAL_DIABLO_MODEL_URL : HF_DEFAULT_DIABLO_URL;
  const rawPartial = await readStoredModelPartMeta('bg:diablo');
  const candidates = [targetUrl, fallbackUrl].filter(Boolean);
  if (rawPartial?.url && candidates.includes(rawPartial.url)) {
    candidates.sort((a, b) =>
      a === rawPartial.url ? -1 : b === rawPartial.url ? 1 : 0
    );
  }
  // Resume validation compares the persisted total with expectedTotal, so a
  // candidate's existing partial must supply its real size.
  const expectedTotalFor = (candidate: string): number =>
    rawPartial &&
    rawPartial.url === candidate &&
    rawPartial.total > 0
      ? rawPartial.total
      : DEFAULT_DIABLO_SIZE;

  post({
    type: 'PROGRESS',
    stage: 'model-download',
    progress: 0,
    loaded: 0,
    total: expectedTotalFor(candidates[0] ?? targetUrl),
    isWeights: true,
    model: 'diablo',
    file: 'Diablo.onnx',
  });

  await downloadRequest('diablo');
  const controller = new DownloadPauseController();
  beginBgDownload('diablo', controller);

  try {
    const result = await withModelLock('bg:diablo', async (locked) => {
      let lastError: unknown = null;
      for (const candidate of candidates) {
        try {
          const blob = await downloadResumable({
            model: 'bg:diablo',
            url: candidate,
            expectedTotal: expectedTotalFor(candidate),
            persist: locked,
            pauseController: controller,
            // Keep a failed candidate's partial so a later attempt can resume
            // it instead of starting that URL from zero.
            discardForeignPartial: false,
            onProgress: (loaded, total) => {
              post({
                type: 'PROGRESS',
                stage: 'model-download',
                progress: Math.min(99, downloadPercent(loaded, total)),
                loaded,
                total,
                isWeights: true,
                model: 'diablo',
                file: 'Diablo.onnx',
              });
            },
          });

          if (blob.size === 0) {
            throw new Error('Diablo weights are empty or could not be read.');
          }

          let stored = false;
          if (typeof caches !== 'undefined') {
            try {
              const cache = await caches.open(DIABLO_MODEL_CACHE);
              const headers = {
                'content-type': 'application/octet-stream',
                'content-length': String(blob.size),
              };
              // One canonical entry is enough: the lookup above matches any
              // cached Diablo request. Extra aliases cost a full ~222 MB copy.
              const storedUrl =
                candidate.startsWith('http://') || candidate.startsWith('https://')
                  ? candidate
                  : new URL(candidate, self.location.origin).toString();
              await cache.put(storedUrl, new Response(blob, { status: 200, headers }));
              stored = true;
              console.log(`[Diablo Model] 💾 Successfully saved Diablo weights into Cache API ("${DIABLO_MODEL_CACHE}")`);
            } catch { /* storage full or blocked - cache is best-effort */ }
          }

          return { blob, locked, stored };
        } catch (error) {
          // A pause/cancel must never fall through to the next candidate.
          if (isDownloadPaused(error) || controller.paused || isAbortError(error)) {
            throw error;
          }
          lastError = error;
          console.warn(`[Diablo Model] ⚠️ ${candidate} failed (${errorMessage(error)}). Trying the next candidate...`);
        }
      }
      throw lastError instanceof Error
        ? lastError
        : new Error('Could not fetch Diablo weights from any candidate URL.');
    });

    if (result.locked && result.stored) {
      await deleteModelPart('bg:diablo');
    }

    const downloadedBytes = new Uint8Array(await result.blob.arrayBuffer());
    if (!downloadedBytes || downloadedBytes.byteLength === 0) {
      throw new Error('Diablo weights are empty or could not be read.');
    }

    console.log(`[Diablo Model] ✅ Diablo weights download completed: ${(downloadedBytes.byteLength / (1024 * 1024)).toFixed(2)} MB`);

    post({
      type: 'PROGRESS',
      stage: 'model-download',
      progress: 100,
      loaded: downloadedBytes.byteLength,
      total: downloadedBytes.byteLength,
      isWeights: true,
      model: 'diablo',
      file: 'Diablo.onnx',
    });

    return {
      source: downloadedBytes,
    };
  } catch (error) {
    if (isDownloadPaused(error) || (controller.paused && isAbortError(error))) {
      postBgPausedOnce('diablo');
    }
    throw error;
  } finally {
    clearBgDownload('diablo');
  }
}

async function createOrtSessionSafe(ort: any, source: string | Uint8Array, options: any): Promise<any> {
  if (typeof source === 'string') {
    try {
      return await ort.InferenceSession.create(source, options);
    } catch (err: any) {
      if (source.startsWith('blob:')) {
        console.warn('[Diablo Model] Blob URL session creation failed, reading array buffer fallback:', err?.message);
        const res = await fetch(source);
        const ab = await res.arrayBuffer();
        return await ort.InferenceSession.create(new Uint8Array(ab), options);
      }
      throw err;
    }
  }
  return await ort.InferenceSession.create(source, options);
}

let diabloSessionPromise: Promise<{ session: any; engine: Engine }> | null = null;

/** Create the Diablo ORT session; prefers WebGPU, falls back to WASM. */
async function ensureDiabloSession(forceWasm = false): Promise<{ session: any; engine: Engine }> {
  if (forceWasm && diabloSessionPromise) {
    const currentPromise = diabloSessionPromise;
    diabloSessionPromise = null;
    try {
      const { session, engine } = await currentPromise;
      if (engine === 'webgpu') {
        await session?.release?.();
      } else {
        diabloSessionPromise = currentPromise;
      }
    } catch { /* best effort */ }
  }

  if (!diabloSessionPromise) {
    diabloSessionPromise = (async () => {
      const ort = await loadOrtRuntime();

      // Mobile devices are pinned to WASM to avoid uncatchable GPU OOM crashes.
      const isMobile = isMobileDevice();
      const probeStartedAt = performance.now();
      const hasWebGpu = (isMobile || forceWasm)
        ? !!knownWebgpuFailureReason
        : await detectWebGPU();
      console.info(`[Pixelify BG Worker] Diablo WebGPU preflight: ${Math.round(performance.now() - probeStartedAt)}ms, available=${hasWebGpu}`);
      const ep: Engine = (isMobile || forceWasm) ? 'wasm' : hasWebGpu ? 'webgpu' : 'wasm';
      webgpuAvailable = hasWebGpu;

      post({
        type: 'CAPABILITIES',
        engine: ep,
        webgpuAvailable,
        forceWasm,
        isMobile,
        model: 'diablo',
        reason: isMobile && hasWebGpu
          ? 'Mobile device detected: using Standard (CPU) mode to prevent browser memory crashes.'
          : forceWasm ? knownWebgpuFailureReason || undefined : undefined,
      });

      console.log(`[Diablo Model] 🧠 Initializing ONNX session (preferred engine: ${ep}, WebGPU available: ${hasWebGpu})...`);
      const modelSource = await getDiabloModelSource();

      try {
        if (ep === 'webgpu') {
          postStatus('initializing-webgpu', { model: 'diablo' });
          try {
            console.log(`[Diablo Model] ⚡ Creating WebGPU ONNX InferenceSession (graphOptimizationLevel: 'all')...`);
            // WebGPU only: listing 'wasm' as a second EP makes ORT materialise a
            // second copy of all ~222 MB of weights for a fallback it never uses
            // (the WASM retry below builds its own session instead).
            const sessionOptions: any = {
              executionProviders: ['webgpu'],
              graphOptimizationLevel: 'all',
            };
            const initAt = performance.now();
            const sessionPromise = createOrtSessionSafe(ort, modelSource.source, sessionOptions);
            let timedOut = false;
            let timeoutId: ReturnType<typeof setTimeout> | undefined;
            void sessionPromise.then((session) => {
              if (timedOut) void session?.release?.();
            }).catch(() => undefined);
            const timeoutPromise = new Promise<never>((_, reject) => {
              timeoutId = setTimeout(() => {
                timedOut = true;
                const error = new Error(`WebGPU Diablo session initialization exceeded ${WEBGPU_MODEL_INIT_TIMEOUT_MS}ms after model assets were ready.`);
                (error as any).webgpuInitTimeout = true;
                reject(error);
              }, WEBGPU_MODEL_INIT_TIMEOUT_MS);
            });
            let session: any;
            try {
              session = await Promise.race([sessionPromise, timeoutPromise]);
            } finally {
              if (timeoutId !== undefined) clearTimeout(timeoutId);
            }
            console.log(`[Diablo Model] ✅ WebGPU ONNX session created successfully!`);
            console.info(`[Pixelify BG Worker] Diablo WebGPU model initialization: ${Math.round(performance.now() - initAt)}ms`);
            return { session, engine: 'webgpu' as Engine };
          } catch (error) {
            lastWebgpuError = errorMessage(error);
            console.info('[Pixelify BG Worker] Diablo WebGPU initialization failed; switching to WASM.', lastWebgpuError);
            console.warn('[Diablo Model] ⚠️ WebGPU session create failed, falling back to WASM:', lastWebgpuError);
            post({
              type: 'ENGINE_FALLBACK',
              from: 'webgpu',
              to: 'wasm',
              stage: 'diablo-initialization',
              reason: lastWebgpuError,
              model: 'diablo',
              workerRestartRequired: (error as any)?.webgpuInitTimeout === true,
            });
          }
        }
        postStatus('initializing-wasm', { model: 'diablo' });
        console.log(`[Diablo Model] ☕ Creating WASM ONNX InferenceSession (graphOptimizationLevel: 'all')...`);
        const wasmOptions: any = {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'all',
          // BiRefNet at 1024² needs enormous activation buffers. The default
          // CPU arena + memory pattern keep the peak allocation alive for the
          // whole session (multi-GB in a WASM heap that never shrinks), so trade
          // a little speed for memory that is actually returned after a run.
          enableCpuMemArena: false,
          enableMemPattern: false,
        };
        let wasmSource = modelSource.source;
        if (wasmSource instanceof Uint8Array && wasmSource.byteLength === 0) {
          console.log('[Diablo Model] Re-fetching fresh weights for WASM fallback...');
          const fresh = await getDiabloModelSource();
          wasmSource = fresh.source;
        }
        const session = await createOrtSessionSafe(ort, wasmSource, wasmOptions);
        console.log(`[Diablo Model] ✅ WASM ONNX session created successfully!`);
        return { session, engine: 'wasm' as Engine };
      } finally {
        modelSource.cleanup?.();
      }
    })().catch((error) => {
      diabloSessionPromise = null;
      throw error;
    });
  }
  return diabloSessionPromise;
}

/** Release Diablo GPU/WASM resources and ONNX session from RAM. */
async function disposeDiabloSession(): Promise<void> {
  if (!diabloSessionPromise) return;
  console.log('[Pixelify BG Worker] 🧹 Unloading Diablo model from RAM...');
  const promise = diabloSessionPromise;
  diabloSessionPromise = null;
  try {
    const { session } = await promise;
    await session?.release?.();
    console.log('[Pixelify BG Worker] 🗑️ Diablo ONNX session released and freed from RAM.');
  } catch (err) {
    console.warn('[Pixelify BG Worker] Diablo release encountered error:', err);
  }
}

/** Normalize RGBA pixels into the NCHW ImageNet-normalized Diablo input. */
function buildDiabloInput(rgba: Uint8ClampedArray): Float32Array {
  const size = DIABLO_INPUT_SIZE * DIABLO_INPUT_SIZE;
  const input = new Float32Array(3 * size);
  for (let px = 0; px < size; px++) {
    const r = rgba[px * 4] / 255;
    const g = rgba[px * 4 + 1] / 255;
    const b = rgba[px * 4 + 2] / 255;
    input[px] = (r - IMAGENET_MEAN[0]) / IMAGENET_STD[0];
    input[size + px] = (g - IMAGENET_MEAN[1]) / IMAGENET_STD[1];
    input[2 * size + px] = (b - IMAGENET_MEAN[2]) / IMAGENET_STD[2];
  }
  return input;
}

/** Sigmoid mask → RGBA cutout PNG (mask upsampled back at original resolution). */
async function composeDiabloCutout(bitmap: ImageBitmap, mask: Float32Array): Promise<Blob> {
  const width = bitmap.width;
  const height = bitmap.height;

  if (width === 0 || height === 0) throw new Error('The selected image is empty or could not be read.');

  // 1. Mask plane: paint sigmoid values as alpha into 1024x1024 mask canvas
  const maskCanvas = new OffscreenCanvas(DIABLO_INPUT_SIZE, DIABLO_INPUT_SIZE);
  const maskCtx = maskCanvas.getContext('2d')!;
  const maskData = maskCtx.createImageData(DIABLO_INPUT_SIZE, DIABLO_INPUT_SIZE);
  for (let px = 0; px < mask.length; px++) {
    const a = Math.max(0, Math.min(255, Math.round(mask[px] * 255)));
    maskData.data[px * 4] = 255;
    maskData.data[px * 4 + 1] = 255;
    maskData.data[px * 4 + 2] = 255;
    maskData.data[px * 4 + 3] = a;
  }
  maskCtx.putImageData(maskData, 0, 0);

  // 2. Hardware-accelerated composite using destination-in:
  // Draw original image, then apply smooth alpha mask in one native pass.
  // Zero 80MB JS ImageData buffers, zero 20-million-pixel JS loops!
  const outCanvas = new OffscreenCanvas(width, height);
  const outCtx = outCanvas.getContext('2d')!;
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  // Draw original image (RGB)
  outCtx.drawImage(bitmap, 0, 0, width, height);

  // Mask transparent cutout directly via destination-in
  outCtx.globalCompositeOperation = 'destination-in';
  outCtx.drawImage(maskCanvas, 0, 0, width, height);

  bitmap.close?.();

  const blob = await outCanvas.convertToBlob({ type: 'image/png' });

  // Free OffscreenCanvas allocations immediately
  maskCanvas.width = 0;
  maskCanvas.height = 0;
  outCanvas.width = 0;
  outCanvas.height = 0;

  if (!blob || blob.size === 0) throw new Error('Background removal produced an empty image.');
  console.log(`[Diablo Model] ✂️ Cutout PNG blob generated: ${(blob.size / 1024).toFixed(1)} KB (${width}x${height}px)`);
  return blob;
}

/** Preprocess at native decode → Diablo session → mask composition. */
async function runDiabloSession(session: any, inputBlob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(inputBlob);
  if (!bitmap.width || !bitmap.height) {
    bitmap.close?.();
    throw new Error('The selected image is empty or could not be read.');
  }

  console.log(`[Diablo Model] 🖼️ Input image decoded: ${bitmap.width}x${bitmap.height}px. Preprocessing to ${DIABLO_INPUT_SIZE}x${DIABLO_INPUT_SIZE} tensor...`);

  const preCanvas = new OffscreenCanvas(DIABLO_INPUT_SIZE, DIABLO_INPUT_SIZE);
  const preCtx = preCanvas.getContext('2d', { willReadFrequently: true })!;
  preCtx.imageSmoothingEnabled = true;
  preCtx.imageSmoothingQuality = 'high';
  preCtx.drawImage(bitmap, 0, 0, DIABLO_INPUT_SIZE, DIABLO_INPUT_SIZE);
  const rgba = preCtx.getImageData(0, 0, DIABLO_INPUT_SIZE, DIABLO_INPUT_SIZE).data;
  // Free preprocessing canvas backing buffer immediately after extracting pixel data
  preCanvas.width = 0;
  preCanvas.height = 0;

  const ort = await loadOrtRuntime();
  const inputTensor = new ort.Tensor('float32', buildDiabloInput(rgba), [1, 3, DIABLO_INPUT_SIZE, DIABLO_INPUT_SIZE]);
  const inName = session.inputNames?.[0] || 'input.1';
  const feeds: Record<string, any> = { [inName]: inputTensor };
  console.log(`[Diablo Model] ⚡ Running Diablo ONNX neural inference...`);
  const inferStart = performance.now();
  const output = await session.run(feeds);
  const inferMs = Math.round(performance.now() - inferStart);
  const outName = session.outputNames?.[0] ?? Object.keys(output)[0];
  const rawMask = output[outName]?.data as Float32Array;
  if (!rawMask || rawMask.length !== DIABLO_INPUT_SIZE * DIABLO_INPUT_SIZE) {
    throw new Error('Diablo produced an unexpected mask output shape.');
  }
  const maskData = new Float32Array(rawMask);

  // Release intermediate GPU/WASM tensor buffers from RAM
  try { inputTensor?.dispose?.(); } catch { }
  try { output[outName]?.dispose?.(); } catch { }

  console.log(`[Diablo Model] 🎭 Segmentation mask generated in ${inferMs}ms (${maskData.length} floats). Compositing transparent PNG at original resolution (${bitmap.width}x${bitmap.height}px)...`);

  return composeDiabloCutout(bitmap, maskData);
}

/** Full Diablo inference pass: preprocess → ORT session → mask → PNG.
 *  A WebGPU device fault during inference is retried once on WASM (same
 *  resilience contract as the chopper pipeline). */
async function runDiabloSessionSafe(info: { session: any; engine: Engine }, inputBlob: Blob): Promise<{ blob: Blob; engine: Engine }> {
  try {
    const blob = await runDiabloSession(info.session, inputBlob);
    return { blob, engine: info.engine };
  } catch (error) {
    if (info.engine !== 'webgpu') throw error;

    const message = errorMessage(error);
    lastWebgpuError = message;
    console.warn(`[Diablo Model] ⚠️ WebGPU inference error: ${message}. Retrying on WASM...`);
    post({
      type: 'ENGINE_FALLBACK',
      from: 'webgpu',
      to: 'wasm',
      stage: 'diablo-inference',
      reason: message,
      model: 'diablo',
    });
    // WebGPU device faults poison the device for ORT; rebuild on WASM once.
    await disposeDiabloSession();
    const wasm = await ensureDiabloSession(true);
    const blob = await runDiabloSession(wasm.session, inputBlob);
    return { blob, engine: 'wasm' };
  }
}

/** Diablo REMOVE_BG pass with job staging that mirrors the chopper path. */
async function handleDiabloRemoval(data: WorkerMessage, id?: string | number): Promise<void> {
  const startedAt = performance.now();
  console.log(`[Diablo Model] 🚀 Starting Diablo removal pipeline for job "${id}"`);
  // Ensure Chopper model pipeline is freed from RAM while Diablo runs
  await disposeChopper();
  try {
    if (data.diabloModelUrl && data.diabloModelUrl !== diabloModelUrlOverride) {
      diabloModelUrlOverride = data.diabloModelUrl;
    }
    post({ type: 'JOB_STAGE', id, stage: 'reading-image', message: 'Analyzing image data...' });
    postStatus('reading-image', { id, model: 'diablo' });
    const inputBlob = await loadInputBlob(data.url || '');

    post({
      type: 'JOB_STAGE',
      id,
      stage: 'loading-diablo',
      message: 'Summoning Diablo inference weights...',
    });
    postStatus('loading-diablo', { id, model: 'diablo' });
    const sessionInfo = await ensureDiabloSession(data.forceWasm === true);

    post({ type: 'JOB_STAGE', id, stage: 'running-inference', message: 'Diablo matting subject pixels...' });
    postStatus('running-inference', { id, engine: sessionInfo.engine, model: 'diablo' });
    const { blob: output, engine: finalEngine } = await runDiabloSessionSafe(sessionInfo, inputBlob);

    post({ type: 'JOB_STAGE', id, stage: 'encoding-output', message: 'Refining transparent cutout edges...' });
    postStatus('encoding-output', { id, model: 'diablo' });

    console.log(`[Diablo Model] 🏁 Diablo job "${id}" finished successfully in ${Math.round(performance.now() - startedAt)}ms using ${finalEngine}. Outputting result to main thread.`);

    post({
      type: 'DONE',
      id,
      blob: output,
      engine: finalEngine,
      model: 'diablo' as BgModelKey,
      elapsedMs: Math.round(performance.now() - startedAt),
    });
    postStatus('idle');
  } catch (error) {
    if (isDownloadPaused(error)) {
      postBgPausedOnce('diablo');
      return;
    }
    const message = errorMessage(error);
    // Diablo already retried WASM internally before surfacing; anything that
    // still passes through is genuinely failed and must not loop retries.
    post({
      type: 'ERROR',
      id: id ?? null,
      stage: 'remove-bg',
      message,
      model: 'diablo' as BgModelKey,
      engineFailed: false,
    });
  }
}

async function handleMessage(data: WorkerMessage): Promise<void> {
  const { type, id, url, forceWasm, runtimeUrl, modelUrl, diabloModelUrl } = data || {};
  const requestedModel: BgModelKey = data?.model === 'diablo' ? 'diablo' : 'chopper';
  if (data?.knownWebgpuFailure) {
    knownWebgpuFailureReason = data.knownWebgpuFailure;
    webgpuAvailable = true;
  }

  if (type === 'INIT') {
    if (modelUrl && modelUrl !== modelUrlOverride) {
      modelUrlOverride = modelUrl;
    }
    if (diabloModelUrl && diabloModelUrl !== diabloModelUrlOverride) {
      diabloModelUrlOverride = diabloModelUrl;
    }
    if (runtimeUrl && runtimeUrl !== runtimeUrlOverride) {
      // The pipeline may already exist from an earlier INIT created before the
      // blob URL arrived; the override only affects future pipeline creations.
      runtimeUrlOverride = runtimeUrl;
    }
    initStartedAt = performance.now();
    postStatus('checking-webgpu');
    try {
      if (requestedModel === 'diablo') {
        const info = await ensureDiabloSession(forceWasm === true);
        const isMobile = isMobileDevice();
        post({
          type: 'READY',
          engine: info.engine || 'wasm',
          webgpuAvailable,
          model: 'diablo',
          elapsedMs: Math.round(performance.now() - initStartedAt),
          isMobile,
          reason: isMobile && webgpuAvailable
            ? 'Mobile device detected: using Standard (CPU) mode to prevent browser memory crashes.'
            : forceWasm ? knownWebgpuFailureReason || undefined : undefined,
        });
      } else {
        const remover = await getRemover(forceWasm === true);
        const isMobile = isMobileDevice();
        // getRemover resolves only when a usable pipeline has actually initialized.
        post({
          type: 'READY',
          engine: chosenEngine || 'wasm',
          webgpuAvailable,
          model: modelUrlOverride ? 'chopper.onnx' : MODEL_ID,
          elapsedMs: Math.round(performance.now() - initStartedAt),
          isMobile,
          reason: isMobile && webgpuAvailable
            ? 'Mobile device detected: using Standard (CPU) mode to prevent browser memory crashes.'
            : forceWasm ? knownWebgpuFailureReason || undefined : undefined,
        });
        void remover;
      }
    } catch (error) {
      if (isDownloadPaused(error)) {
        postBgPausedOnce(requestedModel);
        return;
      }
      post({
        type: 'ERROR',
        id: id ?? null,
        stage: 'initialization',
        message: errorMessage(error),
        engineFailed: preferredEngine === 'webgpu' || !!lastWebgpuError,
        webgpuAvailable,
        model: requestedModel,
      });
    } finally {
      clearBgDownload(requestedModel);
    }
    return;
  }

  if (type === 'UNLOAD_MODEL') {
    const target = data.model;
    if (target === 'chopper') {
      await disposeChopper();
    } else if (target === 'diablo') {
      await disposeDiabloSession();
    } else {
      await disposeChopper();
      await disposeDiabloSession();
    }
    postStatus('idle');
    return;
  }

  if (type === 'REMOVE_BG') {
    if (requestedModel === 'diablo') {
      console.log(`[Diablo Model] 🎯 Worker received REMOVE_BG: Taking Diablo model for job "${id}"`);
      await handleDiabloRemoval(data, id);
      return;
    }

    // Ensure Diablo session is freed from RAM while Chopper runs
    await disposeDiabloSession();

    const startedAt = performance.now();
    try {
      post({ type: 'JOB_STAGE', id, stage: 'reading-image', message: 'Analyzing image data...' });
      postStatus('reading-image', { id });
      const inputBlob = await loadInputBlob(url || '');

      post({ type: 'JOB_STAGE', id, stage: 'loading-model', message: 'Loading background-removal model...' });
      postStatus('loading-model', { id });
      const remover = await getRemover(forceWasm === true);

      post({ type: 'JOB_STAGE', id, stage: 'running-inference', message: 'Neural network segmenting subject...' });
      postStatus('running-inference', { id, engine: chosenEngine });
      const output = await runInference(inputBlob, forceWasm === true, remover);
      post({ type: 'JOB_STAGE', id, stage: 'encoding-output', message: 'Refining transparent cutout edges...' });
      postStatus('encoding-output', { id });
      if (!output || typeof output.toBlob !== 'function') {
        throw new Error('The background-removal model returned an unsupported output.');
      }
      const blob: Blob = await output.toBlob('image/png');
      try { (output as any).dispose?.(); } catch { }
      if (!blob || blob.size === 0) throw new Error('Background removal produced an empty image.');
      post({
        type: 'DONE',
        id,
        blob,
        engine: chosenEngine,
        model: 'chopper' as BgModelKey,
        elapsedMs: Math.round(performance.now() - startedAt),
      });
      postStatus('idle');
    } catch (error) {
      if (isDownloadPaused(error)) {
        postBgPausedOnce('chopper');
        return;
      }
      const message = errorMessage(error);
      // Classify engine faults the old worker's way: ANY suspicious WebGPU fault
      // (device lost, OrtRun buffer mapping failure, async buffer invalidation
      // surfacing even during toBlob) must escalate to a main-thread restart -
      // terminate this worker, recreate with forceWasm, and replay pending jobs.
      // Note webgpuTouched covers "the webgpu pipeline already produced this
      // output object" cases like a failed output.toBlob() after inference.
      const engineFault =
        (error as any)?.engineFailed === true ||
        (looksLikeWebgpuFault(message) && (chosenEngine === 'webgpu' || webgpuTouched));
      if (engineFault) {
        lastWebgpuError = message;
        post({
          type: 'ENGINE_FALLBACK',
          from: chosenEngine || 'webgpu',
          to: 'wasm',
          stage: 'remove-bg',
          reason: message,
          model: 'chopper',
        });
      }
      post({
        type: 'ERROR',
        id: id ?? null,
        stage: 'remove-bg',
        message,
        model: 'chopper' as BgModelKey,
        engine: chosenEngine,
        engineFailed: engineFault,
      });
    } finally {
      clearBgDownload('chopper');
    }
  }
}

// Serialize commands in this worker. This prevents simultaneous model loads,
// duplicate inference on one pipeline, and a WASM fallback racing another job.
let messageQueue: Promise<void> = Promise.resolve();
worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
  const data = event.data || {};

  // Pause/resume/cancel must bypass the serialized queue: a handler waiting
  // for the next download byte would otherwise deadlock the preempting job.
  if (data.type === 'PAUSE_DOWNLOAD') {
    const model = requestedBgModel(data.model);
    const active =
      activeBgDownload?.model === model ? activeBgDownload : null;
    active?.controller.pause();
    if (active && !active.downloading && !active.pausedPosted) {
      postBgPausedOnce(active.model);
    }
    // A pause before the transfer starts must unwind the handler rather than
    // leave it waiting for a grant the paused job will not receive.
    settleDownloadGrant(model, new DownloadPausedError(`bg:${model}`));
    // No transfer is in flight (still queued, or already compiling): the job
    // can acknowledge the pause immediately. An active transfer posts PAUSED
    // from its own catch after the abort has flushed the partial store.
    if (!active) {
      postBgPausedOnce(model);
    }
    return;
  }

  if (data.type === 'RESUME_DOWNLOAD') {
    activeBgDownload?.controller.resume();
    pausedNotified.delete(requestedBgModel(data.model));
    return;
  }

  if (data.type === 'CANCEL_DOWNLOAD') {
    const model = requestedBgModel(data.model);
    if (activeBgDownload?.model === model) {
      activeBgDownload.controller.dispose();
      activeBgDownload = null;
    }
    pausedNotified.delete(model);
    settleDownloadGrant(
      model,
      new DOMException('Download cancelled.', 'AbortError')
    );
    return;
  }

  if (data.type === 'DOWNLOAD_GRANT') {
    if (data.model) settleDownloadGrant(requestedBgModel(data.model));
    return;
  }

  messageQueue = messageQueue
    .then(() => handleMessage(data))
    .catch((error) => {
      if (isDownloadPaused(error)) {
        postBgPausedOnce(activeBgDownload?.model ?? requestedBgModel(data.model));
        return;
      }
      // Keep the queue alive even if an unexpected error escapes a handler.
      post({ type: 'ERROR', id: data.id ?? null, stage: 'worker', message: errorMessage(error) });
    });
});
