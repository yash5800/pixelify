import { loadAndCompile, loadLiteRt, Tensor, isWebGPUSupported, supportsFeature } from '@litertjs/core';

export type UpscalerAccelerator = 'wasm' | 'webgpu';
export interface LiteRtRuntime { loadAndCompile: typeof loadAndCompile; Tensor: typeof Tensor; isWebGPUSupported: typeof isWebGPUSupported }
let runtimePromise: Promise<LiteRtRuntime> | null = null;

/**
 * LiteRT ships its WASM binaries with `@litertjs/core`; `scripts/copy-litert.js`
 * copies them into `public/litert/wasm/`. Loading them from this origin keeps
 * the upscaler working without a multi-megabyte round-trip to Hugging Face,
 * which used to stall forever on slow connections before the runtime started.
 * An explicit HF_* env URL still wins when one is configured.
 */
const LOCAL_WASM = {
  compat: '/litert/wasm/litert_wasm_compat_internal.wasm',
  internal: '/litert/wasm/litert_wasm_internal.wasm',
  jspi: '/litert/wasm/litert_wasm_jspi_internal.wasm',
  threaded: '/litert/wasm/litert_wasm_threaded_internal.wasm',
} as const;

/** Initialize LiteRT once; WASM artifacts are served locally for offline/cache-safe startup. */
export function loadLiteRT(): Promise<LiteRtRuntime> {
  if (typeof window !== 'undefined') {
    const g = window as any;
    g.HF_COMPACT_INTERNAL = process.env.HF_COMPACT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPACT_INTERNAL || LOCAL_WASM.compat;
    g.HF_COMPAT_INTERNAL = process.env.HF_COMPAT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPAT_INTERNAL || g.HF_COMPACT_INTERNAL;
    g.HF_INTERNAL = process.env.HF_INTERNAL || process.env.NEXT_PUBLIC_HF_INTERNAL || LOCAL_WASM.internal;
    g.HF_JSPI_INTERNAL = process.env.HF_JSPI_INTERNAL || process.env.NEXT_PUBLIC_HF_JSPI_INTERNAL || LOCAL_WASM.jspi;
    g.HF_THREADED_INTERNAL = process.env.HF_THREADED_INTERNAL || process.env.NEXT_PUBLIC_HF_THREADED_INTERNAL || LOCAL_WASM.threaded;
  }
  if (!runtimePromise) {
    runtimePromise = supportsFeature('jspi')
      .catch(() => false)
      .then((jspi) => loadLiteRt('/litert/wasm/', { jspi }).then(() => ({ loadAndCompile, Tensor, isWebGPUSupported })));
    runtimePromise.catch(() => { runtimePromise = null; });
  }
  return runtimePromise;
}
