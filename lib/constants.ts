import type { EnhancementOptions, ModelConfig, ModelKey, BackgroundPrompt, BgModelKey, ScaleFactor } from '../types';

/* ==========================================================================
   REAL PRESET CONFIGURATIONS
   Each model's presets map to concrete enhancement values that are applied
   by the canvas post-processing pipeline (applyCanvasEnhancements).
   Levels are 0–100 where 50 is the neutral baseline.
   ========================================================================== */

export interface PresetSettings
  extends Pick<
    EnhancementOptions,
    | 'sharpness'
    | 'denoise'
    | 'brightness'
    | 'contrast'
  > {
  faceEnhancement?: number;
  colorLevel?: number;
  hdrLevel?: number;
}

export const PRESET_SETTINGS: Record<ModelKey, Record<string, PresetSettings>> = {
  vitality: {
    Standard: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Fast: {
      sharpness: 62,
      denoise: 42,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 55,
    },
    Crisp: {
      sharpness: 78,
      denoise: 30,
      faceEnhancement: 50,
      colorLevel: 55,
      hdrLevel: 55,
      brightness: 52,
      contrast: 62,
    },
    Illustration: {
      sharpness: 72,
      denoise: 68,
      faceEnhancement: 50,
      colorLevel: 68,
      hdrLevel: 52,
      brightness: 54,
      contrast: 58,
    },
  },
  'pixel-dance': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    PixelDance: {
      sharpness: 88,
      denoise: 35,
      faceEnhancement: 50,
      colorLevel: 55,
      hdrLevel: 58,
      brightness: 52,
      contrast: 66,
    },
    Photography: {
      sharpness: 66,
      denoise: 45,
      faceEnhancement: 58,
      colorLevel: 62,
      hdrLevel: 62,
      brightness: 52,
      contrast: 56,
    },
    Landscape: {
      sharpness: 74,
      denoise: 40,
      faceEnhancement: 50,
      colorLevel: 72,
      hdrLevel: 70,
      brightness: 50,
      contrast: 60,
    },
  },
  'alpha-satoru': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Portrait: {
      sharpness: 55,
      denoise: 66,
      faceEnhancement: 82,
      colorLevel: 58,
      hdrLevel: 52,
      brightness: 56,
      contrast: 52,
    },
    Landscape: {
      sharpness: 70,
      denoise: 44,
      faceEnhancement: 50,
      colorLevel: 66,
      hdrLevel: 64,
      brightness: 50,
      contrast: 58,
    },
    Artwork: {
      sharpness: 64,
      denoise: 58,
      faceEnhancement: 50,
      colorLevel: 70,
      hdrLevel: 56,
      brightness: 52,
      contrast: 55,
    },
  },
  'chameleon-ultra': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Photography: {
      sharpness: 58,
      denoise: 48,
      faceEnhancement: 55,
      colorLevel: 56,
      hdrLevel: 55,
      brightness: 51,
      contrast: 54,
    },
    Landscape: {
      sharpness: 66,
      denoise: 40,
      faceEnhancement: 50,
      colorLevel: 68,
      hdrLevel: 66,
      brightness: 50,
      contrast: 58,
    },
    Artwork: {
      sharpness: 60,
      denoise: 58,
      faceEnhancement: 50,
      colorLevel: 64,
      hdrLevel: 54,
      brightness: 52,
      contrast: 54,
    },
  },
  'chameleon': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Fast: {
      sharpness: 56,
      denoise: 52,
      faceEnhancement: 50,
      colorLevel: 52,
      hdrLevel: 52,
      brightness: 50,
      contrast: 53,
    },
    Crisp: {
      sharpness: 74,
      denoise: 38,
      faceEnhancement: 50,
      colorLevel: 56,
      hdrLevel: 56,
      brightness: 52,
      contrast: 60,
    },
    Illustration: {
      sharpness: 68,
      denoise: 64,
      faceEnhancement: 50,
      colorLevel: 66,
      hdrLevel: 52,
      brightness: 54,
      contrast: 56,
    },
  },
  'samo-neo': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Photography: {
      sharpness: 58,
      denoise: 56,
      faceEnhancement: 54,
      colorLevel: 55,
      hdrLevel: 54,
      brightness: 51,
      contrast: 54,
    },
    Portrait: {
      sharpness: 52,
      denoise: 62,
      faceEnhancement: 72,
      colorLevel: 54,
      hdrLevel: 52,
      brightness: 53,
      contrast: 52,
    },
    Landscape: {
      sharpness: 64,
      denoise: 46,
      faceEnhancement: 50,
      colorLevel: 64,
      hdrLevel: 62,
      brightness: 50,
      contrast: 56,
    },
  },
  'alpha-emina': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Anime: {
      sharpness: 66,
      denoise: 60,
      faceEnhancement: 50,
      colorLevel: 64,
      hdrLevel: 54,
      brightness: 52,
      contrast: 56,
    },
    Crisp: {
      sharpness: 74,
      denoise: 44,
      faceEnhancement: 50,
      colorLevel: 56,
      hdrLevel: 54,
      brightness: 51,
      contrast: 58,
    },
    Fast: {
      sharpness: 56,
      denoise: 52,
      faceEnhancement: 50,
      colorLevel: 52,
      hdrLevel: 52,
      brightness: 50,
      contrast: 53,
    },
  },
  'sylvie-modern': {
    Balanced: {
      sharpness: 50,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 50,
      hdrLevel: 50,
      brightness: 50,
      contrast: 50,
    },
    Illustration: {
      sharpness: 64,
      denoise: 62,
      faceEnhancement: 50,
      colorLevel: 64,
      hdrLevel: 52,
      brightness: 52,
      contrast: 55,
    },
    Crisp: {
      sharpness: 72,
      denoise: 42,
      faceEnhancement: 50,
      colorLevel: 55,
      hdrLevel: 54,
      brightness: 51,
      contrast: 58,
    },
    Fast: {
      sharpness: 55,
      denoise: 50,
      faceEnhancement: 50,
      colorLevel: 52,
      hdrLevel: 50,
      brightness: 50,
      contrast: 52,
    },
  },
};

