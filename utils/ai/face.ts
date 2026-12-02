/**
 * Face detection + five-point similarity alignment.
 *
 * The detector is fed a letterboxed 640×640 BGR image in 0–255, matching the
 * OpenCV FaceDetectorYN reference. Boxes and landmarks are mapped back through
 * the letterbox before any cropping happens.
 */
import type { AiTensorOutput } from '../../lib/onnx/types';
import { createCanvas, get2d, squareCropRect, type Rect } from './image';
import { imageDataToBgrChw } from './tensor';

export interface Point {
  x: number;
  y: number;
}

export interface FaceDetection {
  score: number;
  box: Rect;
  landmarks: Point[];
}

export type Matrix2D = [number, number, number, number, number, number];

export type FaceRunner = (
  feeds: { name: string; data: Float32Array; dims: number[] }[],
  outputNames: string[],
  options?: { signal?: AbortSignal }
) => Promise<Record<string, AiTensorOutput>>;

const FACE_INPUT = 640;
const SCORE_THRESHOLD = 0.65;
const NMS_THRESHOLD = 0.3;
const MAX_FACES = 12;

/** Standard FFHQ 512 template used by Visage / facexlib. */
export const FFHQ_TEMPLATE: Point[] = [
  { x: 192.98138, y: 239.94708 },
  { x: 318.90277, y: 240.1936 },
  { x: 256.63416, y: 314.01935 },
  { x: 201.26117, y: 371.41043 },
  { x: 313.08905, y: 371.15118 },
];

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function iou(a: Rect, b: Rect): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  if (inter <= 0) return 0;
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

function nms(faces: FaceDetection[], threshold: number): FaceDetection[] {
  const sorted = [...faces].sort((a, b) => b.score - a.score);
  const kept: FaceDetection[] = [];
  for (const face of sorted) {
    if (kept.some((other) => iou(face.box, other.box) > threshold)) continue;
    kept.push(face);
    if (kept.length >= MAX_FACES) break;
  }
  return kept;
}

