/**
 * aiToolService.ts
 *
 * Persistent, shared-worker client pool for the ONNX image tools.
 *
 * All four models (`objectRemover`, `faceEnhancer`, `photoColorizer`, `faceDetect`) share one
 * background Web Worker and ORT runtime instance. Keeping the worker alive
 * across workspace unmounts avoids re-importing ORT, re-probing WebGPU, and
 * recompiling the active session on return visits; the worker automatically
 * keeps `faceDetect` alongside at most one heavy model in memory.
 */
import { AI_MODELS, AI_MODEL_DOWNLOAD_NAMES } from '../lib/aiTools';
import type {
  AiEngine,
  AiModelKey,
  AiTensorFeed,
  AiTensorOutput,
  AiToolState,
  AiWorkerRequest,
  AiWorkerResponse,
} from '../lib/onnx/types';
import { subscribeToModelCacheCleared } from '../utils/modelCache';
import {
  acquireModelDownload,
  promoteModelDownload,
  releaseModelDownload,
  reportModelDownloadProgress,
  type ModelDownloadPriority,
} from './modelDownloadScheduler';

export interface AiRunOptions {
  signal?: AbortSignal;
}

export interface AiToolClient {
  readonly model: AiModelKey;
  init(options?: {
    forceWasm?: boolean;
    priority?: ModelDownloadPriority;
  }): Promise<void>;
  run(
    feeds: AiTensorFeed[],
    outputNames: string[],
    options?: AiRunOptions
  ): Promise<Record<string, AiTensorOutput>>;
  dispose(): void;
  getState(): Readonly<AiToolState>;
  subscribe(listener: (state: AiToolState) => void): () => void;
}

interface PendingRun {
  model: AiModelKey;
  feeds: AiTensorFeed[];
  outputNames: string[];
  resolve: (outputs: Record<string, AiTensorOutput>) => void;
  reject: (error: Error) => void;
  abortCleanup?: () => void;
}

const INIT_WATCHDOG_MS = 25_000;
const GPU_SKIP_STORAGE_PREFIX = 'pixelify-ai-skip-webgpu:1.26.0:';
const HEAVY_MODELS = new Set<AiModelKey>(['objectRemover', 'faceEnhancer', 'photoColorizer']);

function readSkipWebgpu(model: AiModelKey): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage.getItem(`${GPU_SKIP_STORAGE_PREFIX}${model}`) === '1'
    );
  } catch {
    return false;
  }
}

