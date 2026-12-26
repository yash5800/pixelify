/**
 * Exact encoded-size measurement for download-format menus.
 *
 * Each size is produced by actually encoding the download source with the
 * same MIME type + quality the download path uses, so the figure shown in
 * the menu matches the file the user gets. Measuring is async and only
 * runs while a menu is open (see hooks/useFormatSizes).
 */

export type DownloadFormat = 'png' | 'webp' | 'jpeg';

export type FormatSizes = Partial<Record<DownloadFormat, number>>;

const MIME: Record<DownloadFormat, string> = {
  png: 'image/png',
  webp: 'image/webp',
  jpeg: 'image/jpeg',
};

/** Encode one canvas to `format` and resolve with the blob size in bytes. */
export function canvasFormatSize(
  canvas: HTMLCanvasElement,
  format: DownloadFormat,
  quality?: number
): Promise<number | null> {
  const mime = MIME[format];
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          // Browsers without a WebP encoder silently hand back a PNG blob;
          // its size would lie about the WebP row, so report "unknown".
          if (!blob || (format !== 'png' && blob.type !== mime)) {
            resolve(null);
            return;
          }
          resolve(blob.size);
        },
        mime,
        quality
      );
    } catch {
      resolve(null);
    }
  });
}

/**
 * Measure every format for a canvas. Encodes run sequentially: toBlob on
 * the same canvas in parallel is allowed but serial keeps peak memory low
 * for very large (e.g. 48 MP upscale) canvases.
 */
export async function measureCanvasSizes(
  canvas: HTMLCanvasElement,
  qualities: Partial<Record<DownloadFormat, number>> = {}
): Promise<FormatSizes> {
  const sizes: FormatSizes = {};
  for (const format of ['png', 'webp', 'jpeg'] as DownloadFormat[]) {
    const size = await canvasFormatSize(canvas, format, qualities[format]);
    if (size != null) sizes[format] = size;
  }
  return sizes;
}

export interface ImageUrlSizeOptions {
  /** Draw width/height; defaults to the decoded bitmap's own dimensions. */
  width?: number;
  height?: number;
  /** Exact PNG size when already known (avoids trusting the fetch). */
  knownPngBytes?: number;
  /** Flatten onto white before JPEG encoding (JPEG has no alpha). */
  flattenForJpeg?: boolean;
  qualities?: Partial<Record<DownloadFormat, number>>;
}

/**
 * Measure format sizes for an image URL (the Upscaler master PNG).
 * PNG size is the source blob itself — the exact file a PNG download
 * saves. WebP/JPEG are re-encoded from a decoded copy, mirroring the
 * AppProvider download path (white-flattened JPEG, q95-ish qualities
 * supplied by the caller).
 */
export async function measureImageUrlSizes(
  url: string,
  options: ImageUrlSizeOptions = {}
): Promise<FormatSizes> {
  const sizes: FormatSizes = {};
  const sourceBlob = await (await fetch(url)).blob();
  sizes.png = options.knownPngBytes ?? sourceBlob.size;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(sourceBlob);
  } catch {
    return sizes;
  }
  try {
    const width = Math.max(1, Math.round(options.width ?? bitmap.width));
    const height = Math.max(1, Math.round(options.height ?? bitmap.height));

    const draw = (flatten: boolean) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      if (flatten) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(bitmap, 0, 0, width, height);
      return canvas;
    };

    const plain = draw(false);
    if (plain) {
      const webp = await canvasFormatSize(plain, 'webp', options.qualities?.webp);
      if (webp != null) sizes.webp = webp;
    }

    const flat = draw(options.flattenForJpeg ?? true);
    if (flat) {
      const jpeg = await canvasFormatSize(flat, 'jpeg', options.qualities?.jpeg);
      if (jpeg != null) sizes.jpeg = jpeg;
      flat.width = 0;
      flat.height = 0;
    }
    if (plain) {
      plain.width = 0;
      plain.height = 0;
    }
  } finally {
    bitmap.close?.();
  }
  return sizes;
}
