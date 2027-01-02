import type { LiteRtRuntime, UpscalerAccelerator } from './runtime';
import { createOnnxSession, loadOnnxUpscalerRuntime, type OnnxRuntime } from './onnxRuntime';
import { MODELS } from '../../lib/constants';
import type { ModelKey } from '../../types';
import {
  acquireModelDownload,
  cancelModelDownload,
  promoteModelDownload,
  reportModelDownloadProgress,
  type ModelDownloadPriority,
} from '../../services/modelDownloadScheduler';
import {
  DownloadPauseController,
  downloadResumable,
  isDownloadPaused,
  withModelLock,
} from '../downloadResumable';
import { deleteModelPart, readStoredModelPartMeta } from '../modelParts';

export type ModelLoadProgress = (pct: number) => void;
const MODEL_ASSET_REVISION = 'fixed-tile-webgpu-v3';

const inFlightModelBytes = new Map<ModelKey, Promise<Uint8Array>>();
const PRIORITY_RANK: Record<ModelDownloadPriority, number> = {
  background: 1,
  page: 2,
  user: 3,
};
// A user action can join a background load before the transfer has reached the
// scheduler (runtime init, cache probe). Remember the requested priority so the
// first and every later acquire runs at that level.
const priorityRequests = new Map<ModelKey, ModelDownloadPriority>();
const resumeWaiters = new Map<
  string,
  { resolve: () => void; reject: (error: Error) => void }
>();
export interface LiteRtSession {
  model: any;
  ort?: OnnxRuntime;
  worker?: Worker;
  pending?: Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>;
  inputDetails: any[];
  outputDetails: any[];
  __runtime?: 'litert' | 'onnx';
  __engine: UpscalerAccelerator;
  __fallback: boolean;
  __fallbackReason?: string;
  __modelKey: ModelKey;
  fallbackToMainThread?: (reason: unknown) => Promise<void>;
  release: () => void;
}

function isOnnxModel(key: ModelKey): boolean {
  return MODELS[key].runtime === 'onnx' || /\.onnx(?:$|\?)/i.test(MODELS[key].file);
}

function hasDynamicShape(inputDetails: any[], outputDetails: any[]): boolean {
  return [...inputDetails, ...outputDetails].some((detail: any) => Array.from(detail.shape as ArrayLike<number>).some((dim) => dim < 1));
}

async function hasHardwareWebGPU(): Promise<boolean> {
  const gpu = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { gpu?: any }).gpu;
  if (!gpu) return false;
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter || adapter.isFallbackAdapter) return false;
    const info = adapter.info;
    const description = [info?.vendor, info?.architecture, info?.device, info?.description].join(' ').toLowerCase();
    return !/swiftshader|software|llvmpipe|lavapipe/.test(description);
  } catch {
    return false;
  }
}

async function canUseWebGPU(runtime: LiteRtRuntime): Promise<boolean> {
  if (!await runtime.isWebGPUSupported()) return false;
  return hasHardwareWebGPU();
}

function modelUrl(path: string): string {
  if (typeof location === 'undefined') return path;
  const url = new URL(path, location.origin);
  url.searchParams.set('litert', MODEL_ASSET_REVISION);
  return url.href;
}

function getCandidateUrls(path: string): string[] {
  const primary = modelUrl(path);
  const urls: string[] = [];
  if (typeof location !== 'undefined') {
    try {
      const parsed = new URL(primary);
      const filename = parsed.pathname.split('/').pop();
      if (filename && (filename.endsWith('.tflite') || filename.endsWith('.onnx'))) {
        // Only shipped LiteRT models prefer a same-origin copy. ONNX upscalers
        // are remote-only so a stale file in public/models is never fetched.
        if (filename.endsWith('.tflite')) {
          const local = new URL(`/models/${filename}`, location.origin);
          local.searchParams.set('litert', MODEL_ASSET_REVISION);
          // Prefer same-origin assets so a remote override or CDN outage cannot
          // delay a model that is already shipped with the app.
          urls.push(local.href);
        }
        if (!urls.includes(primary)) urls.push(primary);
        const hf = new URL(`https://huggingface.co/Joker5800/pixelify/resolve/main/${filename}`);
        hf.searchParams.set('litert', MODEL_ASSET_REVISION);
        if (hf.href !== primary && !urls.includes(hf.href)) {
          urls.push(hf.href);
        }
      }
    } catch {
      // ignore parsing errors
    }
  }
  if (!urls.includes(primary)) urls.unshift(primary);
  return urls;
}

