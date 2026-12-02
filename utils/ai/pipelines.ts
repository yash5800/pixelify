/**
 * High-level inference pipelines for the three image tools.
 *
 * All preprocessing and postprocessing lives here (main thread). The worker
 * receives named float32 tensors only, which keeps the runtime generic and
 * makes each pipeline easy to reason about.
 */
import type { AiTensorOutput } from '../../lib/onnx/types';
import {
  canvasFromImageData,
  clamp,
  copyCanvas,
  createCanvas,
  get2d,
  imageDataFromCanvas,
  resizeCanvas,
  squareCropRect,
  type Rect,
} from './image';
import {
  chwToImageData,
  imageDataToRgbChw,
  resizeFloatChannel,
  type MaskData,
} from './tensor';
import {
  labLToGray,
  renderLabToRgba,
  rgbaToLightnessPlane,
  rgbToLab,
} from './lab';
import { renderColorizedWebGL2 } from './photoColorizerGpu';
import {
  compositeAlignedFace,
  compositeBoxFace,
  cropAlignedFace,
  cropFaceBox,
  detectFaces,
  type FaceRunner,
} from './face';

export type AiRunner = (
  feeds: { name: string; data: Float32Array; dims: number[] }[],
  outputNames: string[],
  options?: { signal?: AbortSignal }
) => Promise<Record<string, AiTensorOutput>>;

export type PipelineProgress = (percent: number, text: string) => void;

export interface PipelineOutput {
  canvas: HTMLCanvasElement;
  elapsedMs: number;
  detail?: string;
}

export class PipelineError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'PipelineError';
    this.code = code;
  }
}

export interface VectorMaskInput {
  width: number;
  height: number;
  count: number;
  bbox: Rect | null;
  paintCrop: (ctx: CanvasRenderingContext2D, rect: Rect) => void;
}

function isVectorMask(
  mask: MaskData | VectorMaskInput
): mask is VectorMaskInput {
  return 'paintCrop' in mask;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('The operation was cancelled.', 'AbortError');
  }
}

