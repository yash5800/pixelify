import type { StudioLayer } from './studioTypes';
import { getImageMaskPolygonPoints } from './studioMasks';

/**
 * Pure SVG-building helpers for `renderStudioPageToSvgBlob` (Task 12).
 * Extracted from `lib/studioRenderer.ts` so the gradient/clip logic can be
 * unit-tested under the node harness — the full SVG renderer needs DOM/canvas
 * APIs (fonts, text measurement, Image) that node tests do not have.
 */

export function escapeSvgXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface SvgLinearGradient {
  /** The `<linearGradient>` def markup (escaped id, user-space endpoints). */
  def: string;
  /** Fill reference for the def, e.g. `url(#gradient-abc)`. */
  href: string;
}

/** Target rectangle (user/page px) a gradient is painted over. */
export interface SvgGradientBBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Builds an SVG linear gradient from a CSS `linear-gradient(...)` value, or
 * null when the value is not a linear gradient.
 *
 * Endpoints are emitted with `gradientUnits="userSpaceOnUse"`, computed per
 * target bbox exactly as the canvas path does (`gradientForRect` /
 * `paintPageBackground` in lib/studioRenderer.ts): direction
 * (cos(deg−90°), sin(deg−90°)) = (sin deg, −cos deg) — CSS 0deg=up,
 * 90deg=right, 180deg=down — from bbox center ± dir·(hypot(w,h)/2).
 *
 * Why not a `gradientTransform="rotate(...)"` in the default
 * objectBoundingBox space (Task 12 round 1 + review): bbox scaling skews
 * the direction on non-square targets (135° on 800×600 rendered at
 * atan2(600,800)≈36.9°) and compresses stop spacing vs canvas. User-space
 * endpoints are screen-correct at any aspect; pinned by the screen-space
 * oracle in scripts/studio-svg-export.test.mjs. (The pre-Task-12 exporter
 * additionally used rotate(90−deg), mirroring every gradient vertically.)
 */
export function buildSvgLinearGradient(
  value: string,
  id: string,
  bbox: SvgGradientBBox
): SvgLinearGradient | null {
  const match = /^linear-gradient\(\s*([-\d.]+)deg\s*,\s*(.+)\)$/i.exec((value || '').trim());
  if (!match) return null;
  const stops = match[2]
    .split(/,(?![^()]*\))/i)
    .map((part, index, all) => {
      const bits = part.trim().match(/^(.*?)(?:\s+([\d.]+)%)?$/);
      if (!bits?.[1]) return '';
      // Keep the '%' on explicit offsets: SVG offset="30" is the number 30,
      // clamped to 100% — the pre-Task-12 exporter dropped it (explicit
      // mid-gradient stops rendered at the wrong position).
      const offset = bits[2] ? `${bits[2]}%` : `${Math.round((index * 100) / Math.max(1, all.length - 1))}%`;
      return `<stop offset="${offset}" stop-color="${escapeSvgXml(bits[1].trim())}"/>`;
    })
    .join('');
  const angle = ((Number(match[1]) - 90) * Math.PI) / 180;
  const cx = bbox.x + bbox.w / 2;
  const cy = bbox.y + bbox.h / 2;
  const reach = Math.hypot(bbox.w, bbox.h) / 2;
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach;
  const safeId = escapeSvgXml(id);
  return {
    def: `<linearGradient id="${safeId}" gradientUnits="userSpaceOnUse" x1="${cx - dx}" y1="${cy - dy}" x2="${cx + dx}" y2="${cy + dy}">${stops}</linearGradient>`,
    href: `url(#${safeId})`,
  };
}

/**
 * File extension for an encoded export blob, derived from the blob's actual
 * MIME type (Task 12 review round 1, Important 2). `canvas.toBlob` falls
 * back to PNG when the requested type (e.g. WebP) is unsupported, so the
 * requested format alone can mislabel the download. Rule: known raster
 * types map png/jpg/webp (case-insensitive, parameters ignored); an empty
 * type (some canvas implementations report '') or an unrecognized type
 * falls back to the requested extension.
 */
export function exportExtensionForBlobType(blobType: string, requestedExtension: string): string {
  const mime = (blobType || '').split(';')[0].trim().toLowerCase();
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return requestedExtension;
}

/**
 * Clip-shape markup for an occupied image layer in SVG export, mirroring the
 * canvas clip rules in `drawStudioLayer`: circle/hexagon masks clip to their
 * shape, the `rounded` mask clips at 0.12 * min side, and any positive
 * `borderRadius` clips to a rounded rect clamped at min(w,h)/2 (pill slots,
 * Task 11). Returns null when the image renders unclipped (square frames).
 */
export function getSvgImageClipShape(
  layer: Pick<StudioLayer, 'imageMask' | 'borderRadius'>,
  x: number,
  y: number,
  w: number,
  h: number
): string | null {
  if (layer.imageMask === 'circle') {
    return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"/>`;
  }
  if (layer.imageMask === 'hexagon') {
    return `<polygon points="${x + w * 0.25},${y} ${x + w * 0.75},${y} ${x + w},${y + h / 2} ${x + w * 0.75},${y + h} ${x + w * 0.25},${y + h} ${x},${y + h / 2}"/>`;
  }
  // Task 21a polygonal masks share the canvas normalized points.
  const maskPoints = getImageMaskPolygonPoints(layer.imageMask);
  if (maskPoints) {
    return `<polygon points="${maskPoints.map(([px, py]) => `${x + px * w},${y + py * h}`).join(' ')}"/>`;
  }
  if (layer.imageMask === 'rounded') {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.12}"/>`;
  }
  if (layer.borderRadius && layer.borderRadius > 0) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w / 2, h / 2, layer.borderRadius)}"/>`;
  }
  return null;
}