async function downloadFromCandidates(
  urls: string[],
  key: ModelKey,
  pauseController: DownloadPauseController,
  onProgress?: ModelLoadProgress,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const modelId = `upscaler:${key}`;
  const cache =
    typeof caches !== 'undefined'
      ? await caches.open('litert-upscaler-models-v2').catch(() => null)
      : null;

  return withModelLock(`upscaler:${key}`, async (locked) => {
    const ordered = [...urls];
    if (locked) {
      const partial = await readStoredModelPartMeta(modelId);
      if (partial?.url) {
        const index = ordered.indexOf(partial.url);
        if (index > 0) {
          ordered.splice(index, 1);
          ordered.unshift(partial.url);
        }
      }
    }

    let lastError: Error | null = null;
    for (const url of ordered) {
      const isHf = url.includes('huggingface.co');
      const source = isHf ? 'Hugging Face' : 'local public/models';
      console.log(`[Pixelify Upscaler] Downloading model from ${source}: ${url}`);
      try {
        const blob = await downloadResumable({
          model: modelId,
          url,
          expectedTotal: 0,
          onProgress: (loaded, total) => {
            if (total <= 0) return;
            // Keep the scheduler job alive through the Cache API write; the
            // 100% report (which removes the job) happens after the put.
            if (loaded < total) {
              reportModelDownloadProgress(modelId, loaded, total);
            }
            onProgress?.(Math.round((loaded / total) * 100));
          },
          persist: locked,
          pauseController,
          signal,
        });
        if (cache && blob.size > 100_000) {
          let stored = false;
          try {
            await cache.put(url, new Response(blob));
            stored = true;
          } catch {
            // A Cache API failure must not fail a completed download.
          }
          // Only drop the partial once the bytes are safely in the Cache API;
          // a crash between the two must still leave a resumable copy.
          if (locked && stored) await deleteModelPart(modelId);
        }
        reportModelDownloadProgress(modelId, blob.size, blob.size);
        onProgress?.(100);
        console.log(
          `[Pixelify Upscaler] Successfully downloaded and cached model from ${source} (${(blob.size / 1024 / 1024).toFixed(1)} MB)`
        );
        return new Uint8Array(await blob.arrayBuffer());
      } catch (error) {
        // A pause or external abort must never fall through to the next
        // candidate: the persisted bytes belong to this URL.
        if (
          isDownloadPaused(error) ||
          pauseController.paused ||
          signal?.aborted
        ) {
          throw error;
        }
        lastError = error instanceof Error ? error : new Error(String(error));
        if (ordered.length > 1) {
          console.warn(
            `[Pixelify Upscaler] Failed to fetch model from ${source} (${url}), trying fallback:`,
            error
          );
        }
      }
    }
    throw new Error(
      `Failed to load model file ${MODELS[key].file}: ${lastError?.message || 'Network error'}`
    );
  });
}

function resolvePriority(key: ModelKey, fallback: ModelDownloadPriority): ModelDownloadPriority {
  const requested = priorityRequests.get(key);
  if (!requested || PRIORITY_RANK[requested] <= PRIORITY_RANK[fallback]) return fallback;
  return requested;
}

/**
 * Promotes an upscaler transfer that the current user action is waiting on.
 * Safe to call before the scheduler job exists: the priority is remembered and
 * applied when the transfer starts.
 */
export function promoteUpscalerDownload(
  key: ModelKey,
  priority: ModelDownloadPriority = 'user'
): void {
  const requested = priorityRequests.get(key);
  if (!requested || PRIORITY_RANK[priority] > PRIORITY_RANK[requested]) {
    priorityRequests.set(key, priority);
  }
  promoteModelDownload(`upscaler:${key}`, priority);
}

