import type { StudioLayer } from './studioTypes';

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
  /** The `<linearGradient>` def markup (escaped id, corrected direction). */
  def: string;
  /** Fill reference for the def, e.g. `url(#gradient-abc)`. */
  href: string;
}

/**
 * Builds an SVG linear gradient from a CSS `linear-gradient(...)` value, or
 * null when the value is not a linear gradient.
 *
 * Direction convention (shared with the canvas path in
 * `gradientForRect`/`paintPageBackground`, which use `deg - 90`): CSS
 * 0deg = up, 90deg = right, 180deg = down. The default SVG gradient vector
 * points east and SVG `rotate()` is clockwise in screen coordinates, so
 * rotating by `deg - 90` points the gradient along (sin deg, -cos deg) —
 * exactly the CSS direction. (The previous exporter used `90 - deg`, which
 * mirrors every gradient vertically vs the PNG/canvas render; fixed in
 * Task 12 and pinned by scripts/studio-svg-export.test.mjs.)
 */
export function buildSvgLinearGradient(value: string, id: string): SvgLinearGradient | null {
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
  const safeId = escapeSvgXml(id);
  return {
    def: `<linearGradient id="${safeId}" gradientTransform="rotate(${Number(match[1]) - 90} .5 .5)">${stops}</linearGradient>`,
    href: `url(#${safeId})`,
  };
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
  if (layer.imageMask === 'rounded') {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.12}"/>`;
  }
  if (layer.borderRadius && layer.borderRadius > 0) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w / 2, h / 2, layer.borderRadius)}"/>`;
  }
  return null;
}
