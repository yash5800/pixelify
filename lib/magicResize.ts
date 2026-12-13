import type { StudioLayer, StudioPage, StudioTableData } from './studioTypes';
import {
  resolvePageSize,
  validatePageSize,
  type StudioSize,
} from './studioPageSize';

/**
 * Magic Resize (Task 19, Wave 5) — pure geometry port of the upstream
 * Canvix `magic.ts` relayout, translated to Pixelify's normalized model.
 *
 * Studio layers carry normalized 0..1 geometry (`x/y/w/h`), so positions
 * are scale-free; only absolute px fields (in page space at 1×) need
 * scaling. The uniform scale is `s = min(toW/fromW, toH/fromH)` — the
 * conservative axis, exactly as upstream — applied per page against the
 * page's own Task-10 resolved size (`resolvePageSize`), so mixed-size
 * decks relayout each page from its real size.
 *
 * Normalized translation of upstream's pixel-space rule: a fixed-size
 * layer's pixel box scales by `s` and its relative centre is preserved,
 * which in normalized terms is `w' = w·s/sx`, `h' = h·s/sy` around the
 * same centre (`sx = toW/fromW`, `sy = toH/fromH`). Same-aspect resizes
 * are therefore plain normalized no-ops, and aspect-changing resizes
 * never stretch or push an in-bounds layer out of bounds. Full-bleed
 * layers (covering every edge) keep `x/y/w/h` untouched so backgrounds
 * still cover; layers that intentionally bleed off-page keep their
 * bleed and centre (no forced clamp).
 *
 * Scaled absolute fields: `fontSize`, `letterSpacing`, `strokeWidth`,
 * `borderRadius`, `depth`, and table metrics (`borderWidth`,
 * `tableSpacing`, `cellSpacing`, per-cell `fontSize`). Unset fields stay
 * unset. Everything else is scale-free and passes through: normalized
 * geometry (except the fixed-size rule above), rotation, opacity,
 * `lineHeight` (a multiplier), `textCurve` (degrees), image masks
 * (enum; the rounded-mask radius derives from the rendered box),
 * image natural size, filters, slot fit, and the 100-unit artwork specs
 * (charts/grids/strokes/icon strokes live in their own viewBox space and
 * scale with the layer box when rendered).
 *
 * Targets validate against the studio caps (64–8192 px/side, ≤24 MP,
 * integers — `validatePageSize`). Every output page carries the target
 * as its Task-10 per-page override (`width`/`height`/`unit: 'px'`), so
 * `resolvePageSize` returns the target regardless of project size.
 */

export type MagicResizePresetGroup = 'story' | 'post' | 'doc' | 'print';

export interface MagicResizePreset {
  name: string;
  short: string;
  width: number;
  height: number;
  group: MagicResizePresetGroup;
}

/** The 12 upstream channel presets (Canvix `RESIZE_PRESETS`, verbatim sizes). */
export const MAGIC_RESIZE_PRESETS: MagicResizePreset[] = [
  { name: 'Instagram Story', short: 'Story', width: 1080, height: 1920, group: 'story' },
  { name: 'YouTube Short', short: 'Short', width: 1080, height: 1920, group: 'story' },
  { name: 'TikTok', short: 'TikTok', width: 1080, height: 1920, group: 'story' },
  { name: 'Instagram Post', short: 'Post', width: 1080, height: 1080, group: 'post' },
  { name: 'Instagram Portrait', short: 'Portrait', width: 1080, height: 1350, group: 'post' },
  { name: 'Facebook Post', short: 'Facebook', width: 1200, height: 630, group: 'post' },
  { name: 'X / Twitter Post', short: 'X post', width: 1600, height: 900, group: 'post' },
  { name: 'Presentation 16:9', short: 'Deck', width: 1920, height: 1080, group: 'doc' },
  { name: 'A4 Document', short: 'A4', width: 1240, height: 1754, group: 'doc' },
  { name: 'Poster A3', short: 'Poster', width: 1587, height: 2245, group: 'print' },
  { name: 'Business Card', short: 'Card', width: 1050, height: 600, group: 'print' },
  { name: 'YouTube Thumbnail', short: 'Thumb', width: 1280, height: 720, group: 'post' },
];

/** Uniform typography/metric scale for a resize: the conservative axis. */
export function magicResizeScale(from: StudioSize, to: StudioSize): number {
  const sx = to.width / Math.max(1, from.width);
  const sy = to.height / Math.max(1, from.height);
  return Math.min(sx, sy);
}