/**
 * Build a full EnhancementOptions object for the given model preset.
 * `base` keeps unrelated options (scale, booleans) as they are.
 */
export function buildPresetOptions(
  modelKey: ModelKey,
  preset: string,
  base: EnhancementOptions
): EnhancementOptions {
  const settings =
    PRESET_SETTINGS[modelKey]?.[preset] || PRESET_SETTINGS[modelKey]?.Standard || {};

  return {
    ...base,
    preset,
    sharpness: settings.sharpness ?? 50,
    sharpenLevel: settings.sharpness ?? 50,
    sharpen: true,
    denoise: settings.denoise ?? 50,
    removeNoiseLevel: settings.denoise ?? 50,
    removeNoise: true,
    faceEnhancement: settings.faceEnhancement ?? 50,
    faceRestoreLevel: settings.faceEnhancement ?? 50,
    faceRestore: (settings.faceEnhancement ?? 50) > 50,
    colorLevel: settings.colorLevel ?? 50,
    colorEnhance: (settings.colorLevel ?? 50) !== 50,
    hdrLevel: settings.hdrLevel ?? 50,
    hdrBoost: (settings.hdrLevel ?? 50) > 50,
    brightness: settings.brightness ?? 50,
    contrast: settings.contrast ?? 50,
  };
}

/** Preset whose settings are all-neutral (i.e. the "Standard"/"Balanced" one). */
export function getDefaultPreset(modelKey: ModelKey): string {
  return modelKey === 'vitality' ? 'Standard' : 'Balanced';
}

/** Maximum scale factor allowed for a given model (defaults to 8×). */
export function getMaxScaleForModel(modelKey: ModelKey): ScaleFactor {
  const max = MODELS[modelKey]?.maxScale ?? 8;
  return (max <= 2 ? 2 : max <= 4 ? 4 : 8) as ScaleFactor;
}

/** Clamps a requested scale factor to what the selected model supports. */
export function clampScaleForModel(modelKey: ModelKey, scale: ScaleFactor): ScaleFactor {
  const max = getMaxScaleForModel(modelKey);
  return (scale > max ? max : scale) as ScaleFactor;
}

/** Upscaler models accept optional CDN / Hugging Face remote overrides via env.
 *  Local LiteRT models fall back to same-origin /models/; ONNX models default to
 *  their Hugging Face URLs. */
