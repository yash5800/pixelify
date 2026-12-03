/**
 * Shared types for the browser-only ONNX image tools.
 *
 * The worker is intentionally model-agnostic: the main thread owns all image
 * preprocessing/postprocessing and only ships named float32 tensors across the
 * worker boundary. That keeps every pipeline testable and lets Eren, Visage,
 * Mjolnir and the face detector share one resilient session lifecycle.
 */

export type AiModelKey = 'objectRemover' | 'faceEnhancer' | 'photoColorizer' | 'faceDetect';

export type AiEngine = 'wasm' | 'webgpu';

export type AiToolPhase =
  | 'idle'
  | 'detecting'
  | 'downloading'
  | 'preparing'
  | 'ready'
  | 'error';

export interface AiTensorFeed {
  name: string;
  data: Float32Array;
  dims: number[];
}

export interface AiTensorOutput {
  name: string;
  data: Float32Array;
  dims: number[];
}

export interface AiToolState {
  model: AiModelKey;
  engine: AiEngine | null;
  webgpuAvailable: boolean;
  phase: AiToolPhase;
  progress: number;
  loadedBytes: number;
  totalBytes: number;
  error: string | null;
  fallbackReason: string | null;
}

export interface AiModelConfig {
  key: AiModelKey;
  file: string;
  url: string;
  /**
   * Engine we ask for first. Every browser model is WebGPU-first; the worker
   * rebuilds the session on CPU (WASM) if GPU init or inference fails.
   */
  preferredEngine: AiEngine;
  /** Exact file size in bytes (used for download progress when Content-Length is missing). */
  sizeBytes: number;
  /** Human-readable file size for the UI. */
  sizeLabel: string;
  inputNames: string[];
  outputNames: string[];
  description: string;
}

export type AiWorkerRequest =
  | {
      type: 'PREWARM';
    }
  | {
      type: 'INIT';
      model: AiModelKey;
      modelUrl: string;
      preferredEngine: AiEngine;
      forceWasm?: boolean;
      skipWebgpu?: boolean;
    }
  | {
      type: 'RUN';
      id: string;
      model?: AiModelKey;
      feeds: AiTensorFeed[];
      outputNames: string[];
    }
  | { type: 'PAUSE_DOWNLOAD'; model: AiModelKey }
  | { type: 'RESUME_DOWNLOAD'; model: AiModelKey }
  | { type: 'CANCEL_DOWNLOAD'; model: AiModelKey }
  | { type: 'DISPOSE'; model?: AiModelKey };

export type AiWorkerResponse =
  | {
      type: 'CAPABILITIES';
      model?: AiModelKey;
      engine: AiEngine;
      webgpuAvailable: boolean;
      requestedEngine: AiEngine;
      adapterKey?: string;
      reason?: string;
    }
  | {
      type: 'PROGRESS';
      stage: 'download';
      model: AiModelKey;
      progress: number;
      loaded: number;
      total: number;
    }
  | {
      type: 'STATUS';
      model?: AiModelKey;
      stage: string;
      engine?: AiEngine;
      detail?: string;
    }
  | {
      type: 'ENGINE_FALLBACK';
      model?: AiModelKey;
      from: AiEngine;
      to: AiEngine;
      stage: 'initialization' | 'inference';
      reason: string;
    }
  | {
      type: 'READY';
      model: AiModelKey;
      engine: AiEngine;
      webgpuAvailable: boolean;
      adapterKey?: string;
      bytes: number;
    }
  | {
      type: 'RESULT';
      id: string;
      outputs: AiTensorOutput[];
      elapsedMs: number;
    }
  | {
      type: 'ERROR';
      id?: string;
      model?: AiModelKey;
      stage: string;
      message: string;
      engineFailed?: boolean;
    }
  | { type: 'PAUSED'; model: AiModelKey }
  | { type: 'DISPOSED'; model?: AiModelKey };

export type RunAiModel = (
  feeds: AiTensorFeed[],
  outputNames: string[],
  onProgress?: (percent: number, text?: string) => void
) => Promise<Record<string, AiTensorOutput>>;