function buildMaskCanvas(
  mask: MaskData | VectorMaskInput,
  rect: Rect
): HTMLCanvasElement {
  const canvas = createCanvas(rect.width, rect.height);
  const ctx = get2d(canvas);
  if (isVectorMask(mask)) {
    mask.paintCrop(ctx, rect);
    return canvas;
  }

  const image = new ImageData(rect.width, rect.height);
  const target = image.data;
  for (let y = 0; y < rect.height; y++) {
    const sourceRow = (rect.y + y) * mask.width + rect.x;
    for (let x = 0; x < rect.width; x++) {
      if (mask.data[sourceRow + x]) {
        const i = (y * rect.width + x) * 4;
        target[i] = 255;
        target[i + 1] = 255;
        target[i + 2] = 255;
        target[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function featherMask(
  mask: HTMLCanvasElement,
  radius: number
): HTMLCanvasElement {
  const canvas = createCanvas(mask.width, mask.height);
  const ctx = get2d(canvas);
  try {
    ctx.filter = `blur(${radius}px)`;
  } catch {
    /* hard edge is an acceptable fallback */
  }
  ctx.drawImage(mask, 0, 0);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Eren Model object removal                                           */
/* ------------------------------------------------------------------ */

export async function runObjectRemover(
  source: HTMLCanvasElement,
  mask: MaskData | VectorMaskInput,
  run: AiRunner,
  onProgress: PipelineProgress,
  signal?: AbortSignal
): Promise<PipelineOutput> {
  if (!mask.bbox || mask.count === 0) {
    throw new PipelineError(
      'EMPTY_MASK',
      'Paint over the object you want to remove first.'
    );
  }

  throwIfAborted(signal);
  const startedAt = performance.now();
  const bbox = mask.bbox;

  const longest = Math.min(2048, Math.max(source.width, source.height));
  const desiredSide = Math.max(bbox.width, bbox.height) * 2.2;
  const side = clamp(Math.round(desiredSide), 256, longest);
  const rect = squareCropRect(
    bbox.x + bbox.width / 2,
    bbox.y + bbox.height / 2,
    side,
    source.width,
    source.height
  );

  onProgress(8, 'Preparing the repair area');

  const crop = createCanvas(512, 512);
  const cropCtx = get2d(crop, true);
  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = 'high';
  cropCtx.drawImage(
    source,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    0,
    0,
    512,
    512
  );

  const binaryMask = buildMaskCanvas(mask, rect);
  const mask512 = createCanvas(512, 512);
  const maskCtx = get2d(mask512, true);
  maskCtx.imageSmoothingEnabled = false;
  maskCtx.drawImage(binaryMask, 0, 0, 512, 512);

  const imageData = cropCtx.getImageData(0, 0, 512, 512);
  const maskData = maskCtx.getImageData(0, 0, 512, 512);
  const maskTensor = new Float32Array(512 * 512);
  const rawMask = maskData.data;
  for (let i = 0, p = 0; i < rawMask.length; i += 4, p++) {
    maskTensor[p] = rawMask[i + 3] > 127 ? 1 : 0;
  }

  const imageTensor = imageDataToRgbChw(imageData, 1 / 255, 0);

  onProgress(16, 'Rebuilding texture with Eren Model');

  const outputs = await run(
    [
      { name: 'image', data: imageTensor, dims: [1, 3, 512, 512] },
      { name: 'mask', data: maskTensor, dims: [1, 1, 512, 512] },
    ],
    ['output'],
    { signal }
  );

  throwIfAborted(signal);
  const output = outputs.output;
  if (!output || output.data.length < 512 * 512 * 3) {
    throw new Error('Eren Model returned an unexpected tensor shape.');
  }

  onProgress(92, 'Blending the repaired pixels');

  const patch512 = canvasFromImageData(
    chwToImageData(output.data, 512, 512, 1, 0)
  );
  const patch = createCanvas(rect.width, rect.height);
  const patchCtx = get2d(patch);
  patchCtx.imageSmoothingEnabled = true;
  patchCtx.imageSmoothingQuality = 'high';
  patchCtx.drawImage(patch512, 0, 0, rect.width, rect.height);

  const softMask = featherMask(
    binaryMask,
    Math.max(2, Math.round(Math.min(rect.width, rect.height) * 0.012))
  );
  patchCtx.globalCompositeOperation = 'destination-in';
  patchCtx.drawImage(softMask, 0, 0);
  patchCtx.globalCompositeOperation = 'source-over';

  const result = copyCanvas(source);
  get2d(result).drawImage(patch, rect.x, rect.y);

  onProgress(100, 'Object removed');
  return {
    canvas: result,
    elapsedMs: performance.now() - startedAt,
    detail: `${rect.width}×${rect.height} repair region`,
  };
}

/* ------------------------------------------------------------------ */
/* Mjolnir Model colorization                                          */
/* ------------------------------------------------------------------ */

/**
 * Cached color prediction for one source image. The expensive model run only
 * happens once; the strength/tone sliders re-blend these planes via WebGL2
 * (or zero-alloc LUT fallback), so post-result adjustments are instant.
 */
export interface PhotoColorizerChroma {
  source?: HTMLCanvasElement;
  abA?: Float32Array;
  abB?: Float32Array;
  abWidth?: number;
  abHeight?: number;
  /** Lightness plane (0–100) at source resolution (computed lazily on CPU fallback). */
  L?: Float32Array;
  /** Predicted a chroma plane at source resolution (computed lazily on CPU fallback). */
  a?: Float32Array;
  /** Predicted b chroma plane at source resolution (computed lazily on CPU fallback). */
  b?: Float32Array;
  width: number;
  height: number;
}

export interface PhotoColorizerOutput extends PipelineOutput {
  chroma: PhotoColorizerChroma;
}

/**
 * Post-colorization controls. All values use 0–100 UI units so the stored job
 * settings, sliders and render path share one scale.
 */
export interface PhotoColorizerAdjustments {
  /** Predicted chroma blend; 100 is the full model output. */
  strength: number;
  /** Lightness shift; 50 is neutral. */
  brightness: number;
  /** Contrast around mid-grey; 50 is neutral. */
  contrast: number;
  /** Chroma multiplier; 50 keeps the model prediction as-is. */
  saturation: number;
}

export const DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS: PhotoColorizerAdjustments = {
  strength: 100,
  brightness: 50,
  contrast: 50,
  saturation: 50,
};

function ensureCpuPlanes(chroma: PhotoColorizerChroma): {
  L: Float32Array;
  a: Float32Array;
  b: Float32Array;
} {
  if (chroma.L && chroma.a && chroma.b) {
    return { L: chroma.L, a: chroma.a, b: chroma.b };
  }
  if (!chroma.source || !chroma.abA || !chroma.abB) {
    throw new Error('Photo Colorizer chroma cache is incomplete.');
  }
  const abW = chroma.abWidth ?? 256;
  const abH = chroma.abHeight ?? 256;
  const aFull = resizeFloatChannel(chroma.abA, abW, abH, chroma.width, chroma.height);
  const bFull = resizeFloatChannel(chroma.abB, abW, abH, chroma.width, chroma.height);
  const original = imageDataFromCanvas(chroma.source);
  const L = rgbaToLightnessPlane(original.data, chroma.width * chroma.height);
  chroma.L = L;
  chroma.a = aFull;
  chroma.b = bFull;
  return { L, a: aFull, b: bFull };
}

/**
 * Blend cached chroma into the cached lightness, then apply the tone and
 * saturation controls in the same pass. Nothing here touches the model.
 */
function renderColorized(
  chroma: PhotoColorizerChroma,
  settings: PhotoColorizerAdjustments
): HTMLCanvasElement {
  const { width, height } = chroma;

  const strength = clamp(settings.strength / 100, 0, 1);
  const brightness = clamp(settings.brightness, 0, 100);
  const contrast = clamp(settings.contrast, 0, 100);
  const saturation = clamp(settings.saturation, 0, 100);

  // Match the upscaler's bounded adjustments: ±16 L for brightness and a
  // 0.55–1.45 contrast factor around mid-grey.
  const lightnessOffset = ((brightness - 50) / 50) * 16;
  const contrastFactor = 1 + ((contrast - 50) / 50) * 0.45;
  const chromaFactor =
    strength *
    (saturation <= 50
      ? saturation / 50
      : 1 + ((saturation - 50) / 50) * 0.5);

  if (chroma.source && chroma.abA && chroma.abB) {
    const gpuCanvas = renderColorizedWebGL2({
      source: chroma.source,
      abA: chroma.abA,
      abB: chroma.abB,
      abWidth: chroma.abWidth ?? 256,
      abHeight: chroma.abHeight ?? 256,
      lightnessOffset,
      contrastFactor,
      chromaFactor,
    });
    if (gpuCanvas) return gpuCanvas;
  }

  const { L, a, b } = ensureCpuPlanes(chroma);
  const image = new ImageData(width, height);
  renderLabToRgba(
    L,
    a,
    b,
    image.data,
    lightnessOffset,
    contrastFactor,
    chromaFactor
  );
  return canvasFromImageData(image);
}

/** Re-render an existing colorization without running Mjolnir Model again. */
export function applyColorAdjustments(
  chroma: PhotoColorizerChroma,
  settings: PhotoColorizerAdjustments
): HTMLCanvasElement {
  return renderColorized(chroma, settings);
}

function buildGrayscaleChw256(smallData: ImageData): Float32Array {
  const { width, height, data } = smallData;
  const plane = width * height;
  const out = new Float32Array(plane * 3);
  const inv255 = 1 / 255;

  for (let i = 0, p = 0; p < plane; i += 4, p++) {
    const lab = rgbToLab(data[i], data[i + 1], data[i + 2]);
    const [r, g, b] = labLToGray(lab.L);
    out[p] = r * inv255;
    out[p + plane] = g * inv255;
    out[p + plane * 2] = b * inv255;
  }
  return out;
}

export async function runPhotoColorizer(
  source: HTMLCanvasElement,
  run: AiRunner,
  settings: PhotoColorizerAdjustments,
  onProgress: PipelineProgress,
  signal?: AbortSignal
): Promise<PhotoColorizerOutput> {
  throwIfAborted(signal);
  const startedAt = performance.now();

  onProgress(8, 'Reading luminance');
  const small = resizeCanvas(source, 256, 256, true);
  const smallData = imageDataFromCanvas(small);
  const input = buildGrayscaleChw256(smallData);

  onProgress(16, 'Predicting natural color with Mjolnir Model');

  const outputs = await run(
    [{ name: 'image', data: input, dims: [1, 3, 256, 256] }],
    ['output'],
    { signal }
  );

  throwIfAborted(signal);
  const output = outputs.output;
  if (!output || output.data.length < 2 * 256 * 256) {
    throw new Error('Mjolnir Model returned an unexpected tensor shape.');
  }

  const plane = 256 * 256;
  const abA = output.data.subarray(0, plane);
  const abB = output.data.subarray(plane, plane * 2);

  onProgress(86, 'Restoring the original detail');

  const chroma: PhotoColorizerChroma = {
    source,
    abA,
    abB,
    abWidth: 256,
    abHeight: 256,
    width: source.width,
    height: source.height,
  };

  const canvas = renderColorized(chroma, settings);

  onProgress(100, 'Color restored');
  return {
    canvas,
    elapsedMs: performance.now() - startedAt,
    detail: `${Math.round(clamp(settings.strength, 0, 100))}% color strength`,
    chroma,
  };
}

/* ------------------------------------------------------------------ */
/* Visage Model face restoration                                       */
/* ------------------------------------------------------------------ */

export type FaceEnhancerMode = 'auto' | 'manual' | 'full';

export interface FaceEnhancerOptions {
  mode: FaceEnhancerMode;
  boxes?: Rect[];
  /** Full-image mode caps the working resolution at 1536 px. */
  maxFullSide?: number;
}

export interface FaceEnhancerOutput extends PipelineOutput {
  faces: number;
  downscaled: boolean;
}

function gfpganInput(canvas: HTMLCanvasElement): Float32Array {
  return imageDataToRgbChw(
    imageDataFromCanvas(canvas),
    2 / 255,
    -1
  );
}

function gfpganOutput(output: AiTensorOutput): HTMLCanvasElement {
  return canvasFromImageData(
    chwToImageData(output.data, 512, 512, 127.5, 127.5)
  );
}

function smoothstep(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

export async function runFaceEnhancer(
  source: HTMLCanvasElement,
  options: FaceEnhancerOptions,
  run: AiRunner,
  runFace: FaceRunner,
  onProgress: PipelineProgress,
  signal?: AbortSignal
): Promise<FaceEnhancerOutput> {
  throwIfAborted(signal);
  const startedAt = performance.now();
  const result = copyCanvas(source);

  if (options.mode === 'auto') {
    onProgress(4, 'Finding faces with face detection');
    const faces = await detectFaces(source, runFace, signal);
    if (faces.length === 0) {
      throw new PipelineError(
        'NO_FACES',
        'No faces were detected. Draw a manual box around each face, or switch to Full image mode.'
      );
    }

    let currentAligned = cropAlignedFace(source, faces[0]);
    let currentInput = gfpganInput(currentAligned.canvas);

    for (let index = 0; index < faces.length; index++) {
      throwIfAborted(signal);
      const percent = 10 + Math.round((index / faces.length) * 82);
      onProgress(
        percent,
        `Restoring face ${index + 1} of ${faces.length}`
      );

      const pending = run(
        [
          {
            name: 'input',
            data: currentInput,
            dims: [1, 3, 512, 512],
          },
        ],
        ['output'],
        { signal }
      );

      // Pipeline next face crop + tensor prep while the worker runs inference.
      let nextAligned: ReturnType<typeof cropAlignedFace> | null = null;
      let nextInput: Float32Array | null = null;
      if (index + 1 < faces.length) {
        nextAligned = cropAlignedFace(source, faces[index + 1]);
        nextInput = gfpganInput(nextAligned.canvas);
      }

      const outputs = await pending;
      const output = outputs.output;
      if (!output || output.data.length < 512 * 512 * 3) {
        throw new Error('Visage Model returned an unexpected tensor shape.');
      }
      compositeAlignedFace(result, gfpganOutput(output), currentAligned.matrix);

      if (nextAligned && nextInput) {
        currentAligned = nextAligned;
        currentInput = nextInput;
      }
    }

    onProgress(100, 'Faces restored');
    return {
      canvas: result,
      elapsedMs: performance.now() - startedAt,
      faces: faces.length,
      downscaled: false,
      detail: `${faces.length} ${faces.length === 1 ? 'face' : 'faces'} aligned`,
    };
  }

  if (options.mode === 'manual') {
    const boxes = options.boxes?.filter(
      (box) => box.width >= 24 && box.height >= 24
    );
    if (!boxes || boxes.length === 0) {
      throw new PipelineError(
        'NO_BOXES',
        'Draw at least one box around a face, or switch to Auto mode.'
      );
    }

    let currentCrop = cropFaceBox(source, boxes[0]);
    let currentInput = gfpganInput(currentCrop.canvas);

    for (let index = 0; index < boxes.length; index++) {
      throwIfAborted(signal);
      onProgress(
        10 + Math.round((index / boxes.length) * 82),
        `Restoring selection ${index + 1} of ${boxes.length}`
      );

      const pending = run(
        [
          {
            name: 'input',
            data: currentInput,
            dims: [1, 3, 512, 512],
          },
        ],
        ['output'],
        { signal }
      );

      let nextCrop: ReturnType<typeof cropFaceBox> | null = null;
      let nextInput: Float32Array | null = null;
      if (index + 1 < boxes.length) {
        nextCrop = cropFaceBox(source, boxes[index + 1]);
        nextInput = gfpganInput(nextCrop.canvas);
      }

      const outputs = await pending;
      const output = outputs.output;
      if (!output || output.data.length < 512 * 512 * 3) {
        throw new Error('Visage Model returned an unexpected tensor shape.');
      }
      compositeBoxFace(result, gfpganOutput(output), currentCrop.rect);

      if (nextCrop && nextInput) {
        currentCrop = nextCrop;
        currentInput = nextInput;
      }
    }

    onProgress(100, 'Selections restored');
    return {
      canvas: result,
      elapsedMs: performance.now() - startedAt,
      faces: boxes.length,
      downscaled: false,
      detail: `${boxes.length} manual ${boxes.length === 1 ? 'box' : 'boxes'}`,
    };
  }

  /* Full-image tiled restoration. */
  const maxSide = options.maxFullSide ?? 1536;
  const longest = Math.max(source.width, source.height);
  const downscaled = longest > maxSide;
  const work = downscaled
    ? resizeCanvas(
        source,
        Math.round((source.width * maxSide) / longest),
        Math.round((source.height * maxSide) / longest),
        true
      )
    : copyCanvas(source);

  const cols = Math.min(3, Math.max(1, Math.ceil(work.width / 512)));
  const rows = Math.min(3, Math.max(1, Math.ceil(work.height / 512)));
  const cellWidth = work.width / cols;
  const cellHeight = work.height / rows;
  const tileCount = cols * rows;

  const rects: Rect[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const centerX = (col + 0.5) * cellWidth;
      const centerY = (row + 0.5) * cellHeight;
      const side = Math.max(cellWidth, cellHeight) + 128;
      rects.push(
        squareCropRect(centerX, centerY, side, work.width, work.height)
      );
    }
  }

  const prepareTile = (rect: Rect): Float32Array => {
    const crop = createCanvas(512, 512);
    const cropCtx = get2d(crop, true);
    cropCtx.imageSmoothingEnabled = true;
    cropCtx.imageSmoothingQuality = 'high';
    cropCtx.drawImage(
      work,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      512,
      512
    );
    return gfpganInput(crop);
  };

  const accumR = new Float32Array(work.width * work.height);
  const accumG = new Float32Array(work.width * work.height);
  const accumB = new Float32Array(work.width * work.height);
  const accumW = new Float32Array(work.width * work.height);

  let currentInput = prepareTile(rects[0]);

  for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
    throwIfAborted(signal);
    const rect = rects[tileIndex];
    onProgress(
      6 + Math.round((tileIndex / tileCount) * 88),
      `Restoring tile ${tileIndex + 1} of ${tileCount}`
    );

    const pending = run(
      [
        {
          name: 'input',
          data: currentInput,
          dims: [1, 3, 512, 512],
        },
      ],
      ['output'],
      { signal }
    );

    // Overlap next tile crop & tensor prep with worker inference.
    const nextInput =
      tileIndex + 1 < tileCount ? prepareTile(rects[tileIndex + 1]) : null;

    const outputs = await pending;
    const output = outputs.output;
    if (!output || output.data.length < 512 * 512 * 3) {
      throw new Error('Visage Model returned an unexpected tensor shape.');
    }

    const patch = resizeCanvas(
      gfpganOutput(output),
      rect.width,
      rect.height,
      true
    );
    const patchData = imageDataFromCanvas(patch).data;
    const featherX = Math.max(8, Math.round(rect.width * 0.08));
    const featherY = Math.max(8, Math.round(rect.height * 0.08));

    const wxTable = new Float32Array(rect.width);
    const leftEdge = rect.x === 0;
    const rightEdge = rect.x + rect.width === work.width;
    for (let x = 0; x < rect.width; x++) {
      const distanceX = Math.min(x, rect.width - 1 - x);
      wxTable[x] =
        (leftEdge && x < featherX) ||
        (rightEdge && rect.width - 1 - x < featherX)
          ? 1
          : smoothstep(distanceX / featherX);
    }

    const topEdge = rect.y === 0;
    const bottomEdge = rect.y + rect.height === work.height;

    for (let y = 0; y < rect.height; y++) {
      const py = rect.y + y;
      const distanceY = Math.min(y, rect.height - 1 - y);
      const wy =
        (topEdge && y < featherY) ||
        (bottomEdge && rect.height - 1 - y < featherY)
          ? 1
          : smoothstep(distanceY / featherY);

      const srcRowOffset = y * rect.width * 4;
      const dstRowOffset = py * work.width + rect.x;

      for (let x = 0; x < rect.width; x++) {
        const weight = wxTable[x] * wy;
        if (weight <= 0.0001) continue;

        const sourceIndex = srcRowOffset + x * 4;
        const targetIndex = dstRowOffset + x;
        accumR[targetIndex] += patchData[sourceIndex] * weight;
        accumG[targetIndex] += patchData[sourceIndex + 1] * weight;
        accumB[targetIndex] += patchData[sourceIndex + 2] * weight;
        accumW[targetIndex] += weight;
      }
    }

    if (nextInput) {
      currentInput = nextInput;
    }
  }

  onProgress(96, 'Blending restored tiles');
  const original = imageDataFromCanvas(work);
  const blended = new ImageData(work.width, work.height);
  const blendedData = blended.data;
  const origData = original.data;
  for (let p = 0, i = 0; p < accumW.length; p++, i += 4) {
    const weight = accumW[p];
    if (weight > 0.0001) {
      blendedData[i] = Math.round(accumR[p] / weight);
      blendedData[i + 1] = Math.round(accumG[p] / weight);
      blendedData[i + 2] = Math.round(accumB[p] / weight);
    } else {
      blendedData[i] = origData[i];
      blendedData[i + 1] = origData[i + 1];
      blendedData[i + 2] = origData[i + 2];
    }
    blendedData[i + 3] = 255;
  }

  onProgress(100, 'Full image restored');
  return {
    canvas: canvasFromImageData(blended),
    elapsedMs: performance.now() - startedAt,
    faces: 0,
    downscaled,
    detail: `${tileCount} ${tileCount === 1 ? 'tile' : 'tiles'}${downscaled ? ' · resized to 1536 px' : ''}`,
  };
}