export async function detectFaces(
  source: HTMLCanvasElement,
  run: FaceRunner,
  signal?: AbortSignal
): Promise<FaceDetection[]> {
  const scale = Math.min(
    FACE_INPUT / source.width,
    FACE_INPUT / source.height
  );
  const drawWidth = Math.max(1, Math.round(source.width * scale));
  const drawHeight = Math.max(1, Math.round(source.height * scale));
  const padX = Math.floor((FACE_INPUT - drawWidth) / 2);
  const padY = Math.floor((FACE_INPUT - drawHeight) / 2);

  const input = createCanvas(FACE_INPUT, FACE_INPUT);
  const ctx = get2d(input);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FACE_INPUT, FACE_INPUT);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, padX, padY, drawWidth, drawHeight);

  const image = ctx.getImageData(0, 0, FACE_INPUT, FACE_INPUT);
  const tensor = imageDataToBgrChw(image, 1, 0);

  const outputNames = [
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
  ];

  const outputs = await run(
    [{ name: 'input', data: tensor, dims: [1, 3, FACE_INPUT, FACE_INPUT] }],
    outputNames,
    { signal }
  );

  const detections: FaceDetection[] = [];

  for (const stride of [8, 16, 32] as const) {
    const cols = Math.floor(FACE_INPUT / stride);
    const rows = Math.floor(FACE_INPUT / stride);
    const count = cols * rows;
    const cls = outputs[`cls_${stride}`]?.data;
    const obj = outputs[`obj_${stride}`]?.data;
    const bbox = outputs[`bbox_${stride}`]?.data;
    const kps = outputs[`kps_${stride}`]?.data;
    if (!cls || !obj || !bbox || !kps) continue;

    for (let index = 0; index < count; index++) {
      const score = Math.sqrt(
        Math.max(0, cls[index]) * Math.max(0, obj[index])
      );
      if (!Number.isFinite(score) || score < SCORE_THRESHOLD) continue;

      const row = Math.floor(index / cols);
      const col = index % cols;
      const dx = bbox[index * 4];
      const dy = bbox[index * 4 + 1];
      const dw = bbox[index * 4 + 2];
      const dh = bbox[index * 4 + 3];
      if (
        !Number.isFinite(dx) ||
        !Number.isFinite(dy) ||
        !Number.isFinite(dw) ||
        !Number.isFinite(dh)
      ) {
        continue;
      }

      const cx = (col + dx) * stride;
      const cy = (row + dy) * stride;
      const width = Math.exp(Math.min(20, dw)) * stride;
      const height = Math.exp(Math.min(20, dh)) * stride;
      if (!Number.isFinite(width) || !Number.isFinite(height)) continue;

      const landmarks: Point[] = [];
      for (let point = 0; point < 5; point++) {
        const lx = kps[index * 10 + point * 2];
        const ly = kps[index * 10 + point * 2 + 1];
        landmarks.push({
          x: ((col + lx) * stride - padX) / scale,
          y: ((row + ly) * stride - padY) / scale,
        });
      }

      const box: Rect = {
        x: (cx - width / 2 - padX) / scale,
        y: (cy - height / 2 - padY) / scale,
        width: width / scale,
        height: height / scale,
      };

      if (
        !landmarks.every(
          (point) => Number.isFinite(point.x) && Number.isFinite(point.y)
        )
      ) {
        continue;
      }

      const left = Math.max(0, Math.min(source.width, box.x));
      const top = Math.max(0, Math.min(source.height, box.y));
      const right = Math.max(0, Math.min(source.width, box.x + box.width));
      const bottom = Math.max(0, Math.min(source.height, box.y + box.height));
      if (right - left < 1 || bottom - top < 1) continue;

      detections.push({
        score: clamp01(score),
        box: {
          x: left,
          y: top,
          width: right - left,
          height: bottom - top,
        },
        landmarks,
      });
    }
  }

  return nms(detections, NMS_THRESHOLD).filter(
    (face) => face.box.width >= 16 && face.box.height >= 16
  );
}

/**
 * Least-squares similarity transform (uniform scale + rotation + translation).
 * Complex-number Procrustes form; no reflection, which is what face alignment
 * needs.
 */
export function estimateSimilarityTransform(
  source: Point[],
  target: Point[]
): Matrix2D {
  const n = Math.min(source.length, target.length);
  if (n < 2) return [1, 0, 0, 1, 0, 0];

  let sx = 0;
  let sy = 0;
  let tx = 0;
  let ty = 0;
  for (let i = 0; i < n; i++) {
    sx += source[i].x;
    sy += source[i].y;
    tx += target[i].x;
    ty += target[i].y;
  }
  sx /= n;
  sy /= n;
  tx /= n;
  ty /= n;

  let numRe = 0;
  let numIm = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = source[i].x - sx;
    const dy = source[i].y - sy;
    const ex = target[i].x - tx;
    const ey = target[i].y - ty;
    numRe += ex * dx + ey * dy;
    numIm += ey * dx - ex * dy;
    den += dx * dx + dy * dy;
  }

  if (den <= 1e-9) return [1, 0, 0, 1, 0, 0];

  const aRe = numRe / den;
  const aIm = numIm / den;
  const bRe = tx - (aRe * sx - aIm * sy);
  const bIm = ty - (aIm * sx + aRe * sy);

  return [aRe, aIm, -aIm, aRe, bRe, bIm];
}

export function invertAffine(matrix: Matrix2D): Matrix2D {
  const [a, b, c, d, e, f] = matrix;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-9) return [1, 0, 0, 1, 0, 0];
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * f - d * e) / det,
    (b * e - a * f) / det,
  ];
}

export interface AlignedFace {
  canvas: HTMLCanvasElement;
  matrix: Matrix2D;
}