async function loadModelBytes(
  path: string,
  key: ModelKey,
  priority: ModelDownloadPriority,
  onProgress?: ModelLoadProgress,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const urls = getCandidateUrls(path);
  const cache =
    typeof caches !== 'undefined'
      ? await caches.open('litert-upscaler-models-v2').catch(() => null)
      : null;
  for (const url of urls) {
    const cached = await cache?.match(url);
    if (cached) {
      const bytes = new Uint8Array(await cached.arrayBuffer());
      if (bytes.byteLength > 100_000) {
        const source = url.includes('huggingface.co')
          ? 'Hugging Face'
          : 'local public/models';
        console.log(
          `[Pixelify Upscaler] Loaded model from ${source} (Browser Cache): ${url}`
        );
        onProgress?.(100);
        return bytes;
      }
      await cache?.delete(url);
    }
  }

  const jobId = `upscaler:${key}`;
  const controller = new DownloadPauseController();
  const pauseState: { acknowledge: (() => void) | null } = { acknowledge: null };
  let cancelled = false;
  for (;;) {
    const lease = await acquireModelDownload({
      id: jobId,
      name: MODELS[key].name,
      priority: resolvePriority(key, priority),
      pause: () =>
        new Promise<void>((resolve) => {
          pauseState.acknowledge = resolve;
          controller.pause();
        }),
      resume: () => {
        // The scheduler grants the slot before invoking this callback, so the
        // loop re-acquires and receives the already-active lease.
        controller.resume();
        resumeWaiters.get(jobId)?.resolve();
        resumeWaiters.delete(jobId);
      },
      cancel: () => {
        cancelled = true;
        controller.pause();
        resumeWaiters
          .get(jobId)
          ?.reject(new DOMException('Download cancelled.', 'AbortError'));
        resumeWaiters.delete(jobId);
      },
    });

    try {
      const bytes = await downloadFromCandidates(
        urls,
        key,
        controller,
        onProgress,
        signal
      );
      lease.release();
      return bytes;
    } catch (error) {
      if (cancelled) {
        lease.release();
        throw new DOMException('Download cancelled.', 'AbortError');
      }
      if (!isDownloadPaused(error) && !controller.paused) {
        lease.release();
        if (signal?.aborted) cancelModelDownload(jobId);
        throw error;
      }
      // The helper has flushed the partial. Acknowledge the pause so the
      // preempting transfer can take the slot, then wait for the scheduler to
      // resume this job.
      pauseState.acknowledge?.();
      pauseState.acknowledge = null;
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
        if (signal?.aborted) onAbort();
      });
    }
  }
}

async function modelBytes(
  path: string,
  key: ModelKey,
  priority: ModelDownloadPriority,
  onProgress?: ModelLoadProgress,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const existing = inFlightModelBytes.get(key);
  if (existing) {
    promoteUpscalerDownload(key, priority);
    return existing;
  }
  const promise = loadModelBytes(path, key, priority, onProgress, signal).finally(
    () => {
      if (inFlightModelBytes.get(key) === promise) {
        inFlightModelBytes.delete(key);
        priorityRequests.delete(key);
      }
    }
  );
  inFlightModelBytes.set(key, promise);
  return promise;
}

export async function isUpscalerModelCached(key: ModelKey): Promise<boolean> {
  try {
    const cache = await caches.open('litert-upscaler-models-v2');
    const urls = getCandidateUrls(MODELS[key].file);
    for (const url of urls) {
      if (await cache.match(url)) return true;
    }
    return false;
  }
  catch { return false; }
}

const describeError = (error: unknown) => error instanceof Error ? error.message : String(error);

interface WorkerPlumbing {
  worker: Worker;
  request: (message: Record<string, unknown>, transfer?: Transferable[]) => Promise<any>;
  pending: Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>;
}