/** True when `size` is a legal Magic Resize target under the studio caps. */
export function isValidMagicResizeTarget(size: Partial<StudioSize> | null | undefined): boolean {
  return validatePageSize(size);
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

function scaleFontSize(value: number | undefined, s: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value;
  return Math.max(6, Math.round(value * s));
}

function scaleMetric(value: number | undefined, s: number, floor = 0): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value;
  return Math.max(floor, round2(value * s));
}

function relayoutTable(table: StudioTableData, s: number): StudioTableData {
  const cells: StudioTableData['cells'] = {};
  for (const [key, cell] of Object.entries(table.cells)) {
    cells[key] = { ...cell, fontSize: scaleFontSize(cell.fontSize, s) };
  }
  return {
    ...table,
    colWidths: [...table.colWidths],
    rowHeights: [...table.rowHeights],
    cells,
    borderWidth: scaleMetric(table.borderWidth, s) ?? table.borderWidth,
    tableSpacing: scaleMetric(table.tableSpacing, s) ?? table.tableSpacing,
    cellSpacing: scaleMetric(table.cellSpacing, s) ?? table.cellSpacing,
  };
}

function isFullBleed(layer: Pick<StudioLayer, 'x' | 'y' | 'w' | 'h'>): boolean {
  return layer.x <= 0 && layer.y <= 0 && layer.x + layer.w >= 1 && layer.y + layer.h >= 1;
}

function isInBounds(layer: Pick<StudioLayer, 'x' | 'y' | 'w' | 'h'>): boolean {
  return layer.x >= 0 && layer.y >= 0 && layer.x + layer.w <= 1 && layer.y + layer.h <= 1;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function relayoutLayer(layer: StudioLayer, from: StudioSize, to: StudioSize): StudioLayer {
  const s = magicResizeScale(from, to);
  const sx = to.width / Math.max(1, from.width);
  const sy = to.height / Math.max(1, from.height);

  const next: StudioLayer = {
    ...layer,
    fontSize: scaleFontSize(layer.fontSize, s),
    letterSpacing: scaleMetric(layer.letterSpacing, s),
    // Lines keep a visible floor (upstream rule); shape/text strokes may
    // legitimately sit at 0 (no stroke), which round-trips as 0.
    strokeWidth:
      layer.kind === 'line' && (layer.strokeWidth ?? 0) > 0
        ? scaleMetric(layer.strokeWidth, s, 0.5)
        : scaleMetric(layer.strokeWidth, s),
    borderRadius: scaleMetric(layer.borderRadius, s),
    depth: scaleMetric(layer.depth, s),
    table: layer.table ? relayoutTable(layer.table, s) : layer.table,
    filters: layer.filters ? { ...layer.filters } : layer.filters,
    slot: layer.slot ? { ...layer.slot } : layer.slot,
  };

  if (isFullBleed(layer)) return next;

  const newW = layer.w * (s / sx);
  const newH = layer.h * (s / sy);
  const centerX = layer.x + layer.w / 2;
  const centerY = layer.y + layer.h / 2;
  let nextX = centerX - newW / 2;
  let nextY = centerY - newH / 2;
  if (isInBounds(layer) && newW <= 1 && newH <= 1) {
    // Guard against float dust only; centre-preserving scaling of an
    // in-bounds layer is in-bounds by construction.
    nextX = clamp(nextX, 0, 1 - newW);
    nextY = clamp(nextY, 0, 1 - newH);
  }
  next.x = nextX;
  next.y = nextY;
  next.w = newW;
  next.h = newH;
  return next;
}

/**
 * Re-layout every page for a new canvas size. `from` is the project size;
 * each page's effective source size is its Task-10 resolved size, and
 * every output page carries `to` as its per-page override. Pure: inputs
 * are never mutated. Throws when `to` (or the project `from`) violates
 * the studio caps.
 */
export function relayoutPages(
  pages: StudioPage[],
  from: StudioSize,
  to: StudioSize
): StudioPage[] {
  if (!validatePageSize(to)) {
    throw new Error(
      `Invalid Magic Resize target ${to?.width}×${to?.height}: sides must be integers 64–8192 px and at most 24 MP.`
    );
  }
  if (!validatePageSize(from)) {
    throw new Error(
      `Invalid Magic Resize source ${from?.width}×${from?.height}: sides must be integers 64–8192 px and at most 24 MP.`
    );
  }
  return pages.map((page) => {
    const pageFrom = resolvePageSize(page, from);
    return {
      ...page,
      width: to.width,
      height: to.height,
      unit: 'px' as const,
      layers: page.layers.map((layer) => relayoutLayer(layer, pageFrom, to)),
    };
  });
}
