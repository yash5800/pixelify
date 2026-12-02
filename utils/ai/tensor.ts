/**
 * ImageData ↔ float32 tensor helpers.
 *
 * The ONNX worker is model-agnostic, so every layout (RGB [0,1], BGR [0,255],
 * RGB [-1,1]) is expressed explicitly at the call site instead of hiding
 * normalization inside the worker.
 */

export interface MaskData {
  data: Uint8Array;
  width: number;
  height: number;
  count: number;
  bbox: { x: number; y: number; width: number; height: number } | null;
}

export function imageDataToRgbChw(
  image: ImageData,
  scale = 1 / 255,
  offset = 0
): Float32Array {
  const { width, height, data } = image;
  const plane = width * height;
  const out = new Float32Array(plane * 3);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    out[p] = data[i] * scale + offset;
    out[p + plane] = data[i + 1] * scale + offset;
    out[p + plane * 2] = data[i + 2] * scale + offset;
  }
  return out;
}

export function imageDataToBgrChw(
  image: ImageData,
  scale = 1,
  offset = 0
): Float32Array {
  const { width, height, data } = image;
  const plane = width * height;
  const out = new Float32Array(plane * 3);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    out[p] = data[i + 2] * scale + offset;
    out[p + plane] = data[i + 1] * scale + offset;
    out[p + plane * 2] = data[i] * scale + offset;
  }
  return out;
}

export function chwToImageData(
  data: Float32Array,
  width: number,
  height: number,
  scale: number,
  offset: number
): ImageData {
  const plane = width * height;
  const out = new ImageData(width, height);
  const target = out.data;
  for (let p = 0, i = 0; p < plane; p++, i += 4) {
    target[i] = data[p] * scale + offset;
    target[i + 1] = data[p + plane] * scale + offset;
    target[i + 2] = data[p + plane * 2] * scale + offset;
    target[i + 3] = 255;
  }
  return out;
}

/** Read a painted mask canvas and produce a 1-byte-per-pixel binary mask. */
export function maskFromCanvas(canvas: HTMLCanvasElement): MaskData {
  const width = canvas.width;
  const height = canvas.height;
  const image = canvas
    .getContext('2d', { willReadFrequently: true })
    ?.getImageData(0, 0, width, height);
  if (!image) {
    return {
      data: new Uint8Array(width * height),
      width,
      height,
      count: 0,
      bbox: null,
    };
  }

  const data = new Uint8Array(width * height);
  let count = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0, p = 0; y < height; y++) {
    for (let x = 0; x < width; x++, p++) {
      const i = p * 4;
      // The mask canvas is painted opaque white; alpha is the reliable channel.
      if (image.data[i + 3] > 32) {
        data[p] = 1;
        count++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    data,
    width,
    height,
    count,
    bbox:
      count > 0
        ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
        : null,
  };
}

/** Bilinear resize of a single float channel with precomputed X lookups. */
export function resizeFloatChannel(
  source: Float32Array,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number
): Float32Array {
  if (sourceWidth === targetWidth && sourceHeight === targetHeight) {
    return source.slice();
  }

  const out = new Float32Array(targetWidth * targetHeight);
  const scaleX = sourceWidth / targetWidth;
  const scaleY = sourceHeight / targetHeight;
  const maxX = sourceWidth - 1;
  const maxY = sourceHeight - 1;

  const x0Table = new Int32Array(targetWidth);
  const x1Table = new Int32Array(targetWidth);
  const fxTable = new Float32Array(targetWidth);

  for (let x = 0; x < targetWidth; x++) {
    const sx = Math.min(maxX, Math.max(0, (x + 0.5) * scaleX - 0.5));
    const x0 = Math.floor(sx);
    x0Table[x] = x0;
    x1Table[x] = Math.min(maxX, x0 + 1);
    fxTable[x] = sx - x0;
  }

  for (let y = 0; y < targetHeight; y++) {
    const sy = Math.min(maxY, Math.max(0, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(maxY, y0 + 1);
    const fy = sy - y0;
    const oneMinusFy = 1 - fy;

    const row0 = y0 * sourceWidth;
    const row1 = y1 * sourceWidth;
    const outRow = y * targetWidth;

    for (let x = 0; x < targetWidth; x++) {
      const x0 = x0Table[x];
      const x1 = x1Table[x];
      const fx = fxTable[x];
      const oneMinusFx = 1 - fx;

      const top = source[row0 + x0] * oneMinusFx + source[row0 + x1] * fx;
      const bottom = source[row1 + x0] * oneMinusFx + source[row1 + x1] * fx;
      out[outRow + x] = top * oneMinusFy + bottom * fy;
    }
  }

  return out;
}
