/**
 * Canvas / bitmap helpers shared by the browser-only AI image tools.
 * Everything here stays on the main thread; the worker only sees tensors.
 */

export interface SourceImage {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** Object URL of the original file, used for the "before" side of compare. */
  url: string;
  name: string;
  type: string;
  size: number;
  originalWidth: number;
  originalHeight: number;
  downscaled: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function get2d(
  canvas: HTMLCanvasElement,
  readFrequently = false
): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', {
    willReadFrequently: readFrequently,
  });
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.');
  return ctx;
}

export function copyCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = createCanvas(source.width, source.height);
  get2d(canvas).drawImage(source, 0, 0);
  return canvas;
}

export function resizeCanvas(
  source: HTMLCanvasElement,
  width: number,
  height: number,
  smoothing = true
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const ctx = get2d(canvas);
  ctx.imageSmoothingEnabled = smoothing;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function imageDataFromCanvas(canvas: HTMLCanvasElement): ImageData {
  return get2d(canvas, true).getImageData(0, 0, canvas.width, canvas.height);
}

export function canvasFromImageData(image: ImageData): HTMLCanvasElement {
  const canvas = createCanvas(image.width, image.height);
  get2d(canvas).putImageData(image, 0, 0);
  return canvas;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality = 0.95
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode the result image.'));
      },
      type,
      quality
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export type ImageDownloadFormat = 'png' | 'webp' | 'jpeg';

/** File extension for a download format (`jpeg` is saved as `.jpg`). */
export function downloadFileExtension(format: ImageDownloadFormat): string {
  return format === 'jpeg' ? 'jpg' : format;
}

export function downloadCanvas(
  canvas: HTMLCanvasElement,
  filename: string,
  format: ImageDownloadFormat = 'png'
): void {
  const mimeType =
    format === 'webp'
      ? 'image/webp'
      : format === 'jpeg'
        ? 'image/jpeg'
        : 'image/png';
  void canvasToBlob(canvas, mimeType).then((blob) =>
    downloadBlob(blob, filename)
  );
}

export function fileBaseName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 60);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes > 100 * 1024 * 1024 ? 0 : 1)} MB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

export function validateImageFile(file: File, maxFileMB: number): string | null {
  const accepted = ['image/png', 'image/jpeg', 'image/webp', 'image/avif'];
  if (!accepted.includes(file.type)) {
    return 'Use a PNG, JPG, WebP or AVIF image.';
  }
  if (file.size > maxFileMB * 1024 * 1024) {
    return `That file is larger than ${maxFileMB} MB. Try a smaller image.`;
  }
  return null;
}

async function decodeBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return createImageBitmap(file);
  }
}

/**
 * Decode a file, apply EXIF orientation and optionally downscale so the
 * longest side never exceeds `maxSide`. The source canvas keeps the native
 * aspect ratio and is never upscaled here.
 */
export async function loadSourceImage(
  file: File,
  maxSide: number
): Promise<SourceImage> {
  const bitmap = await decodeBitmap(file);
  const originalWidth = bitmap.width;
  const originalHeight = bitmap.height;
  const longest = Math.max(originalWidth, originalHeight);
  const scale = longest > maxSide ? maxSide / longest : 1;
  const width = Math.max(1, Math.round(originalWidth * scale));
  const height = Math.max(1, Math.round(originalHeight * scale));

  const canvas = createCanvas(width, height);
  const ctx = get2d(canvas);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return {
    canvas,
    width,
    height,
    url: URL.createObjectURL(file),
    name: file.name || 'image',
    type: file.type || 'image/png',
    size: file.size,
    originalWidth,
    originalHeight,
    downscaled: width !== originalWidth || height !== originalHeight,
  };
}

export function releaseSource(source: SourceImage | null): void {
  if (source?.url) URL.revokeObjectURL(source.url);
}

/** Restrict a square crop to the image bounds while keeping it centered. */
export function squareCropRect(
  centerX: number,
  centerY: number,
  side: number,
  width: number,
  height: number
): Rect {
  const bounded = Math.max(
    16,
    Math.min(Math.round(side), Math.min(width, height))
  );
  const x = Math.min(
    Math.max(0, Math.round(centerX - bounded / 2)),
    Math.max(0, width - bounded)
  );
  const y = Math.min(
    Math.max(0, Math.round(centerY - bounded / 2)),
    Math.max(0, height - bounded)
  );
  return { x, y, width: bounded, height: bounded };
}

export function rectContains(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