/** Crop and align a detected face to the 512×512 FFHQ template. */
export function cropAlignedFace(
  source: HTMLCanvasElement,
  detection: FaceDetection
): AlignedFace {
  const matrix = estimateSimilarityTransform(
    detection.landmarks,
    FFHQ_TEMPLATE
  );
  const canvas = createCanvas(512, 512);
  const ctx = get2d(canvas);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);
  ctx.drawImage(source, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { canvas, matrix };
}

function featherMask(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  feather: number
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const ctx = get2d(canvas);
  ctx.save();
  try {
    ctx.filter = `blur(${feather}px)`;
  } catch {
    /* older Safari: hard-edged mask is still usable */
  }
  draw(ctx);
  ctx.restore();
  return canvas;
}

/** `roundRect` is still missing in some older Safari builds. */
function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function applyAlphaMask(
  patch: HTMLCanvasElement,
  mask: HTMLCanvasElement
): void {
  const ctx = get2d(patch);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0, patch.width, patch.height);
  ctx.restore();
}

let cachedAlignedFaceMask: HTMLCanvasElement | null = null;

function getAlignedFaceMask(width: number, height: number): HTMLCanvasElement {
  if (
    cachedAlignedFaceMask &&
    cachedAlignedFaceMask.width === width &&
    cachedAlignedFaceMask.height === height
  ) {
    return cachedAlignedFaceMask;
  }
  const mask = featherMask(
    width,
    height,
    (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(
        width * 0.5,
        height * 0.53,
        width * 0.385,
        height * 0.44,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    },
    18
  );
  cachedAlignedFaceMask = mask;
  return mask;
}

/** Composite an enhanced aligned face back into the full source image. */
export function compositeAlignedFace(
  target: HTMLCanvasElement,
  enhanced: HTMLCanvasElement,
  matrix: Matrix2D
): void {
  const mask = getAlignedFaceMask(enhanced.width, enhanced.height);
  applyAlphaMask(enhanced, mask);

  const inverse = invertAffine(matrix);
  const targetCtx = get2d(target);
  targetCtx.save();
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.setTransform(
    inverse[0],
    inverse[1],
    inverse[2],
    inverse[3],
    inverse[4],
    inverse[5]
  );
  targetCtx.drawImage(enhanced, 0, 0);
  targetCtx.restore();
}

export interface BoxCrop {
  canvas: HTMLCanvasElement;
  rect: Rect;
}

/** Square, padded crop for a manually drawn face box. */
export function cropFaceBox(
  source: HTMLCanvasElement,
  box: Rect,
  padding = 0.25
): BoxCrop {
  const side = Math.max(box.width, box.height) * (1 + padding * 2);
  const rect = squareCropRect(
    box.x + box.width / 2,
    box.y + box.height / 2,
    side,
    source.width,
    source.height
  );
  const canvas = createCanvas(512, 512);
  const ctx = get2d(canvas);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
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
  return { canvas, rect };
}

/** Composite a restored manual crop back into the image with a soft edge. */
export function compositeBoxFace(
  target: HTMLCanvasElement,
  enhanced: HTMLCanvasElement,
  rect: Rect
): void {
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  const patch = createCanvas(width, height);
  const patchCtx = get2d(patch);
  patchCtx.imageSmoothingEnabled = true;
  patchCtx.imageSmoothingQuality = 'high';
  patchCtx.drawImage(enhanced, 0, 0, width, height);

  const radius = Math.max(10, Math.round(Math.min(width, height) * 0.08));
  const mask = featherMask(
    width,
    height,
    (ctx) => {
      ctx.fillStyle = '#fff';
      const inset = Math.max(2, Math.round(Math.min(width, height) * 0.02));
      const w = width - inset * 2;
      const h = height - inset * 2;
      ctx.beginPath();
      roundedRectPath(ctx, inset, inset, w, h, radius);
      ctx.fill();
    },
    Math.max(6, Math.round(Math.min(width, height) * 0.025))
  );
  applyAlphaMask(patch, mask);
  get2d(target).drawImage(patch, Math.round(rect.x), Math.round(rect.y));
}