function spawnInferenceWorker(): WorkerPlumbing | null {
  if (typeof Worker === 'undefined') return null;
  let worker: Worker;
  try {
    worker = new Worker(new URL('./inference.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
  const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  let requestId = 0;
  worker.onmessage = (event: MessageEvent<any>) => {
    const response = event.data;
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    if (response.type === 'error') request.reject(new Error(response.error));
    else request.resolve(response);
  };
  worker.onerror = (event) => {
    for (const request of pending.values()) request.reject(new Error(event.message || 'LiteRT inference worker failed.'));
    pending.clear();
  };
  const request = (message: Record<string, unknown>, transfer: Transferable[] = []) => new Promise<any>((resolve, reject) => {
    const id = ++requestId;
    pending.set(id, { resolve, reject });
    worker?.postMessage({ ...message, id }, transfer);
  });
  return { worker, request, pending };
}

/** Concrete tile shapes for the dynamic-shape ONNX upscaler models. */
function onnxTileDetails(key: ModelKey) {
  const m = MODELS[key];
  const channels = m.color === 'rgb' ? 3 : 1;
  const tile = m.tileSize;
  return {
    inputShape: [1, channels, tile, tile],
    outputShape: [1, channels, tile * m.scale, tile * m.scale],
  };
}

/** Compiles a session that lives entirely on the page thread (no worker). */
async function compileMainThreadSession(
  runtime: LiteRtRuntime | null, bytes: Uint8Array, key: ModelKey, accelerator: UpscalerAccelerator,
): Promise<LiteRtSession> {
  if (isOnnxModel(key)) {
    const ort = await loadOnnxUpscalerRuntime();
    const model: any = await createOnnxSession(ort, bytes, accelerator);
    try {
      const { inputShape, outputShape } = onnxTileDetails(key);
      const inputDetails = [{ name: model.inputNames?.[0] || 'input', shape: inputShape, type: 'float32' }];
      const outputDetails = [{ name: model.outputNames?.[0] || 'output', shape: outputShape, type: 'float32' }];
      return {
        model,
        ort,
        inputDetails,
        outputDetails,
        __runtime: 'onnx',
        __engine: accelerator,
        __fallback: false,
        __modelKey: key,
        release: () => { void model.release?.(); },
      };
    } catch (error) {
      void model.release?.();
      throw error;
    }
  }
  if (!runtime) throw new Error(`LiteRT runtime is required for model ${key}.`);
  const model: any = await runtime.loadAndCompile(bytes, { accelerator });
  try {
    const inputDetails = model.getInputDetails();
    const outputDetails = model.getOutputDetails();
    if (hasDynamicShape(inputDetails, outputDetails)) {
      throw new Error(`LiteRT.js requires fixed input and output dimensions. ${key} contains a dynamic tensor shape (compile for fixed tile dimensions).`);
    }
    return {
      model,
      inputDetails,
      outputDetails,
      __runtime: 'litert',
      __engine: accelerator,
      __fallback: false,
      __modelKey: key,
      release: () => model.delete?.(),
    };
  } catch (error) {
    model.delete?.();
    throw error;
  }
}

/** Compiles a session that keeps compilation AND execution inside the worker; the page thread only shuttles tile buffers. */
async function createWorkerSession(
  runtime: LiteRtRuntime | null, bytes: Uint8Array, key: ModelKey, accelerator: UpscalerAccelerator,
): Promise<LiteRtSession> {
  const plumbing = spawnInferenceWorker();
  if (!plumbing) throw new Error('Module workers are unavailable in this browser.');
  const { worker, request, pending } = plumbing;
  const onnx = isOnnxModel(key);
  let session: LiteRtSession | undefined;
  try {
    const modelBytesCopy = bytes.slice();
    const initMessage: Record<string, unknown> = {
      type: 'init',
      bytes: modelBytesCopy.buffer,
      accelerator,
      engine: onnx ? 'onnx' : 'litert',
    };
    if (onnx) {
      const { inputShape, outputShape } = onnxTileDetails(key);
      initMessage.inputShape = inputShape;
      initMessage.outputShape = outputShape;
    }
    const ready = await request(initMessage, [modelBytesCopy.buffer]);
    const inputDetails = ready.inputDetails;
    const outputDetails = ready.outputDetails;
    if (!onnx && hasDynamicShape(inputDetails, outputDetails)) {
      throw new Error(`LiteRT.js requires fixed input and output dimensions. ${key} contains a dynamic tensor shape; export this model with fixed dimensions.`);
    }
    session = {
      model: null,
      worker,
      pending,
      inputDetails,
      outputDetails,
      __runtime: onnx ? 'onnx' : 'litert',
      __engine: accelerator,
      __fallback: false,
      __modelKey: key,
      release: () => { worker?.postMessage({ type: 'release' }); worker?.terminate(); session?.model?.delete?.(); pending.clear(); },
    };
    session.fallbackToMainThread = async (reason) => {
      // Re-read the model (usually from the HTTP cache / Cache Storage) instead
      // of closing over `bytes`. Capturing the buffer pinned the full model —
      // tens to hundreds of MB — for the whole session even though the worker
      // already owns its own copy.
      const mainBytes = await modelBytes(MODELS[key].file, key, 'user');
      if (onnx) {
        const mainSession = await compileMainThreadSession(null, mainBytes, key, 'wasm');
        worker?.postMessage({ type: 'release' });
        worker?.terminate();
        pending.clear();
        session!.model = mainSession.model;
        session!.ort = mainSession.ort;
        session!.worker = undefined;
        session!.pending = undefined;
        session!.inputDetails = mainSession.inputDetails;
        session!.outputDetails = mainSession.outputDetails;
        session!.__engine = 'wasm';
        session!.__fallback = true;
        session!.__fallbackReason = reason instanceof Error ? reason.message : String(reason);
        return;
      }
      if (!runtime) throw new Error(`LiteRT runtime is required for model ${key}.`);
      const mainModel: any = await runtime.loadAndCompile(mainBytes, { accelerator: 'wasm' });
      const mainInputs = mainModel.getInputDetails();
      const mainOutputs = mainModel.getOutputDetails();
      if (hasDynamicShape(mainInputs, mainOutputs)) {
        mainModel.delete?.();
        throw new Error(`LiteRT ${key} has a dynamic tensor shape and cannot use the main-thread fallback.`);
      }
      worker?.postMessage({ type: 'release' });
      worker?.terminate();
      pending.clear();
      session!.model = mainModel;
      session!.worker = undefined;
      session!.pending = undefined;
      session!.inputDetails = mainInputs;
      session!.outputDetails = mainOutputs;
      session!.__engine = 'wasm';
      session!.__fallback = true;
      session!.__fallbackReason = reason instanceof Error ? reason.message : String(reason);
    };
    Object.defineProperty(session, 'request', { value: request });
    return session;
  } catch (error) {
    worker?.terminate();
    throw error;
  }
}

/**
 * Builds the strongest session available, always preferring to keep work off
 * the page thread:
 *   1. WebGPU inside the inference worker
 *   2. WebGPU on the page thread (only for browsers/drivers that cannot
 *      initialize WebGPU from a module worker)
 *   3. WASM inside the inference worker
 *   4. WASM on the page thread (browsers without module workers)
 */
export async function createSession(
  runtime: LiteRtRuntime | null, key: ModelKey, preferred?: UpscalerAccelerator,
  onProgress?: ModelLoadProgress, signal?: AbortSignal,
  priority: ModelDownloadPriority = 'user',
): Promise<LiteRtSession> {
  onProgress?.(0);
  const onnx = isOnnxModel(key);
  const bytes = await modelBytes(MODELS[key].file, key, priority, (pct) => onProgress?.(Math.round(pct * .85)), signal);
  let lastError: unknown;
  let fallbackReason: string | undefined;
  const gpuAllowed = preferred !== 'wasm';

  if (gpuAllowed) {
    try {
      const session = await createWorkerSession(runtime, bytes, key, 'webgpu');
      onProgress?.(100);
      return session;
    } catch (error) {
      lastError = error;
      fallbackReason = `Worker WebGPU unavailable for ${key}: ${describeError(error)}`;
      console.warn(`${onnx ? 'ONNX' : 'LiteRT'} WebGPU init failed inside the inference worker for ${key}; retrying with the page-thread GPU.`, error);
    }

    if (onnx ? await hasHardwareWebGPU() : (runtime ? await canUseWebGPU(runtime) : false)) {
      try {
        const session = await compileMainThreadSession(runtime, bytes, key, 'webgpu');
        session.__fallback = true;
        session.__fallbackReason = fallbackReason;
        onProgress?.(100);
        return session;
      } catch (error) {
        lastError = error;
        fallbackReason = `WebGPU compile failed for ${key}: ${describeError(error)}`;
        console.warn(`${onnx ? 'ONNX' : 'LiteRT'} WebGPU compile failed for ${key}; retrying with WASM.`, error);
      }
    }
  }

  try {
    const session = await createWorkerSession(runtime, bytes, key, 'wasm');
    session.__fallback = !!fallbackReason;
    session.__fallbackReason = fallbackReason;
    onProgress?.(100);
    return session;
  } catch (error) {
    lastError = error;
    console.warn(`${onnx ? 'ONNX' : 'LiteRT'} WASM worker setup failed for ${key}; retrying on the page thread.`, error);
  }

  try {
    const session = await compileMainThreadSession(runtime, bytes, key, 'wasm');
    session.__fallback = true;
    session.__fallbackReason = `Worker inference unavailable: ${lastError instanceof Error ? lastError.message : String(lastError)}`;
    onProgress?.(100);
    return session;
  } catch (fallbackError) {
    throw fallbackError instanceof Error ? fallbackError : (lastError instanceof Error ? lastError : new Error(`Could not compile ${onnx ? 'ONNX' : 'LiteRT'} model: ${key}`));
  }
}

/** Resolves the model's declared tile input shape (dynamic dims filled in). */
function resolveTileLayout(session: LiteRtSession, width: number, height: number, channels: number) {
  const input = session.inputDetails[0];
  const shape = Array.from(input.shape as ArrayLike<number>);
  const nhwc = shape.length === 4 && (shape[3] === channels || (shape[3] < 0 && shape[1] !== channels));
  // LiteRT preserves dynamic dimensions as -1 in model metadata. Supply the concrete
  // one-image tile dimensions when constructing the runtime tensor.
  for (let i = 0; i < shape.length; i++) if (shape[i] < 0) {
    if (i === 0) shape[i] = 1;
    else if (shape.length === 4 && nhwc) shape[i] = i === 1 ? height : i === 2 ? width : channels;
    else if (shape.length === 4) shape[i] = i === 1 ? channels : i === 2 ? height : width;
    else shape[i] = 1;
  }
  return { input, shape, nhwc };
}

/** Runs an already-laid-out tile tensor, rebuilding it if the worker dies mid-run. */
async function executeTile(
  runtime: LiteRtRuntime,
  session: LiteRtSession,
  tensorData: Float32Array,
  shape: number[],
  inputName: string,
  rebuild: () => Promise<Float32Array>,
): Promise<Float32Array> {
  if (session.worker) {
    const request = (session as any).request as (message: Record<string, unknown>, transfer?: Transferable[]) => Promise<any>;
    try {
      // The buffer is ours: transfer it instead of copying the tile again.
      const response = await request({
        type: 'run', data: tensorData.buffer, shape, inputName, outputName: session.outputDetails[0].name,
      }, [tensorData.buffer]);
      return new Float32Array(response.data);
    } catch (error) {
      if (!session.fallbackToMainThread) throw error;
      const label = session.__runtime === 'onnx' ? 'ONNX' : 'LiteRT';
      console.warn(`${label} worker inference failed for ${session.__modelKey}; retrying this model on WASM in the page thread.`, error);
      await session.fallbackToMainThread(error);
      return rebuild();
    }
  }

  if (session.__runtime === 'onnx') {
    const ort = session.ort;
    if (!ort) throw new Error('ONNX runtime is unavailable for this session.');
    const inputTensor = new ort.Tensor('float32', tensorData, shape);
    let outputs: any;
    try {
      outputs = await session.model.run({ [inputName]: inputTensor });
      const outputTensor = Array.isArray(outputs) ? outputs[0] : outputs[session.outputDetails[0].name];
      const result = new Float32Array(outputTensor.data as Float32Array);
      return result;
    } finally {
      inputTensor.dispose?.();
      if (outputs && !Array.isArray(outputs)) Object.values(outputs).forEach((tensor: any) => tensor?.dispose?.());
      else if (Array.isArray(outputs)) outputs.forEach((tensor: any) => tensor?.dispose?.());
    }
  }

  if (!runtime) throw new Error('LiteRT runtime is unavailable for this session.');
  const inputTensor = new runtime.Tensor(tensorData, shape, 'float32');
  let outputs: any;
  try {
    outputs = await session.model.run({ [inputName]: inputTensor });
    const outputTensor = Array.isArray(outputs) ? outputs[0] : outputs[session.outputDetails[0].name];
    const cpuTensor = await outputTensor.moveTo('wasm');
    const result = new Float32Array(cpuTensor.toTypedArray() as Float32Array);
    if (cpuTensor !== outputTensor) cpuTensor.delete();
    return result;
  } finally {
    inputTensor.delete();
    outputs?.delete?.();
    if (outputs && !Array.isArray(outputs)) Object.values(outputs).forEach((tensor: any) => tensor?.delete?.());
    else if (Array.isArray(outputs)) outputs.forEach((tensor: any) => tensor?.delete?.());
  }
}

/** Adapts CHW/HWC app planes to the model's declared tensor layout and returns an owned CPU copy. */
export async function runTile(
  runtime: LiteRtRuntime, session: LiteRtSession, chw: Float32Array, width: number, height: number, channels: number,
): Promise<Float32Array> {
  const { input, shape, nhwc } = resolveTileLayout(session, width, height, channels);
  const tensorData = nhwc ? new Float32Array(chw.length) : chw;
  if (nhwc) {
    const plane = width * height;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
      for (let c = 0; c < channels; c++) tensorData[(y * width + x) * channels + c] = chw[c * plane + y * width + x];
  }
  return executeTile(runtime, session, tensorData, shape, input.name, () => runTile(runtime, session, chw, width, height, channels));
}

/**
 * Extracts one tile straight out of the full-resolution interleaved (HWC)
 * planes into the model's tensor layout. This replaces the old HWC copy
 * followed by a CHW transpose (plus another transpose inside runTile for NHWC
 * models) with a single write per tile.
 */
export async function runTileFromPlanes(
  runtime: LiteRtRuntime,
  session: LiteRtSession,
  planes: Float32Array,
  srcW: number,
  srcH: number,
  x0: number,
  y0: number,
  width: number,
  height: number,
  channels: number,
): Promise<Float32Array> {
  const { input, shape, nhwc } = resolveTileLayout(session, width, height, channels);
  const plane = width * height;
  const tensorData = new Float32Array(plane * channels);
  if (nhwc) {
    for (let y = 0; y < height; y++) {
      const sy = Math.min(y0 + y, srcH - 1) * srcW;
      const dstRow = y * width;
      for (let x = 0; x < width; x++) {
        const src = (sy + Math.min(x0 + x, srcW - 1)) * channels;
        const dst = (dstRow + x) * channels;
        for (let c = 0; c < channels; c++) tensorData[dst + c] = planes[src + c];
      }
    }
  } else {
    for (let y = 0; y < height; y++) {
      const sy = Math.min(y0 + y, srcH - 1) * srcW;
      for (let x = 0; x < width; x++) {
        const src = (sy + Math.min(x0 + x, srcW - 1)) * channels;
        const dst = y * width + x;
        for (let c = 0; c < channels; c++) tensorData[c * plane + dst] = planes[src + c];
      }
    }
  }
  return executeTile(runtime, session, tensorData, shape, input.name, () =>
    runTileFromPlanes(runtime, session, planes, srcW, srcH, x0, y0, width, height, channels),
  );
}
