/**
 * Shared ONNX Runtime Web loader for the upscaler models.
 *
 * Uses the same pinned ORT Web build as the other browser-only AI tools so the
 * runtime and WASM artifacts are reused from the Cache API / HTTP cache.
 */

/* Pin the exact ORT snapshot already used by the background remover worker. */
export const ORT_VERSION = '1.26.0-dev.20260416-b7804b056c';
export const ORT_BASE_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
export const ORT_BUNDLE_URL = `${ORT_BASE_CDN}ort.webgpu.bundle.min.mjs`;
const ORT_RUNTIME_CACHE = 'ort-runtime-v1';

export type OnnxAccelerator = 'wasm' | 'webgpu';

/** ORT Web WASM artifacts matching the pinned webgpu bundle (must export webgpuInit). */
export const ORT_WASM_ARTIFACTS = {
  mjs: `${ORT_BASE_CDN}ort-wasm-simd-threaded.asyncify.mjs`,
  wasm: `${ORT_BASE_CDN}ort-wasm-simd-threaded.asyncify.wasm`,
};

export interface OnnxRuntime {
  env?: any;
  Tensor: any;
  InferenceSession: {
    create: (bytes: Uint8Array, options?: Record<string, unknown>) => Promise<any>;
  };
}

const nativeImport = new Function('url', 'return import(url)') as (
  url: string
) => Promise<any>;

let ortPromise: Promise<OnnxRuntime> | null = null;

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

export function loadOnnxUpscalerRuntime(): Promise<OnnxRuntime> {
  if (!ortPromise) {
    ortPromise = (async () => {
      const ort = await importCachedOrtBundle();
      const mod = (ort.default ?? ort) as OnnxRuntime;

      if (mod?.env?.wasm) {
        // The webgpu bundle is built on the asyncify WASM artifact (it exports
        // webgpuInit). Pointing wasmPaths at the legacy jsep build breaks
        // WebGPU session creation with "webgpuInit is not a function".
        mod.env.wasm.wasmPaths = ORT_WASM_ARTIFACTS;
        const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as any;
        const cores = nav?.hardwareConcurrency ?? 4;
        const isolated = (globalThis as any).crossOriginIsolated === true;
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

      if (!mod?.InferenceSession?.create || !mod?.Tensor) {
        throw new Error('ONNX Runtime Web failed to initialize (module incomplete).');
      }
      return mod;
    })().catch((error) => {
      ortPromise = null;
      throw error;
    });
  }
  return ortPromise;
}

export function createOnnxSession(
  ort: OnnxRuntime,
  bytes: Uint8Array,
  accelerator: OnnxAccelerator
): Promise<any> {
  return ort.InferenceSession.create(bytes, {
    executionProviders: [accelerator],
    graphOptimizationLevel: 'all',
    executionMode: 'sequential',
    enableMemPattern: true,
    enableCpuMemArena: true,
  });
}
