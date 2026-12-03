import type { AiModelConfig, AiModelKey } from './onnx/types';

/**
 * Hugging Face ONNX model registry.
 *
 * All four weights are fetched from the same public repository and streamed
 * into the browser's `onnx-models` Cache API by `workers/aiTool.worker.ts`.
 */
const MODEL_BASE_URL =
  'https://huggingface.co/Joker5800/pixelify/resolve/main/';

function model(
  key: AiModelKey,
  file: string,
  preferredEngine: AiModelConfig['preferredEngine'],
  sizeBytes: number,
  sizeLabel: string,
  inputNames: string[],
  outputNames: string[],
  description: string
): AiModelConfig {
  return {
    key,
    file,
    url: `${MODEL_BASE_URL}${file}`,
    preferredEngine,
    sizeBytes,
    sizeLabel,
    inputNames,
    outputNames,
    description,
  };
}

/** Navbar labels for every downloadable AI model, including helpers. */
export const AI_MODEL_DOWNLOAD_NAMES: Record<AiModelKey, string> = {
  objectRemover: 'Object Remover · Eren',
  faceEnhancer: 'Face Enhancer · Visage',
  photoColorizer: 'Photo Colorizer · Mjolnir',
  faceDetect: 'Face Detection',
};

export const AI_MODELS: Record<AiModelKey, AiModelConfig> = {
  objectRemover: model(
    'objectRemover',
    'Eren.onnx',
    'webgpu',
    106_291_403,
    '101 MB',
    ['image', 'mask'],
    ['output'],
    'Eren Model removes objects and repairs the surrounding texture.'
  ),
  faceEnhancer: model(
    'faceEnhancer',
    'Visage.onnx',
    'webgpu',
    170_305_678,
    '162 MB',
    ['input'],
    ['output'],
    'Visage Model face restoration — recovers detail, sharpness and natural skin texture.'
  ),
  photoColorizer: model(
    'photoColorizer',
    'Mjolnir.onnx',
    'webgpu',
    115_401_645,
    '110 MB',
    ['image'],
    ['output'],
    'Mjolnir Model — predicts natural chroma for black-and-white photographs.'
  ),
  faceDetect: model(
    'faceDetect',
    'face_detection.onnx',
    'wasm',
    232_589,
    '228 KB',
    ['input'],
    [
      'cls_8',
      'cls_16',
      'cls_32',
      'obj_8',
      'obj_16',
      'obj_32',
      'bbox_8',
      'bbox_16',
      'bbox_32',
      'kps_8',
      'kps_16',
      'kps_32',
    ],
    'Face detection model — locates faces and five landmarks for aligned Visage Model restoration.'
  ),
};

export type AiToolKey = 'objectRemover' | 'faceEnhancer' | 'photoColorizer';

export interface AiToolMeta {
  key: AiToolKey;
  route: `/${string}/`;
  model: AiModelKey;
  label: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  resultSuffix: string;
  maxFileMB: number;
  maxSourceSide: number;
  icon: 'objectRemover' | 'faceEnhancer' | 'photoColorizer';
}

export const AI_TOOLS: Record<AiToolKey, AiToolMeta> = {
  objectRemover: {
    key: 'objectRemover',
    route: '/object-remover/',
    model: 'objectRemover',
    label: 'Object Remover',
    shortLabel: 'Object Remover',
    eyebrow: 'Object removal · Eren Model',
    title: 'Erase anything. Keep everything else.',
    description:
      'Paint over an object and Eren Model rebuilds the background with coherent texture — entirely inside your browser.',
    action: 'Remove object',
    resultSuffix: 'object-removed',
    maxFileMB: 25,
    maxSourceSide: 3072,
    icon: 'objectRemover',
  },
  faceEnhancer: {
    key: 'faceEnhancer',
    route: '/face-enhancer/',
    model: 'faceEnhancer',
    label: 'Face Enhancer',
    shortLabel: 'Face Enhancer',
    eyebrow: 'Face restoration · Visage Model + Face Detection',
    title: 'Bring faces back into focus.',
    description:
      'The face detector finds every face, aligns it, and Visage Model restores detail, clarity and natural skin texture.',
    action: 'Restore faces',
    resultSuffix: 'face-enhanced',
    maxFileMB: 25,
    maxSourceSide: 3072,
    icon: 'faceEnhancer',
  },
  photoColorizer: {
    key: 'photoColorizer',
    route: '/photo-colorizer/',
    model: 'photoColorizer',
    label: 'Photo Colorizer',
    shortLabel: 'Photo Colorizer',
    eyebrow: 'Colorization · Mjolnir Model',
    title: 'Give old photographs a second life.',
    description:
      'Mjolnir Model predicts natural color from luminance while preserving the original grain, contrast and detail.',
    action: 'Run Photo Colorizer',
    resultSuffix: 'colorized',
    maxFileMB: 25,
    maxSourceSide: 2560,
    icon: 'photoColorizer',
  },
};

export const AI_TOOL_LIST: AiToolMeta[] = [
  AI_TOOLS.objectRemover,
  AI_TOOLS.faceEnhancer,
  AI_TOOLS.photoColorizer,
];

/** Look up a studio tool from its URL segment, e.g. `object-remover`. */
export const AI_TOOL_BY_PATH: Record<string, AiToolKey> = Object.fromEntries(
  (Object.keys(AI_TOOLS) as AiToolKey[]).map((key) => [
    AI_TOOLS[key].route.replace(/^\/|\/$/g, ''),
    key,
  ])
);

/** Accepted input types for the three image tools. */
export const AI_ACCEPTED_TYPES = 'image/png,image/jpeg,image/webp,image/avif';