const RAW_MODEL_BASE_URL = process.env.MODEL_BASE_URL || process.env.NEXT_PUBLIC_MODEL_BASE_URL || '/models/';
const MODEL_BASE_URL = RAW_MODEL_BASE_URL.endsWith('/') ? RAW_MODEL_BASE_URL : `${RAW_MODEL_BASE_URL}/`;

/** Resolves model URL with fallback and automatically converts HF /blob/ to /resolve/ */
function resolveModelUrl(envUrl: string | undefined, defaultFilenameOrUrl: string): string {
  const fallback = /^https?:\/\//i.test(defaultFilenameOrUrl)
    ? defaultFilenameOrUrl
    : `${MODEL_BASE_URL}${defaultFilenameOrUrl}`;
  const url = envUrl?.trim() || fallback;
  // Hugging Face /blob/ serves an HTML preview page; /resolve/ serves the raw binary
  return url.replace('/blob/', '/resolve/');
}

/** Display order in the upscaler model picker. */
export const MODEL_PICKER_ORDER: ModelKey[] = [
  'vitality',
  'chameleon',
  'chameleon-ultra',
  'alpha-emina',
  'sylvie-modern',
  'samo-neo',
  'pixel-dance',
  'alpha-satoru',
];

export const MODELS: Record<ModelKey, ModelConfig> = {
  vitality: {
    name: 'Vitality (Fast / Clean)',
    file: resolveModelUrl(
      process.env.HF_VITALITY_MODEL || process.env.NEXT_PUBLIC_HF_VITALITY_MODEL || process.env.HG_VITALITY_MODEL,
      'Vitality.tflite'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    size: '1.9MB',
    badges: {
      quality: 'Ultra Fast & Crisp',
      time: '~120ms',
      req: 'Ultra-Lightweight / SIMD',
    },
    description:
      'Vitality is a lightweight high-clarity super-resolution model engineered for crisp edge reconstruction, de-blurring, and clean textures with minimal memory footprint.',
    recommendation: 'Best for instant previews, illustrations, portraits, anime, and fast processing on any hardware.',
    maxScale: 8,
    presets: ['Standard', 'Fast', 'Crisp', 'Illustration'],
    defaultPreset: 'Standard',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'pixel-dance': {
    name: 'Pixel-Dance (Extreme Clarity & 8K)',
    file: resolveModelUrl(
      process.env.HF_PIXEL_DANCE_MODEL || process.env.NEXT_PUBLIC_HF_PIXEL_DANCE_MODEL || process.env.HG_PIXEL_DANCE_MODEL,
      'Pixel-Dance.tflite'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    size: '67MB',
    badges: {
      quality: '8K Ultra Precision',
      time: '~650ms',
      req: 'WebGPU Preferred',
    },
    description:
      'Pixel-Dance is a premier generative super-resolution model that reconstructs intricate realistic textures, micro-edges, and sharp photographic depth.',
    recommendation: 'Best for high-end photography, complex scenery, architectural details, and 8K fine-art prints.',
    maxScale: 8,
    presets: ['Balanced', 'PixelDance', 'Photography', 'Landscape'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'alpha-satoru': {
    name: 'Alpha-Satoru (Studio / 4× / 8×)',
    file: resolveModelUrl(
      process.env.HF_ALPHA_SATORU_MODEL || process.env.NEXT_PUBLIC_HF_ALPHA_SATORU_MODEL || process.env.HG_ALPHA_SATORU_MODEL,
      'Alpha-Satoru.tflite'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    size: '65MB',
    badges: {
      quality: '8K Ultra Precision',
      time: '~450ms',
      req: 'WebGPU Preferred',
    },
    description:
      'Alpha-Satoru is a state-of-the-art super-resolution network that reconstructs high-frequency details, removes compression artifacts, and restores crisp focus.',
    recommendation: 'Best for portraits, professional photos, high-res prints, and 8K displays.',
    maxScale: 8,
    presets: ['Balanced', 'Portrait', 'Landscape', 'Artwork'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'chameleon-ultra': {
    name: 'Chameleon Ultra (ONNX / 4×)',
    file: resolveModelUrl(
      process.env.HF_CHAMELEON_ULTRA_MODEL || process.env.NEXT_PUBLIC_HF_CHAMELEON_ULTRA_MODEL || process.env.HG_CHAMELEON_ULTRA_MODEL,
      'https://huggingface.co/Joker5800/pixelify/blob/main/ChameleonUltra.onnx'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    runtime: 'onnx',
    size: '40.9MB',
    badges: {
      quality: 'High-Detail Restoration',
      time: '~280ms/tile',
      req: 'WebGPU / WASM',
    },
    description:
      'Chameleon Ultra is a high-capacity 4× super-resolution network that recovers fine textures, subtle edges, and realistic photographic detail.',
    recommendation: 'Best for photos, landscapes, artwork, and prints where maximum reconstruction quality matters.',
    maxScale: 8,
    presets: ['Balanced', 'Photography', 'Landscape', 'Artwork'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'chameleon': {
    name: 'Chameleon (ONNX / 4×)',
    file: resolveModelUrl(
      process.env.HF_CHAMELEON_MODEL || process.env.NEXT_PUBLIC_HF_CHAMELEON_MODEL || process.env.HG_CHAMELEON_MODEL,
      'https://huggingface.co/Joker5800/pixelify/blob/main/Chameleon.onnx'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    runtime: 'onnx',
    size: '6.5MB',
    badges: {
      quality: 'Fast & Clean 4×',
      time: '~60ms/tile',
      req: 'WebGPU / WASM',
    },
    description:
      'Chameleon is a compact 4× super-resolution model tuned for true-to-life color reproduction with a small download footprint.',
    recommendation: 'Best for quick previews, illustrations, and batch-style upscaling on any device.',
    maxScale: 8,
    presets: ['Balanced', 'Fast', 'Crisp', 'Illustration'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'samo-neo': {
    name: 'Samo Neo (ONNX / 4×)',
    file: resolveModelUrl(
      process.env.HF_SAMO_NEO_MODEL || process.env.NEXT_PUBLIC_HF_SAMO_NEO_MODEL || process.env.HG_SAMO_NEO_MODEL,
      'https://huggingface.co/Joker5800/pixelify/blob/main/SamoNeo.onnx'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    runtime: 'onnx',
    size: '29.9MB',
    badges: {
      quality: 'Web Photo Cleanup',
      time: '~220ms/tile',
      req: 'WebGPU / WASM',
    },
    description:
      'Samo Neo is a 4× photo restoration model tuned to clean compressed web photos, JPEG artifacts, and soft photographic details.',
    recommendation: 'Best for compressed web photos, social downloads, and real-world photography.',
    maxScale: 8,
    presets: ['Balanced', 'Photography', 'Portrait', 'Landscape'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'alpha-emina': {
    name: 'Alpha-Emina (ONNX / 4×)',
    file: resolveModelUrl(
      process.env.HF_ALPHA_EMINA_MODEL || process.env.NEXT_PUBLIC_HF_ALPHA_EMINA_MODEL || process.env.HG_ALPHA_EMINA_MODEL,
      'https://huggingface.co/Joker5800/pixelify/blob/main/Alpha-Emina.onnx'
    ),
    tileSize: 128,
    scale: 4,
    color: 'rgb',
    runtime: 'onnx',
    size: '2.5MB',
    badges: {
      quality: 'Sharp 4× Anime',
      time: '~45ms/tile',
      req: 'WebGPU / WASM',
    },
    description:
      'Alpha-Emina is a fast 4× super-resolution network built for sharp anime and cel art, crisp linework, and 2D artwork.',
    recommendation: 'Best for anime stills, cel animation, cartoons, and illustrated frames.',
    maxScale: 8,
    presets: ['Balanced', 'Anime', 'Crisp', 'Fast'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
  'sylvie-modern': {
    name: 'Sylvie Modern (ONNX / 2×)',
    file: resolveModelUrl(
      process.env.HF_SYLVIE_MODERN_MODEL || process.env.NEXT_PUBLIC_HF_SYLVIE_MODERN_MODEL || process.env.HG_SYLVIE_MODERN_MODEL,
      'https://huggingface.co/Joker5800/pixelify/blob/main/SylvieModern.onnx'
    ),
    tileSize: 128,
    scale: 2,
    color: 'rgb',
    runtime: 'onnx',
    size: '2.9MB',
    badges: {
      quality: 'Clean 2× Line Art',
      time: '~50ms/tile',
      req: 'WebGPU / WASM',
    },
    description:
      'Sylvie Modern is a lightweight 2× upscaler tuned for gentle polish on clean line art, flat shading, and animation frames.',
    recommendation: 'Best for 2× animation frames, line art, comics, and clean 2D illustrations.',
    maxScale: 2,
    presets: ['Balanced', 'Illustration', 'Crisp', 'Fast'],
    defaultPreset: 'Balanced',
    features: {
      faceRestore: true,
      colorEnhance: true,
      hdrBoost: true,
    },
  },
};

/** Optional remote URL for background removal model (Chopper) configured via env. */
export const CHOPPER_MODEL_URL =
  (process.env.HF_CHOPPER_MODEL || process.env.NEXT_PUBLIC_HF_CHOPPER_MODEL || process.env.HG_CHOPPER_MODEL)
    ? resolveModelUrl(
      process.env.HF_CHOPPER_MODEL || process.env.NEXT_PUBLIC_HF_CHOPPER_MODEL, 
      'chopper.onnx'
    )
    : undefined;

/** Remote URL for background removal model (Diablo) configured via env. Falls back to Hugging Face */
export const DIABLO_MODEL_URL = resolveModelUrl(
  process.env.HF_DIABLO_MODEL ||
    process.env.NEXT_PUBLIC_HF_DIABLO_MODEL ||
    process.env.HG_DIABLO_MODEL ||
    'https://huggingface.co/Joker5800/pixelify/resolve/main/Diablo.onnx',
  'Diablo.onnx'
);

/** Remote URLs for LiteRT WebAssembly runtimes hosted on Hugging Face */
export const LITERT_WASM_URLS = {
  compat: resolveModelUrl(
    process.env.HF_COMPACT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPACT_INTERNAL || process.env.HF_COMPAT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPAT_INTERNAL,
    'https://huggingface.co/Joker5800/pixelify/resolve/main/wasm/litert_wasm_compat_internal.wasm'
  ),
  internal: resolveModelUrl(
    process.env.HF_INTERNAL || process.env.NEXT_PUBLIC_HF_INTERNAL,
    'https://huggingface.co/Joker5800/pixelify/resolve/main/wasm/litert_wasm_internal.wasm'
  ),
  jspi: resolveModelUrl(
    process.env.HF_JSPI_INTERNAL || process.env.NEXT_PUBLIC_HF_JSPI_INTERNAL,
    'https://huggingface.co/Joker5800/pixelify/resolve/main/wasm/litert_wasm_jspi_internal.wasm'
  ),
  threaded: resolveModelUrl(
    process.env.HF_THREADED_INTERNAL || process.env.NEXT_PUBLIC_HF_THREADED_INTERNAL,
    'https://huggingface.co/Joker5800/pixelify/resolve/main/wasm/litert_wasm_threaded_internal.wasm'
  ),
};

export const MAX_OUTPUT_DIM = 16384;

/* ============================================================
   BACKGROUND REMOVER MODELS (Cutout Models)
   chopper   - High-Speed 512 Matting (transformers.js, ~44MB, fast)
   diablo    - Studio 1024 Matting network (raw ONNX,
               ~222MB first download, ultra-precision edges)
   ============================================================ */
export interface BgModelConfig {
  name: string;
  label: string;
  desc: string;
  size: string;
  file?: string;
  badges: {
    quality: string;
    time: string;
    req: string;
  };
  popular?: boolean;
  premium?: boolean;
}

export const BG_MODELS: Record<BgModelKey, BgModelConfig> = {
  chopper: {
    name: 'Chopper (Fast / Clean)',
    label: 'Chopper',
    desc: 'Fast neural cutouts with hair-safe edges.',
    size: '~190MB',
    file: CHOPPER_MODEL_URL,
    badges: {
      quality: 'Fast & Precise',
      time: '~1-2s',
      req: 'WebGPU / SIMD',
    },
    popular: true,
  },
  diablo: {
    name: 'Diablo (Ultra Precision)',
    label: 'Diablo',
    desc: 'Max edge fidelity for hair, fur & glass.',
    size: '~200MB',
    file: DIABLO_MODEL_URL,
    badges: {
      quality: 'Studio Matting',
      time: '~5-15s',
      req: 'WebGPU Preferred',
    },
    premium: true,
  },
};

export const DEFAULT_BG_MODEL: BgModelKey = 'chopper';

// export function detectBackend(): 'webgpu' | 'wasm' {
//   const isSecure =
//     location.hostname === 'localhost' || location.protocol === 'https:';
//   if (isSecure && 'gpu' in navigator && navigator.gpu) return 'webgpu';
//   return 'wasm';
// }

export const BACKGROUND_PROMPTS: BackgroundPrompt[] = [
  {
    id: 'futuristic',
    category: 'Futuristic',
    title: 'Neon Aurora Glow',
    prompt: 'A futuristic aurora gradient with soft neon blue and purple glows, abstract flowing light, ultra minimal, cinematic lighting, premium SaaS landing page background, no objects, dark theme, high resolution.',
    tags: ['Neon', 'Aurora', 'Cinematic', 'Dark Mode']
  },
  {
    id: 'glassmorphism',
    category: 'Glassmorphism',
    title: 'Translucent Ambient Glow',
    prompt: 'Dark glassmorphism interface background with floating translucent panels, subtle reflections, cyan and violet ambient glow, premium UI aesthetic, ultra clean, minimal.',
    tags: ['Glass', 'Translucent', 'Cyan Glow', 'Minimal']
  },
  {
    id: 'mesh-gradient',
    category: 'Mesh Gradient',
    title: 'Indigo & Cyan Mesh',
    prompt: 'Abstract mesh gradient in indigo, cyan, purple, soft blur, smooth transitions, premium AI startup landing page, modern web design background, dark mode.',
    tags: ['Mesh', 'Gradient', 'Indigo', 'Modern']
  },
  {
    id: 'technology',
    category: 'Technology',
    title: 'Neural Network Waves',
    prompt: 'Abstract AI neural network made of glowing particles and flowing lines on a dark background, elegant, futuristic, minimal, soft blue and violet lighting, high-end technology aesthetic.',
    tags: ['AI', 'Neural Lines', 'Particles', 'High-End']
  },
  {
    id: 'luxury',
    category: 'Luxury',
    title: 'Metallic Streaks & Grain',
    prompt: 'Minimal black background with soft metallic gradients, elegant blue light streaks, subtle grain texture, luxury SaaS product design, modern premium aesthetic.',
    tags: ['Luxury', 'Metallic', 'Black Theme', 'Grain']
  }
];

export const FEATURES = [
  {
    icon: '⚡',
    title: 'Lightning Fast',
    description: 'Hardware-accelerated local WebGPU inference delivers 8K results in milliseconds.'
  },
  {
    icon: '✨',
    title: 'AI Detail Enhancement',
    description: 'Generative edge reconstruction restores missing micro-textures and subtle contrast.'
  },
  {
    icon: '🎯',
    title: 'Face Restoration',
    description: 'AI facial landmark detector smooths skin, enhances eyes, and fixes portrait blur.'
  },
  {
    icon: '📸',
    title: '8K Ultra Super-Res',
    description: 'Scale low-res images up to 8K resolution (7680×4320) with lossless detail.'
  },
  {
    icon: '🖌',
    title: 'Smart Noise & Artifact Removal',
    description: 'Wipes out heavy JPEG compression artifacts, grain, and banding in 1-click.'
  },
  {
    icon: '🔒',
    title: '100% Privacy-First',
    description: 'All processing happens 100% client-side inside your browser. No server uploads.'
  }
];

export const FAQS = [
  {
    q: 'How does client-side AI image upscaling work?',
    a: 'We leverage Google LiteRT with WebGPU / WebAssembly acceleration. Neural network models run directly in your web browser, using your GPU to process pixel tensors without sending images to any remote server.'
  },
  {
    q: 'Does it cost money or require credits?',
    a: 'No! The browser studio runs 100% locally on your machine, so you can upscale unlimited photos, portraits, and graphics completely free of charge.'
  },
  {
    q: 'What is the maximum image size I can upscale?',
    a: 'You can input images up to 40MB and output up to 16,384 x 16,384 pixels (equivalent to 16K resolution) depending on your computer’s GPU memory.'
  },
  {
    q: 'Which image formats are supported?',
    a: 'We support PNG, JPEG, WEBP, GIF, and SVG inputs, with output options for lossless PNG, optimized WebP, or high-quality JPEG.'
  },
  {
    q: 'Do I need to install software or create an account?',
    a: 'No installation and no registration are required. Pixelify works directly in your browser: open the page, drop an image, and start upscaling. No sign-up, no email, no watermark on results.'
  },
  {
    q: 'Can I use the AI upscaler on my phone or tablet?',
    a: 'Yes. The studio is fully responsive and works on modern mobile browsers such as Chrome and Safari. For the fastest processing we recommend a device with WebGPU support, but WebAssembly fallback keeps it working everywhere.'
  },
  {
    q: 'Is the upscaled result watermarked?',
    a: 'Never. Output images are rendered locally on your device and downloaded without any watermark, logo, or quality cap. What you export is exactly what you see in the preview.'
  }
];

/* ==========================================================================
   BACKGROUND REMOVER PAGE CONTENT (SEO / ADS-READY SECTIONS)
   ========================================================================== */

export const BG_FEATURES = [
  {
    icon: '🪄',
    title: 'One-Click Neural Cutouts',
    description: 'Chopper AI detects your subject instantly and strips the background in a single click. No manual lassoing or green-screen required.'
  },
  {
    icon: '💇',
    title: 'Hair & Fur Precision',
    description: 'Bilateral reference segmentation preserves fine hair strands, fur, and semi-transparent edges that basic background erasers destroy.'
  },
  {
    icon: '🖼️',
    title: 'Replace or Blur Backgrounds',
    description: 'Drop your subject onto transparent, solid color, gradient, or custom photo backgrounds without ever leaving the canvas.'
  },
  {
    icon: '🖌️',
    title: 'Erase & Restore Brushes',
    description: 'Refine any edge after processing with real-time brushes, adjustable radii, zoom lens, and a full undo / redo history stack.'
  },
  {
    icon: '✨',
    title: 'Studio-Ready Effects',
    description: 'Add soft drop shadows, outlines, and brightness / contrast / saturation adjustments for polished e-commerce ready images.'
  },
  {
    icon: '🔒',
    title: '100% Private & Free',
    description: 'The neural network runs entirely inside your browser with Transformers.js. No uploads, no account, no watermark, and unlimited images.'
  }
];

export const BG_HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Upload Your Image',
    desc: 'Drag & drop a PNG, JPG, or WebP photo up to 20 MB, paste it with Ctrl+V, or click a sample image to try it instantly.',
    icon: '📥'
  },
  {
    num: '02',
    title: 'AI Removes the Background',
    desc: 'The Chopper model segments your subject on-device in seconds, fully automatically. Hair, glass, and complex edges included.',
    icon: '🪄'
  },
  {
    num: '03',
    title: 'Refine, Replace & Download',
    desc: 'Swap the background, apply effects, brush-fix edges, then export a transparent PNG, WebP, or JPG with one click.',
    icon: '⚡'
  }
];

/* ==========================================================================
   ADVANTAGE STRIPS (DLBunny-STYLE "Advantages" SECTIONS)
   ========================================================================== */

export interface AdvantageItem {
  title: string;
  desc: string;
  icon: string;
}

export const UPSCALER_ADVANTAGES: AdvantageItem[] = [
  {
    title: 'Free & Unlimited',
    desc: 'Upscale as many photos as you want. There are no daily caps, credits, or subscriptions.',
    icon: '♾️'
  },
  {
    title: 'No Sign-Up Required',
    desc: 'Open the page and start working immediately. No account, email, or login ever needed.',
    icon: '🚫'
  },
  {
    title: 'Runs on Your Device',
    desc: 'WebGPU / WASM inference means zero uploads, ideal for private, NDA, or client images.',
    icon: '💻'
  },
  {
    title: 'Watermark-Free Output',
    desc: 'Download lossless PNG or WebP exports with no watermark, logo, or quality penalty.',
    icon: '✅'
  }
];

export const BG_ADVANTAGES: AdvantageItem[] = [
  {
    title: 'Completely Free',
    desc: 'Bookmark the page and remove backgrounds from unlimited images, free forever.',
    icon: '🆓'
  },
  {
    title: 'No Registration',
    desc: 'No account or email needed. Drop an image and the AI starts cutting instantly.',
    icon: '🔓'
  },
  {
    title: 'Private by Design',
    desc: 'Every cutout is computed locally in your browser. Images are never uploaded anywhere.',
    icon: '🛡️'
  },
  {
    title: 'Direct Support',
    desc: 'Hit a problem? Reach the team directly through the Contact page and get help fast.',
    icon: '📮'
  }
];