function writeSkipWebgpu(model: AiModelKey, skip: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${GPU_SKIP_STORAGE_PREFIX}${model}`;
    if (skip) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {
    /* ignore storage failures */
  }
}

function initialState(model: AiModelKey): AiToolState {
  return {
    model,
    engine: null,
    webgpuAvailable: false,
    phase: 'idle',
    progress: 0,
    loadedBytes: 0,
    totalBytes: AI_MODELS[model].sizeBytes,
    error: null,
    fallbackReason: null,
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : 'Unknown inference error';
}

function collectTransferables(feeds: AiTensorFeed[]): Transferable[] {
  const buffers = new Set<ArrayBuffer>();
  for (const feed of feeds) {
    if (feed.data.buffer instanceof ArrayBuffer) {
      buffers.add(feed.data.buffer);
    }
  }
  return Array.from(buffers);
}

class SharedWorkerPool {
  private worker: Worker | null = null;
  private clients = new Map<AiModelKey, PersistentAiToolClient>();
  private pendingRuns = new Map<string, PendingRun>();
  private runCounter = 0;
  private prewarmed = false;

  constructor() {
    subscribeToModelCacheCleared(() => {
      this.resetAll();
    });
  }

  public getClient(model: AiModelKey): PersistentAiToolClient {
    let client = this.clients.get(model);
    if (!client) {
      client = new PersistentAiToolClient(model, this);
      this.clients.set(model, client);
    }
    return client;
  }

  public prewarmRuntime(): void {
    if (this.prewarmed || typeof Worker === 'undefined') return;
    this.prewarmed = true;
    try {
      const worker = this.getWorker();
      worker.postMessage({ type: 'PREWARM' } satisfies AiWorkerRequest);
    } catch {
      this.prewarmed = false;
    }
  }

  public getWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = new Worker(
      new URL('../workers/aiTool.worker.ts', import.meta.url),
      { type: 'module' }
    );

    worker.addEventListener(
      'message',
      (event: MessageEvent<AiWorkerResponse>) => {
        this.handleMessage(event.data, worker);
      }
    );

    worker.addEventListener('error', (event: ErrorEvent) => {
      console.error('[Pixelify AI] Worker error:', event.message, event);
      if (worker !== this.worker) return;
      this.handleWorkerCrash(
        event.message || 'The AI worker stopped unexpectedly.'
      );
    });

    worker.addEventListener('messageerror', () => {
      if (worker !== this.worker) return;
      this.handleWorkerCrash('The AI worker could not deserialize a message.');
    });

    this.worker = worker;
    return worker;
  }

  public postInit(
    model: AiModelKey,
    forceWasm: boolean,
    skipWebgpu: boolean
  ): void {
    // Switching between heavy models releases the old heavy model inside the
    // worker, so mark any previously ready heavy client as idle.
    if (HEAVY_MODELS.has(model)) {
      this.clients.forEach((other, key) => {
        if (key !== model && HEAVY_MODELS.has(key)) {
          other.markEvicted();
        }
      });
    }

    const worker = this.getWorker();
    worker.postMessage({
      type: 'INIT',
      model,
      modelUrl: AI_MODELS[model].url,
      preferredEngine: AI_MODELS[model].preferredEngine,
      forceWasm,
      skipWebgpu,
    } satisfies AiWorkerRequest);
  }

  public postPauseDownload(model: AiModelKey): void {
    this.worker?.postMessage({
      type: 'PAUSE_DOWNLOAD',
      model,
    } satisfies AiWorkerRequest);
  }

  public postResumeDownload(model: AiModelKey): void {
    this.worker?.postMessage({
      type: 'RESUME_DOWNLOAD',
      model,
    } satisfies AiWorkerRequest);
  }

  public postCancelDownload(model: AiModelKey): void {
    this.worker?.postMessage({
      type: 'CANCEL_DOWNLOAD',
      model,
    } satisfies AiWorkerRequest);
  }

  public postRun(
    model: AiModelKey,
    feeds: AiTensorFeed[],
    outputNames: string[],
    options?: AiRunOptions
  ): Promise<Record<string, AiTensorOutput>> {
    const worker = this.getWorker();
    const id = `${model}-${++this.runCounter}-${Date.now()}`;

    return new Promise<Record<string, AiTensorOutput>>((resolve, reject) => {
      const abort = () => {
        const entry = this.pendingRuns.get(id);
        if (!entry) return;
        this.pendingRuns.delete(id);
        entry.abortCleanup?.();
        reject(new DOMException('The operation was cancelled.', 'AbortError'));
      };

      const entry: PendingRun = {
        model,
        feeds,
        outputNames,
        resolve,
        reject,
        abortCleanup: options?.signal
          ? () => options.signal?.removeEventListener('abort', abort)
          : undefined,
      };

      if (options?.signal) {
        options.signal.addEventListener('abort', abort, { once: true });
      }

      this.pendingRuns.set(id, entry);
      try {
        const transfer = collectTransferables(feeds);
        worker.postMessage(
          {
            type: 'RUN',
            id,
            model,
            feeds,
            outputNames,
          } satisfies AiWorkerRequest,
          transfer
        );
      } catch (error) {
        this.pendingRuns.delete(id);
        entry.abortCleanup?.();
        reject(new Error(errorMessage(error)));
      }
    });
  }

  public disposeModel(model: AiModelKey): void {
    if (this.worker) {
      try {
        this.worker.postMessage({
          type: 'DISPOSE',
          model,
        } satisfies AiWorkerRequest);
      } catch {
        /* worker may already be gone */
      }
    }
    this.pendingRuns.forEach((entry, id) => {
      if (entry.model === model) {
        this.pendingRuns.delete(id);
        entry.abortCleanup?.();
        entry.reject(
          new DOMException('The operation was cancelled.', 'AbortError')
        );
      }
    });
  }

  public restartWorkerWithWasm(model: AiModelKey, reason: string): void {
    writeSkipWebgpu(model, true);
    this.teardownWorker();

    this.clients.forEach((client) => client.markEvicted());

    const pending = Array.from(this.pendingRuns.entries());
    this.pendingRuns.clear();

    const targetClient = this.clients.get(model);
    if (!targetClient) return;

    targetClient.restartOnWasm(reason, () => {
      for (const [id, entry] of pending) {
        if (entry.model !== model) {
          entry.abortCleanup?.();
          entry.reject(new Error(reason));
          continue;
        }
        this.pendingRuns.set(id, entry);
        const worker = this.getWorker();
        const transfer = collectTransferables(entry.feeds);
        worker.postMessage(
          {
            type: 'RUN',
            id,
            model: entry.model,
            feeds: entry.feeds,
            outputNames: entry.outputNames,
          } satisfies AiWorkerRequest,
          transfer
        );
      }
    });
  }

  private handleMessage(message: AiWorkerResponse, source: Worker): void {
    if (!message || source !== this.worker) return;

    if (message.type === 'RESULT') {
      const entry = this.pendingRuns.get(message.id);
      if (!entry) return;
      this.pendingRuns.delete(message.id);
      entry.abortCleanup?.();

      const outputs: Record<string, AiTensorOutput> = {};
      for (const output of message.outputs) outputs[output.name] = output;
      entry.resolve(outputs);
      return;
    }

    if (message.type === 'ERROR' && message.id) {
      const entry = this.pendingRuns.get(message.id);
      if (!entry) return;
      this.pendingRuns.delete(message.id);
      entry.abortCleanup?.();

      if (message.engineFailed) {
        writeSkipWebgpu(entry.model, true);
      }
      entry.reject(new Error(message.message || 'AI inference failed.'));
      return;
    }

    const modelKey = 'model' in message ? message.model : undefined;
    if (modelKey) {
      this.clients.get(modelKey)?.handleWorkerMessage(message);
    }
  }

  private handleWorkerCrash(reason: string): void {
    // If a WebGPU model was active or initializing, fall back cleanly to WASM.
    let crashedWebgpuModel: AiModelKey | null = null;
    this.clients.forEach((client, key) => {
      const st = client.getState();
      if (
        !client.isForceWasm() &&
        (st.engine === 'webgpu' ||
          (st.phase !== 'idle' &&
            st.phase !== 'error' &&
            AI_MODELS[key].preferredEngine === 'webgpu'))
      ) {
        crashedWebgpuModel = key;
      }
    });

    if (crashedWebgpuModel) {
      this.restartWorkerWithWasm(crashedWebgpuModel, reason);
      return;
    }

    this.teardownWorker();
    const error = new Error(reason);
    this.pendingRuns.forEach((entry) => {
      entry.abortCleanup?.();
      entry.reject(error);
    });
    this.pendingRuns.clear();
    this.clients.forEach((client) => client.failFromCrash(reason));
  }

  public resetAll(): void {
    this.teardownWorker();
    const error = new Error('The model cache was cleared.');
    this.pendingRuns.forEach((entry) => {
      entry.abortCleanup?.();
      entry.reject(error);
    });
    this.pendingRuns.clear();
    this.clients.forEach((client) => {
      writeSkipWebgpu(client.model, false);
      client.resetForClearedCache();
    });
  }

  private teardownWorker(): void {
    this.prewarmed = false;
    if (this.worker) {
      try {
        this.worker.postMessage({ type: 'DISPOSE' } satisfies AiWorkerRequest);
      } catch {
        /* worker may already be gone */
      }
      this.worker.terminate();
      this.worker = null;
    }
  }
}

class PersistentAiToolClient implements AiToolClient {
  public readonly model: AiModelKey;

  private pool: SharedWorkerPool;
  private state: AiToolState;
  private subscribers = new Set<(state: AiToolState) => void>();
  private initPromise: Promise<void> | null = null;
  private initResolve: (() => void) | null = null;
  private initReject: ((error: Error) => void) | null = null;
  private ready = false;
  private forceWasm = false;
  private watchdog: ReturnType<typeof setTimeout> | null = null;
  private downloadJobId: string;
  private pendingPriority: ModelDownloadPriority = 'user';
  private pauseResolve: (() => void) | null = null;

  constructor(model: AiModelKey, pool: SharedWorkerPool) {
    this.model = model;
    this.pool = pool;
    this.downloadJobId = `ai:${model}`;
    this.state = initialState(model);
  }

  public isForceWasm(): boolean {
    return this.forceWasm;
  }

  public getState(): Readonly<AiToolState> {
    return this.state;
  }

  public subscribe(listener: (state: AiToolState) => void): () => void {
    this.subscribers.add(listener);
    listener(this.state);
    return () => {
      this.subscribers.delete(listener);
    };
  }

  public async init(options?: {
    forceWasm?: boolean;
    priority?: ModelDownloadPriority;
  }): Promise<void> {
    if (options?.forceWasm && !this.forceWasm) {
      this.forceWasm = true;
      this.ready = false;
      this.pool.disposeModel(this.model);
    }
    if (this.ready && this.state.phase === 'ready') return Promise.resolve();
    if (this.initPromise) {
      if (options?.priority === 'user') {
        this.pendingPriority = 'user';
        promoteModelDownload(this.downloadJobId, 'user');
      }
      return this.initPromise;
    }

    this.pendingPriority = options?.priority ?? 'user';

    this.patchState({
      phase: 'detecting',
      progress: 0,
      loadedBytes: 0,
      totalBytes: AI_MODELS[this.model].sizeBytes,
      error: null,
    });

    this.initPromise = new Promise<void>((resolve, reject) => {
      this.initResolve = resolve;
      this.initReject = reject;
    }).finally(() => {
      this.initPromise = null;
      this.initResolve = null;
      this.initReject = null;
    });

    void this.startInitAttempt();
    return this.initPromise;
  }

  private async startInitAttempt(): Promise<void> {
    this.pool.postResumeDownload(this.model);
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

  public async run(
    feeds: AiTensorFeed[],
    outputNames: string[],
    options?: AiRunOptions
  ): Promise<Record<string, AiTensorOutput>> {
    if (options?.signal?.aborted) {
      throw new DOMException('The operation was cancelled.', 'AbortError');
    }

    // The shared worker keeps one heavy model at a time: our session can
    // be evicted between init() resolving and the worker executing RUN
    // (another heavy model initializing, or a dispose landing in the gap).
    // Retry with a fresh init instead of surfacing "unloaded" /
    // "not initialized" for a user-initiated run. Feeds are re-copied per
    // attempt because postRun transfers (detaches) their buffers.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.init({ priority: 'user' });
        if (options?.signal?.aborted) {
          throw new DOMException('The operation was cancelled.', 'AbortError');
        }
        const freshFeeds = feeds.map((feed) => ({
          name: feed.name,
          dims: feed.dims,
          data: new Float32Array(feed.data),
        }));
        return await this.pool.postRun(this.model, freshFeeds, outputNames, options);
      } catch (error) {
        const message = errorMessage(error);
        const evicted =
          message.includes('unloaded for another tool') ||
          message.includes('has not been initialized yet');
        if (!evicted || attempt === 2 || options?.signal?.aborted) throw error;
        this.ready = false;
      }
    }
    throw new Error('AI inference failed.');
  }

  public dispose(): void {
    // Explicit dispose releases this model's session inside the shared worker.
    this.clearWatchdog();
    this.ready = false;
    releaseModelDownload(this.downloadJobId);
    this.pool.disposeModel(this.model);
    const cancelled = new DOMException(
      'The operation was cancelled.',
      'AbortError'
    );
    this.initReject?.(cancelled);
    this.patchState(initialState(this.model));
  }

  public markEvicted(): void {
    if (!this.ready && this.state.phase === 'idle') return;
    this.clearWatchdog();
    this.ready = false;
    releaseModelDownload(this.downloadJobId);
    const err = new Error('Model session was unloaded for another tool.');
    this.initReject?.(err);
    this.patchState(initialState(this.model));
  }

  public resetForClearedCache(): void {
    this.clearWatchdog();
    this.ready = false;
    this.forceWasm = false;
    releaseModelDownload(this.downloadJobId);
    const err = new Error('The model cache was cleared.');
    this.initReject?.(err);
    this.patchState(initialState(this.model));
  }

  public failFromCrash(reason: string): void {
    if (this.state.phase === 'idle') return;
    this.failInit(reason);
  }

  public restartOnWasm(reason: string, afterInitPosted: () => void): void {
    this.forceWasm = true;
    this.ready = false;
    this.patchState({
      engine: null,
      webgpuAvailable: false,
      phase: 'detecting',
      error: null,
      fallbackReason: reason,
    });
    try {
      this.startWatchdog();
      this.pool.postInit(this.model, true, true);
      afterInitPosted();
    } catch (error) {
      this.failInit(errorMessage(error));
    }
  }

  public handleWorkerMessage(message: AiWorkerResponse): void {
    switch (message.type) {
      case 'CAPABILITIES': {
        this.clearWatchdog();
        this.patchState({
          engine: message.engine,
          webgpuAvailable: message.webgpuAvailable,
          phase: 'preparing',
          fallbackReason:
            message.reason ||
            (!message.webgpuAvailable &&
            AI_MODELS[this.model].preferredEngine === 'webgpu'
              ? 'No usable WebGPU adapter was found; using CPU (WASM).'
              : null),
        });
        break;
      }

      case 'PROGRESS': {
        this.clearWatchdog();
        const percent = Math.max(
          0,
          Math.min(100, Math.round(message.progress))
        );
        this.patchState({
          phase: 'downloading',
          progress: percent,
          loadedBytes: message.loaded,
          totalBytes: message.total || AI_MODELS[this.model].sizeBytes,
        });
        reportModelDownloadProgress(
          this.downloadJobId,
          message.loaded,
          message.total
        );
        break;
      }

      case 'STATUS': {
        if (message.stage === 'detecting-webgpu') {
          this.patchState({ phase: 'detecting' });
        } else {
          this.clearWatchdog();
          this.patchState({
            phase: 'preparing',
            ...(message.engine ? { engine: message.engine } : {}),
          });
        }
        break;
      }

      case 'ENGINE_FALLBACK': {
        writeSkipWebgpu(this.model, true);
        this.patchState({
          engine: 'wasm',
          phase: 'preparing',
          fallbackReason: `${message.stage === 'inference' ? 'WebGPU inference' : 'WebGPU initialization'} failed (${message.reason}). Using CPU (WASM).`,
        });
        break;
      }

      case 'PAUSED': {
        // Keep initPromise pending: the scheduler resumes by re-posting INIT.
        this.clearWatchdog();
        this.pauseResolve?.();
        this.pauseResolve = null;
        break;
      }

      case 'READY': {
        this.clearWatchdog();
        this.ready = true;
        this.patchState({
          engine: message.engine,
          webgpuAvailable: message.webgpuAvailable,
          phase: 'ready',
          progress: 100,
          loadedBytes: message.bytes,
          totalBytes: message.bytes,
          error: null,
        });
        releaseModelDownload(this.downloadJobId);
        const resolve = this.initResolve;
        this.initResolve = null;
        this.initReject = null;
        resolve?.();
        break;
      }

      case 'ERROR': {
        this.clearWatchdog();
        releaseModelDownload(this.downloadJobId);
        const msg = message.message || 'AI inference failed.';
        if (!this.ready) {
          this.failInit(msg);
        } else {
          this.patchState({ phase: 'error', error: msg });
        }
        break;
      }

      case 'DISPOSED': {
        this.clearWatchdog();
        releaseModelDownload(this.downloadJobId);
        this.ready = false;
        break;
      }
    }
  }

  private patchState(patch: Partial<AiToolState>): void {
    this.state = { ...this.state, ...patch };
    this.notify();
  }

  private notify(): void {
    const snapshot = this.state;
    this.subscribers.forEach((subscriber) => {
      try {
        subscriber(snapshot);
      } catch (error) {
        console.error('[Pixelify AI] State subscriber threw:', error);
      }
    });
  }

  private startWatchdog(): void {
    this.clearWatchdog();
    this.watchdog = setTimeout(() => {
      this.watchdog = null;
      if (this.state.phase !== 'detecting' || this.ready) return;
      if (!this.forceWasm) {
        this.pool.restartWorkerWithWasm(
          this.model,
          'WebGPU detection timed out. Retrying with WASM.'
        );
      } else {
        this.failInit('The AI model did not finish initializing.');
      }
    }, INIT_WATCHDOG_MS);
  }

  private clearWatchdog(): void {
    if (this.watchdog !== null) {
      clearTimeout(this.watchdog);
      this.watchdog = null;
    }
  }

  private failInit(message: string): void {
    this.clearWatchdog();
    this.ready = false;
    releaseModelDownload(this.downloadJobId);
    this.patchState({ phase: 'error', error: message });
    const reject = this.initReject;
    this.initResolve = null;
    this.initReject = null;
    reject?.(new Error(message));
  }
}

let sharedPool: SharedWorkerPool | null = null;

function getPool(): SharedWorkerPool {
  if (!sharedPool) sharedPool = new SharedWorkerPool();
  return sharedPool;
}

export function getAiToolClient(model: AiModelKey): AiToolClient {
  return getPool().getClient(model);
}

/**
 * Backwards-compatible accessor returning the persistent shared client for
 * `model`. Avoid calling `dispose()` on unmount so sessions stay warm.
 */
export function createAiToolClient(model: AiModelKey): AiToolClient {
  return getAiToolClient(model);
}

/** Pre-load the shared ORT runtime and WebGPU probe before any model runs. */
export function prewarmAiRuntime(): void {
  getPool().prewarmRuntime();
}

/** Pre-download and compile a model in the background. */
export function prewarmAiTool(model: AiModelKey): Promise<void> {
  return getAiToolClient(model)
    .init({ priority: 'background' })
    .catch(() => undefined);
}

/** Terminate the shared AI worker and reset all persistent tool states. */
export function resetAiToolClients(): void {
  sharedPool?.resetAll();
}

/** Human label for the live execution engine. */
export function aiEngineLabel(
  engine: AiEngine | null,
  _model: AiModelKey
): string {
  if (engine === 'webgpu') return 'WebGPU';
  if (engine === 'wasm') return 'CPU · WASM';
  return 'Detecting';
}
