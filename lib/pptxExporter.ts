import { computeCollageCellPxRects } from './studioCollageGrids';
import { getImageMaskPolygonPoints, type ImageMask } from './studioMasks';
import {
  getSlotImageSrc,
  hasNonNeutralImageFilters,
  resolveDynamicText,
  cellKey,
  type StudioCollageCell,
  type StudioLayer,
  type StudioPage,
  type StudioTableData,
} from './studioTypes';

const EMU_PER_PX = 9525; // 96 dpi
const MIN_SLIDE_EMU = 914400; // 1 in (PowerPoint minimum)
const MAX_SLIDE_EMU = 51206400; // 56 in (PowerPoint maximum)
const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const NS_DECL = `xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"`;
const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const NAMED_COLORS: Record<string, string> = {
  black: '000000',
  white: 'FFFFFF',
  red: 'FF0000',
  green: '008000',
  lime: '00FF00',
  blue: '0000FF',
  yellow: 'FFFF00',
  cyan: '00FFFF',
  aqua: '00FFFF',
  magenta: 'FF00FF',
  fuchsia: 'FF00FF',
  gray: '808080',
  grey: '808080',
  silver: 'C0C0C0',
  maroon: '800000',
  olive: '808000',
  purple: '800080',
  teal: '008080',
  navy: '000080',
  orange: 'FFA500',
  pink: 'FFC0CB',
  gold: 'FFD700',
  indigo: '4B0082',
  violet: 'EE82EE',
  brown: 'A52A2A',
  coral: 'FF7F50',
  crimson: 'DC143C',
  amber: 'F59E0B',
  skyblue: '87CEEB',
  slategray: '708090',
  slategrey: '708090',
  darkgray: 'A9A9A9',
  darkgrey: 'A9A9A9',
  lightgray: 'D3D3D3',
  lightgrey: 'D3D3D3',
  whitesmoke: 'F5F5F5',
  ivory: 'FFFFF0',
  beige: 'F5F5DC',
  khaki: 'F0E68C',
  salmon: 'FA8072',
  tomato: 'FF6347',
  turquoise: '40E0D0',
  navyblue: '000080',
};

export interface ParsedCssColor {
  hex: string | null;
  alpha: number;
}

export interface ParsedGradientStop {
  hex: string;
  alpha: number;
  posPct: number;
}

export interface ParsedLinearGradient {
  angleCssDeg: number;
  stops: ParsedGradientStop[];
}

export interface PptxMediaAsset {
  bytes: Uint8Array;
  ext: 'png' | 'jpg' | 'gif';
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface PptxRasterFallback {
  bytes: Uint8Array;
  ext: 'png' | 'jpg' | 'gif';
  /** Box in normalized 0..1 page coordinates (before deck letterboxing). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Optional native rotation in degrees (only when raster was captured unrotated). */
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
}

export interface PptxLayerClassification {
  status: 'native' | 'raster' | 'hidden';
  reason: string;
}

export interface PptxBuildStats {
  native: number;
  raster: number;
  hidden: number;
  tables: number;
  images: number;
  collages: number;
  notes: number;
  byReason: Record<string, number>;
}

export interface PptxDeckInput {
  pages: readonly StudioPage[];
  width: number;
  height: number;
  title?: string;
  author?: string;
  /** Preloaded native image bytes keyed by source URL (or `layer:<id>` / `cell:<layerId>:<cellId>`). */
  mediaByKey?: ReadonlyMap<string, PptxMediaAsset>;
  /** Per-layer raster PNG fallbacks keyed by `layer.id`. */
  rasterByLayerId?: ReadonlyMap<string, PptxRasterFallback>;
  /** Optional synchronous or async raw-deflate hook (Node tests can supply zlib.deflateRawSync). */
  deflate?: (data: Uint8Array) => Uint8Array | Promise<Uint8Array>;
}

export interface PptxBuildResult {
  bytes: Uint8Array;
  slideCount: number;
  stats: PptxBuildStats;
  parts: string[];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const xmlEsc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export function parseCssColor(raw: unknown): ParsedCssColor | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s === 'transparent' || s === 'none') return { hex: null, alpha: 0 };
  if (NAMED_COLORS[s]) return { hex: NAMED_COLORS[s], alpha: 1 };

  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) {
    const hex = m[1]
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
    return { hex, alpha: 1 };
  }
  m = /^#([0-9a-f]{4})$/.exec(s);
  if (m) {
    const hex = m[1]
      .slice(0, 3)
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
    const alpha = parseInt(m[1][3] + m[1][3], 16) / 255;
    return { hex, alpha };
  }
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) {
    return {
      hex: m[1].toUpperCase(),
      alpha: m[2] ? parseInt(m[2], 16) / 255 : 1,
    };
  }
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const inner = m[1].trim();
    const parts = inner.includes(',')
      ? inner.split(',').map((p) => p.trim())
      : inner.split(/[\s/]+/).filter(Boolean);
    if (parts.length >= 3) {
      const rgb = parts.slice(0, 3).map((p) => {
        if (p.endsWith('%')) return clamp(Math.round((parseFloat(p) / 100) * 255), 0, 255);
        return clamp(Math.round(parseFloat(p)), 0, 255);
      });
      if (rgb.every((n) => Number.isFinite(n))) {
        const hex = rgb.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();
        let alpha = 1;
        if (parts.length > 3) {
          const ap = parts[3];
          alpha = ap.endsWith('%') ? parseFloat(ap) / 100 : parseFloat(ap);
          if (!Number.isFinite(alpha)) alpha = 1;
        }
        return { hex, alpha: clamp(alpha, 0, 1) };
      }
    }
  }
  return null;
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of input) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

const DIRECTION_ANGLES: Record<string, number> = {
  'to top': 0,
  'to top right': 45,
  'to right top': 45,
  'to right': 90,
  'to bottom right': 135,
  'to right bottom': 135,
  'to bottom': 180,
  'to bottom left': 225,
  'to left bottom': 225,
  'to left': 270,
  'to top left': 315,
  'to left top': 315,
};

export function parseLinearGradient(css: unknown): ParsedLinearGradient | null {
  if (typeof css !== 'string') return null;
  const m = /^linear-gradient\((.*)\)$/is.exec(css.trim());
  if (!m) return null;
  const parts = splitTopLevelCommas(m[1]);
  if (parts.length < 2) return null;

  let angle = 180;
  let startIdx = 0;
  const first = parts[0].toLowerCase();
  const angleMatch = /^([-\d.]+)deg$/.exec(first);
  if (angleMatch) {
    angle = parseFloat(angleMatch[1]);
    startIdx = 1;
  } else if (first in DIRECTION_ANGLES) {
    angle = DIRECTION_ANGLES[first];
    startIdx = 1;
  } else if (first.startsWith('to ')) {
    startIdx = 1;
  }

  const rawStops = parts.slice(startIdx);
  const stops: ParsedGradientStop[] = [];
  for (const sp of rawStops) {
    const cm = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|[a-zA-Z]+)(?:\s+([-\d.]+)%)?\s*$/.exec(sp.trim());
    if (!cm) continue;
    const c = parseCssColor(cm[1]);
    if (!c || !c.hex) continue;
    stops.push({
      hex: c.hex,
      alpha: c.alpha,
      posPct: cm[2] !== undefined ? clamp(parseFloat(cm[2]), 0, 100) : Number.NaN,
    });
  }
  if (stops.length < 2) return null;
  stops.forEach((s, i) => {
    if (!Number.isFinite(s.posPct)) {
      s.posPct = (i / (stops.length - 1)) * 100;
    }
  });
  return { angleCssDeg: angle, stops };
}

function parseRadialGradientStops(css: unknown): ParsedGradientStop[] | null {
  if (typeof css !== 'string') return null;
  const m = /^radial-gradient\((.*)\)$/is.exec(css.trim());
  if (!m) return null;
  const parts = splitTopLevelCommas(m[1]);
  const stops: ParsedGradientStop[] = [];
  for (const sp of parts) {
    const cm = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|[a-zA-Z]+)(?:\s+([-\d.]+)%)?\s*$/.exec(sp.trim());
    if (!cm) continue;
    const c = parseCssColor(cm[1]);
    if (!c || !c.hex) continue;
    stops.push({
      hex: c.hex,
      alpha: c.alpha,
      posPct: cm[2] !== undefined ? clamp(parseFloat(cm[2]), 0, 100) : Number.NaN,
    });
  }
  if (stops.length < 2) return null;
  stops.forEach((s, i) => {
    if (!Number.isFinite(s.posPct)) {
      s.posPct = (i / (stops.length - 1)) * 100;
    }
  });
  return stops;
}

function srgbStopsXml(stops: readonly ParsedGradientStop[], alphaMul = 1): string {
  return stops
    .map((s) => {
      const a = clamp(s.alpha * alphaMul, 0, 1);
      const alphaXml = a < 0.9999 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : '';
      return `<a:gs pos="${Math.round(clamp(s.posPct, 0, 100) * 1000)}"><a:srgbClr val="${s.hex}">${alphaXml}</a:srgbClr></a:gs>`;
    })
    .join('');
}

function gradFillXml(grad: ParsedLinearGradient, alphaMul = 1): string {
  // CSS angle: 0deg = to top, clockwise. OOXML lin ang: 0 = to right, clockwise.
  const ang = Math.round(((((grad.angleCssDeg - 90) % 360) + 360) % 360) * 60000);
  return `<a:gradFill rotWithShape="1"><a:gsLst>${srgbStopsXml(grad.stops, alphaMul)}</a:gsLst><a:lin ang="${ang}" scaled="1"/></a:gradFill>`;
}

function radialGradFillXml(stops: readonly ParsedGradientStop[], alphaMul = 1): string {
  return `<a:gradFill rotWithShape="1"><a:gsLst>${srgbStopsXml(stops, alphaMul)}</a:gsLst><a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path></a:gradFill>`;
}

function solidFillXml(color: unknown, alphaMul = 1): string {
  const c = parseCssColor(color);
  if (!c || !c.hex) return '<a:noFill/>';
  const a = clamp(c.alpha * alphaMul, 0, 1);
  if (a <= 0.0001) return '<a:noFill/>';
  const alphaXml = a < 0.9999 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : '';
  return `<a:solidFill><a:srgbClr val="${c.hex}">${alphaXml}</a:srgbClr></a:solidFill>`;
}

function fillXmlForCss(value: unknown, alphaMul = 1): string {
  const lg = parseLinearGradient(value);
  if (lg) return gradFillXml(lg, alphaMul);
  const rg = parseRadialGradientStops(value);
  if (rg) return radialGradFillXml(rg, alphaMul);
  return solidFillXml(value, alphaMul);
}

function fillXmlForLayer(layer: StudioLayer, alphaMul = 1): string {
  if (layer.gradientFill) {
    const lg = parseLinearGradient(layer.gradientFill);
    if (lg) return gradFillXml(lg, alphaMul);
    const rg = parseRadialGradientStops(layer.gradientFill);
    if (rg) return radialGradFillXml(rg, alphaMul);
  }
  return fillXmlForCss(layer.color, alphaMul);
}

function cleanFontFamily(raw?: string): string {
  if (!raw) return 'Calibri';
  const first = raw.split(',')[0]?.trim() || 'Calibri';
  return first.replace(/^['"]+|['"]+$/g, '').trim() || 'Calibri';
}

function parseSimpleTextShadow(
  raw: string | undefined,
  emuScale: number
): { blurRad: number; dist: number; dir: number; color: ParsedCssColor } | null {
  if (!raw || raw.trim() === 'none') return null;
  // Bail out on multi-shadow stacks (complex neon/glow) — those use raster fallback.
  if (splitTopLevelCommas(raw).length > 1) return null;
  const s = raw.trim();
  const colorMatch = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|[a-zA-Z]+)\s*$/.exec(s);
  const color = colorMatch ? parseCssColor(colorMatch[1]) : parseCssColor('rgba(0,0,0,0.45)');
  if (!color || !color.hex) return null;
  const numPart = colorMatch ? s.slice(0, colorMatch.index).trim() : s;
  const nums = (numPart.match(/-?[\d.]+/g) || []).map(Number);
  if (nums.length < 2) return null;
  const dx = nums[0] || 0;
  const dy = nums[1] || 0;
  const blur = Math.max(0, nums[2] || 0);
  const distPx = Math.hypot(dx, dy);
  // OOXML dir: 0 = right, 90deg = down, clockwise in 60000ths of a degree.
  const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  return {
    blurRad: Math.round(blur * EMU_PER_PX * emuScale),
    dist: Math.round(distPx * EMU_PER_PX * emuScale),
    dir: Math.round(angleDeg * 60000),
    color,
  };
}

function outerShadowXml(
  blurRad: number,
  dist: number,
  dir: number,
  hex: string,
  alpha: number
): string {
  const a = clamp(alpha, 0, 1);
  const alphaXml = a < 0.9999 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : '';
  return `<a:effectLst><a:outerShdw blurRad="${blurRad}" dist="${dist}" dir="${dir}" algn="ctr" rotWithShape="0"><a:srgbClr val="${hex}">${alphaXml}</a:srgbClr></a:outerShdw></a:effectLst>`;
}

function defaultShapeShadowXml(emuScale: number): string {
  return outerShadowXml(
    Math.round(8 * EMU_PER_PX * emuScale),
    Math.round(3 * EMU_PER_PX * emuScale),
    2700000,
    '000000',
    0.32
  );
}

function strokeXml(
  strokeColor: string | undefined,
  strokeWidthPx: number | undefined,
  emuScale: number,
  alphaMul = 1,
  opts?: {
    dash?: 'solid' | 'dashed' | 'dotted';
    startCap?: 'none' | 'dot' | 'arrow';
    endCap?: 'none' | 'dot' | 'arrow';
    roundCap?: boolean;
  }
): string {
  const wPx = Number(strokeWidthPx) || 0;
  if (wPx <= 0 || !strokeColor) return '';
  const fill = solidFillXml(strokeColor, alphaMul);
  if (fill === '<a:noFill/>') return '';
  const dash =
    opts?.dash === 'dotted'
      ? '<a:prstDash val="sysDot"/>'
      : opts?.dash === 'dashed'
        ? '<a:prstDash val="dash"/>'
        : '';
  const capAttr = opts?.roundCap ? ' cap="rnd"' : '';
  const join = opts?.roundCap ? '<a:round/>' : '';
  const head =
    opts?.startCap === 'arrow'
      ? '<a:headEnd type="triangle" w="med" len="med"/>'
      : opts?.startCap === 'dot'
        ? '<a:headEnd type="oval" w="med" len="med"/>'
        : '';
  const tail =
    opts?.endCap === 'arrow'
      ? '<a:tailEnd type="triangle" w="med" len="med"/>'
      : opts?.endCap === 'dot'
        ? '<a:tailEnd type="oval" w="med" len="med"/>'
        : '';
  return `<a:ln w="${Math.max(635, Math.round(wPx * EMU_PER_PX * emuScale))}"${capAttr}>${fill}${dash}${join}${head}${tail}</a:ln>`;
}

// ---------------------------------------------------------------------------
// SVG path -> OOXML custGeom
// ---------------------------------------------------------------------------
export type SvgPathSegment =
  | { t: 'M'; p: [number, number] }
  | { t: 'L'; p: [number, number] }
  | { t: 'C'; c1: [number, number]; c2: [number, number]; p: [number, number] }
  | { t: 'Z' };

export function parseSvgPath(d: string): SvgPathSegment[] {
  const tokens = String(d || '').match(/[MmLlHhVvCcSsQqTtZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  const segs: SvgPathSegment[] = [];
  let i = 0;
  let cmd: string | null = null;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let prevC2: [number, number] | null = null;
  let prevQ: [number, number] | null = null;
  const num = () => parseFloat(tokens[i++]);
  const hasNum = () => i < tokens.length && /[-\d.]/.test(tokens[i]);

  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) {
      cmd = tokens[i++];
    }
    if (!cmd) break;
    const activeCmd: string = cmd;
    const rel = activeCmd === activeCmd.toLowerCase();
    const C = activeCmd.toUpperCase();
    if (C === 'Z') {
      segs.push({ t: 'Z' });
      cx = sx;
      cy = sy;
      prevC2 = null;
      prevQ = null;
      cmd = null;
      continue;
    }
    if (!hasNum()) {
      cmd = null;
      continue;
    }
    if (C === 'M') {
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      cx = x;
      cy = y;
      sx = x;
      sy = y;
      segs.push({ t: 'M', p: [x, y] });
      cmd = rel ? 'l' : 'L';
      prevC2 = null;
      prevQ = null;
      continue;
    }
    if (C === 'L') {
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      segs.push({ t: 'L', p: [x, y] });
      cx = x;
      cy = y;
      prevC2 = null;
      prevQ = null;
      continue;
    }
    if (C === 'H') {
      let x = num();
      if (rel) x += cx;
      segs.push({ t: 'L', p: [x, cy] });
      cx = x;
      prevC2 = null;
      prevQ = null;
      continue;
    }
    if (C === 'V') {
      let y = num();
      if (rel) y += cy;
      segs.push({ t: 'L', p: [cx, y] });
      cy = y;
      prevC2 = null;
      prevQ = null;
      continue;
    }
    if (C === 'C') {
      let x1 = num();
      let y1 = num();
      let x2 = num();
      let y2 = num();
      let x = num();
      let y = num();
      if (rel) {
        x1 += cx;
        y1 += cy;
        x2 += cx;
        y2 += cy;
        x += cx;
        y += cy;
      }
      segs.push({ t: 'C', c1: [x1, y1], c2: [x2, y2], p: [x, y] });
      prevC2 = [x2, y2];
      prevQ = null;
      cx = x;
      cy = y;
      continue;
    }
    if (C === 'S') {
      let x2 = num();
      let y2 = num();
      let x = num();
      let y = num();
      if (rel) {
        x2 += cx;
        y2 += cy;
        x += cx;
        y += cy;
      }
      const c1: [number, number] = prevC2 ? [2 * cx - prevC2[0], 2 * cy - prevC2[1]] : [cx, cy];
      segs.push({ t: 'C', c1, c2: [x2, y2], p: [x, y] });
      prevC2 = [x2, y2];
      prevQ = null;
      cx = x;
      cy = y;
      continue;
    }
    if (C === 'Q') {
      let qx = num();
      let qy = num();
      let x = num();
      let y = num();
      if (rel) {
        qx += cx;
        qy += cy;
        x += cx;
        y += cy;
      }
      const c1: [number, number] = [cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy)];
      const c2: [number, number] = [x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y)];
      segs.push({ t: 'C', c1, c2, p: [x, y] });
      prevQ = [qx, qy];
      prevC2 = null;
      cx = x;
      cy = y;
      continue;
    }
    if (C === 'T') {
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      const q: [number, number] = prevQ ? [2 * cx - prevQ[0], 2 * cy - prevQ[1]] : [cx, cy];
      const c1: [number, number] = [cx + (2 / 3) * (q[0] - cx), cy + (2 / 3) * (q[1] - cy)];
      const c2: [number, number] = [x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y)];
      segs.push({ t: 'C', c1, c2, p: [x, y] });
      prevQ = q;
      prevC2 = null;
      cx = x;
      cy = y;
      continue;
    }
    cmd = null;
  }
  return segs;
}

export function buildCustGeomXml(d: string): string | null {
  const segs = parseSvgPath(d);
  if (!segs.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const eat = (p: [number, number]) => {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]);
    maxY = Math.max(maxY, p[1]);
  };
  for (const s of segs) {
    if (s.t === 'M' || s.t === 'L') eat(s.p);
    else if (s.t === 'C') {
      eat(s.c1);
      eat(s.c2);
      eat(s.p);
    }
  }
  if (!Number.isFinite(minX)) return null;
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const pt = (p: [number, number]) =>
    `<a:pt x="${Math.round(((p[0] - minX) / spanX) * 100000)}" y="${Math.round(((p[1] - minY) / spanY) * 100000)}"/>`;
  const body = segs
    .map((s) => {
      if (s.t === 'M') return `<a:moveTo>${pt(s.p)}</a:moveTo>`;
      if (s.t === 'L') return `<a:lnTo>${pt(s.p)}</a:lnTo>`;
      if (s.t === 'C') return `<a:cubicBezTo>${pt(s.c1)}${pt(s.c2)}${pt(s.p)}</a:cubicBezTo>`;
      return '<a:close/>';
    })
    .join('');
  return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="100000" h="100000">${body}</a:path></a:pathLst></a:custGeom>`;
}

function polygonCustGeomXml(points: readonly (readonly [number, number])[]): string {
  const toCoord = (v: number) => Math.round(clamp(v, 0, 1) * 100000);
  const body = points
    .map(([x, y], idx) => {
      const tag = idx === 0 ? 'moveTo' : 'lnTo';
      return `<a:${tag}><a:pt x="${toCoord(x)}" y="${toCoord(y)}"/></a:${tag}>`;
    })
    .join('');
  return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="100000" h="100000">${body}<a:close/></a:path></a:pathLst></a:custGeom>`;
}

function imageMaskGeomXml(
  mask: ImageMask | undefined,
  borderRadiusPx: number | undefined,
  boxWPx: number,
  boxHPx: number
): { isRect: boolean; xml: string } {
  if (mask === 'circle') {
    return { isRect: false, xml: '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>' };
  }
  const poly = getImageMaskPolygonPoints(mask);
  if (poly && poly.length >= 3) {
    return { isRect: false, xml: polygonCustGeomXml(poly) };
  }
  if (mask === 'rounded' || (borderRadiusPx && borderRadiusPx > 0)) {
    const minSide = Math.max(1, Math.min(boxWPx, boxHPx));
    const radius = borderRadiusPx && borderRadiusPx > 0 ? borderRadiusPx : minSide * 0.12;
    const adj = clamp(Math.round((radius / (minSide * 0.5)) * 50000), 0, 50000);
    return {
      isRect: false,
      xml: `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`,
    };
  }
  return { isRect: true, xml: '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' };
}

// ---------------------------------------------------------------------------
// Embedded data-URL image helper
// ---------------------------------------------------------------------------
export function decodeBase64(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export function decodeDataUrlImage(dataUrl: string | undefined): PptxMediaAsset | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = /^data:image\/(png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!m) return null;
  const kind = m[1].toLowerCase();
  const ext: 'png' | 'jpg' | 'gif' = kind === 'png' ? 'png' : kind === 'gif' ? 'gif' : 'jpg';
  return {
    bytes: decodeBase64(m[2].replace(/\s+/g, '')),
    ext,
  };
}

function hasNonNeutralSlotTransform(layer: StudioLayer): boolean {
  const slot = layer.slot;
  if (!slot) return false;
  return Boolean(
    (slot.offsetX && Math.abs(slot.offsetX) > 0.001) ||
      (slot.offsetY && Math.abs(slot.offsetY) > 0.001) ||
      (slot.zoom && Math.abs(slot.zoom - 1) > 0.001) ||
      (slot.rotation && Math.abs(slot.rotation) > 0.01)
  );
}

function hasNonNeutralCollageCellTransform(cell: StudioCollageCell): boolean {
  return Boolean(
    (cell.offsetX && Math.abs(cell.offsetX) > 0.001) ||
      (cell.offsetY && Math.abs(cell.offsetY) > 0.001) ||
      (cell.zoom && Math.abs(cell.zoom - 1) > 0.001) ||
      (cell.rotation && Math.abs(cell.rotation) > 0.01)
  );
}

// ---------------------------------------------------------------------------
// Layer classification
// ---------------------------------------------------------------------------
export function classifyPptxLayer(layer: StudioLayer | null | undefined): PptxLayerClassification {
  if (!layer) return { status: 'hidden', reason: 'missing' };
  if (layer.visible === false) return { status: 'hidden', reason: 'visible=false' };
  if (layer.glow) return { status: 'raster', reason: 'glow effect' };

  if (layer.kind === 'table' && layer.table) {
    return { status: 'native', reason: 'table->tbl' };
  }
  if (layer.kind === 'collage' && layer.collage) {
    const hasCustomTransform = layer.collage.cells.some(hasNonNeutralCollageCellTransform);
    if (hasCustomTransform) return { status: 'raster', reason: 'collage cell pan/zoom/rotate' };
    return { status: 'native', reason: 'collage->shapes+images' };
  }
  if (layer.kind === 'model3d') {
    return { status: 'raster', reason: '3D model' };
  }
  if (layer.kind === 'element') {
    if (layer.chart) return { status: 'raster', reason: 'chart element' };
    if (layer.grid || layer.form || layer.sheet || layer.mockup || layer.audio || layer.stroke) {
      return { status: 'raster', reason: `plugin element (${layer.elementKind || 'plugin'})` };
    }
    if (layer.animatedIcon) return { status: 'raster', reason: 'animated icon' };
    if (layer.studioIcon) return { status: 'raster', reason: 'studio icon' };
    if (layer.shapeSpec) return { status: 'raster', reason: 'vector shapeSpec' };
    if (layer.elementKind === 'path' && layer.path) {
      return { status: 'native', reason: 'path->custGeom' };
    }
    return { status: 'raster', reason: `elementKind=${layer.elementKind || '?'}` };
  }
  if (layer.kind === 'image') {
    if (layer.eraseMaskSrc) return { status: 'raster', reason: 'erased image mask' };
    if (hasNonNeutralImageFilters(layer.filters)) return { status: 'raster', reason: 'filtered image' };
    if (layer.tiltX || layer.tiltY) return { status: 'raster', reason: 'perspective tilt' };
    if (hasNonNeutralSlotTransform(layer)) return { status: 'raster', reason: 'slot pan/zoom/rotate' };
    const src = getSlotImageSrc(layer) || layer.imageDataUrl || '';
    if (!src && layer.slot) return { status: 'native', reason: 'empty slot frame' };
    if (!src) return { status: 'raster', reason: 'missing image source' };
    return { status: 'native', reason: 'image->pic' };
  }
  if (layer.kind === 'text') {
    if (layer.textCurve) return { status: 'raster', reason: 'curved text' };
    if (layer.depth && layer.depth > 0) return { status: 'raster', reason: 'depth text' };
    if (layer.hollowFace) return { status: 'raster', reason: 'hollow text' };
    if (layer.textShadow && splitTopLevelCommas(layer.textShadow).length > 1) {
      return { status: 'raster', reason: 'multi-layer text shadow' };
    }
    return { status: 'native', reason: 'text->txBody' };
  }
  if (layer.kind === 'rect' || layer.kind === 'circle' || layer.kind === 'line') {
    return { status: 'native', reason: `${layer.kind}->geometry` };
  }
  return { status: 'raster', reason: `unknown kind=${String(layer.kind)}` };
}

// ---------------------------------------------------------------------------
// Slide coordinate transform context (supports per-page size overrides)
// ---------------------------------------------------------------------------
interface SlideBuildContext {
  deckW: number;
  deckH: number;
  pageW: number;
  pageH: number;
  /** Uniform scale from deck px -> OOXML EMU-equivalent px (usually 1). */
  emuScale: number;
  /** Offset in EMU inside slide to center letterboxed pages. */
  offsetX: number;
  offsetY: number;
  /** Effective page-px to EMU multipliers inside slide. */
  pxToEmuX: number;
  pxToEmuY: number;
  /** Scale factor applied to font sizes / strokes / radii relative to deck baseline. */
  styleScale: number;
  pageIndex: number;
  totalPages: number;
  registerMedia: (asset: PptxMediaAsset) => number;
  resolveImageAsset: (keys: readonly (string | undefined)[]) => PptxMediaAsset | null;
}

function makeTransformAttrs(
  rotation: number | undefined,
  flipX: boolean | undefined,
  flipY: boolean | undefined
): string {
  const rot = Number(rotation) || 0;
  const rotAttr = Math.abs(rot) > 0.001 ? ` rot="${Math.round(rot * 60000)}"` : '';
  const flipAttr = `${flipX ? ' flipH="1"' : ''}${flipY ? ' flipV="1"' : ''}`;
  return `${rotAttr}${flipAttr}`;
}

function xfrmXml(
  xNorm: number,
  yNorm: number,
  wNorm: number,
  hNorm: number,
  ctx: SlideBuildContext,
  opts?: { rotation?: number; flipX?: boolean; flipY?: boolean; tag?: 'a:xfrm' | 'p:xfrm'; allowZeroHeight?: boolean }
): string {
  const tag = opts?.tag || 'a:xfrm';
  const offX = Math.round(ctx.offsetX + xNorm * ctx.pageW * ctx.pxToEmuX);
  const offY = Math.round(ctx.offsetY + yNorm * ctx.pageH * ctx.pxToEmuY);
  const extX = Math.max(1, Math.round(wNorm * ctx.pageW * ctx.pxToEmuX));
  const rawExtY = Math.round(hNorm * ctx.pageH * ctx.pxToEmuY);
  const extY = opts?.allowZeroHeight ? Math.max(0, rawExtY) : Math.max(1, rawExtY);
  const attrs = makeTransformAttrs(opts?.rotation, opts?.flipX, opts?.flipY);
  return `<${tag}${attrs}><a:off x="${offX}" y="${offY}"/><a:ext cx="${extX}" cy="${extY}"/></${tag}>`;
}

function cNvPr(id: number, name: string): string {
  return `<p:cNvPr id="${id}" name="${xmlEsc(name || 'Shape')}"/>`;
}

function coverSrcRectXml(
  boxW: number,
  boxH: number,
  naturalWidth: number | undefined,
  naturalHeight: number | undefined
): string {
  if (!naturalWidth || !naturalHeight || boxW <= 0 || boxH <= 0) {
    return '<a:srcRect/>';
  }
  const frameAspect = boxW / boxH;
  const imgAspect = naturalWidth / naturalHeight;
  if (Math.abs(imgAspect - frameAspect) < 0.002) {
    return '<a:srcRect/>';
  }
  if (imgAspect > frameAspect) {
    const crop = clamp(Math.round((1 - frameAspect / imgAspect) * 50000), 0, 49000);
    return `<a:srcRect l="${crop}" r="${crop}"/>`;
  }
  const crop = clamp(Math.round((1 - imgAspect / frameAspect) * 50000), 0, 49000);
  return `<a:srcRect t="${crop}" b="${crop}"/>`;
}

function containBox(
  xNorm: number,
  yNorm: number,
  wNorm: number,
  hNorm: number,
  ctx: SlideBuildContext,
  naturalWidth: number | undefined,
  naturalHeight: number | undefined
): { x: number; y: number; w: number; h: number } {
  if (!naturalWidth || !naturalHeight || wNorm <= 0 || hNorm <= 0) {
    return { x: xNorm, y: yNorm, w: wNorm, h: hNorm };
  }
  const boxW = wNorm * ctx.pageW;
  const boxH = hNorm * ctx.pageH;
  const frameAspect = boxW / Math.max(1, boxH);
  const imgAspect = naturalWidth / naturalHeight;
  if (Math.abs(imgAspect - frameAspect) < 0.002) {
    return { x: xNorm, y: yNorm, w: wNorm, h: hNorm };
  }
  if (imgAspect > frameAspect) {
    const drawnH = boxW / imgAspect;
    const hNew = drawnH / Math.max(1, ctx.pageH);
    return { x: xNorm, y: yNorm + (hNorm - hNew) / 2, w: wNorm, h: hNew };
  }
  const drawnW = boxH * imgAspect;
  const wNew = drawnW / Math.max(1, ctx.pageW);
  return { x: xNorm + (wNorm - wNew) / 2, y: yNorm, w: wNew, h: hNorm };
}

function blipFillXml(
  tag: 'p:blipFill' | 'a:blipFill',
  token: number,
  srcRect: string,
  alphaMul: number
): string {
  const alphaXml =
    alphaMul < 0.9999
      ? `<a:alphaModFix amt="${Math.round(clamp(alphaMul, 0, 1) * 100000)}"/>`
      : '';
  return `<${tag}><a:blip r:embed="__IMG_${token}__">${alphaXml}</a:blip>${srcRect}<a:stretch><a:fillRect/></a:stretch></${tag}>`;
}

// ---------------------------------------------------------------------------
// Shape XML builders
// ---------------------------------------------------------------------------
function resolveBgPillColor(bgPill?: string): string {
  if (!bgPill || bgPill === 'none') return 'transparent';
  switch (bgPill) {
    case 'black':
      return 'rgba(9, 9, 13, 0.85)';
    case 'mint':
      return '#00FF85';
    case 'white':
      return '#FFFFFF';
    case 'crimson':
      return '#F43F5E';
    case 'sky':
      return '#38BDF8';
    case 'amber':
      return '#F59E0B';
    case 'purple':
      return '#A855F7';
    default:
      return bgPill.startsWith('#') || bgPill.startsWith('rgb')
        ? bgPill
        : 'rgba(9, 9, 13, 0.85)';
  }
}

function buildTextShapeXml(layer: StudioLayer, ctx: SlideBuildContext, id: number): string {
  const alphaMul = layer.opacity != null ? clamp(Number(layer.opacity), 0, 1) : 1;
  const hasBg = Boolean(layer.bgPill && layer.bgPill !== 'none');
  const padXPx = hasBg ? 14 : 4;
  const padYPx = hasBg ? 10 : 2;
  const boxWPx = Math.max(1, layer.w * ctx.pageW);
  const boxHPx = Math.max(1, layer.h * ctx.pageH);

  let geomXml = '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
  let shapeFill = '<a:noFill/>';
  let shapeStroke = '';
  let shapeEffect = '';

  if (hasBg) {
    const pillColor = resolveBgPillColor(layer.bgPill);
    shapeFill = fillXmlForCss(pillColor, alphaMul);
    const minSide = Math.max(1, Math.min(boxWPx, boxHPx));
    const pillRadius = layer.isStickyNote
      ? Math.min(10, minSide / 2)
      : Math.min(minSide / 2, layer.borderRadius ?? 12);
    const adj = clamp(Math.round((pillRadius / (minSide * 0.5)) * 50000), 0, 50000);
    geomXml = `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`;
    if (layer.strokeWidth && layer.strokeColor) {
      shapeStroke = strokeXml(layer.strokeColor, layer.strokeWidth, ctx.styleScale, alphaMul);
    }
    if (layer.isStickyNote || layer.shadow) {
      shapeEffect = defaultShapeShadowXml(ctx.styleScale);
    }
  } else if (layer.shadow) {
    shapeEffect = defaultShapeShadowXml(ctx.styleScale);
  }

  const rawText = resolveDynamicText(layer, ctx.pageIndex, ctx.totalPages);
  const align = layer.align === 'left' ? 'l' : layer.align === 'right' ? 'r' : 'ctr';
  const sz = Math.max(100, Math.round((Number(layer.fontSize) || 48) * 75 * ctx.styleScale));
  const bold =
    Boolean(layer.bold) || ['700', '800', '900', 'bold'].includes(String(layer.fontWeight || ''));
  const spc = layer.letterSpacing
    ? ` spc="${Math.round(Number(layer.letterSpacing) * 75 * ctx.styleScale)}"`
    : '';
  const typeface = cleanFontFamily(layer.fontFamily);
  const lnSpc = Math.round((Number(layer.lineHeight) || 1.15) * 100000);

  const textFill = layer.gradientFill
    ? fillXmlForLayer(layer, alphaMul)
    : solidFillXml(layer.color || '#090909', alphaMul);
  const textShadowParsed = parseSimpleTextShadow(layer.textShadow, ctx.styleScale);
  const textEffect = textShadowParsed
    ? outerShadowXml(
        textShadowParsed.blurRad,
        textShadowParsed.dist,
        textShadowParsed.dir,
        textShadowParsed.color.hex!,
        textShadowParsed.color.alpha * alphaMul
      )
    : '';

  const rPrAttrs = `lang="en-US" sz="${sz}"${bold ? ' b="1"' : ''}${layer.italic ? ' i="1"' : ''}${layer.underline ? ' u="sng"' : ''}${layer.strikethrough ? ' strike="sngStrike"' : ''}${spc} dirty="0"`;
  const rPrXml = `<a:rPr ${rPrAttrs}>${textFill}${textEffect}<a:latin typeface="${xmlEsc(typeface)}"/><a:ea typeface="${xmlEsc(typeface)}"/><a:cs typeface="${xmlEsc(typeface)}"/></a:rPr>`;
  const endParaRPrXml = `<a:endParaRPr lang="en-US" sz="${sz}" dirty="0"/>`;

  const paras = rawText
    .split('\n')
    .map((line) => {
      const pPr = `<a:pPr algn="${align}"><a:lnSpc><a:spcPct val="${lnSpc}"/></a:lnSpc></a:pPr>`;
      if (!line) return `<a:p>${pPr}${endParaRPrXml}</a:p>`;
      return `<a:p>${pPr}<a:r>${rPrXml}<a:t>${xmlEsc(line)}</a:t></a:r>${endParaRPrXml}</a:p>`;
    })
    .join('');

  const lIns = Math.round(padXPx * EMU_PER_PX * ctx.styleScale);
  const tIns = Math.round(padYPx * EMU_PER_PX * ctx.styleScale);
  const bodyPr = `<a:bodyPr wrap="square" lIns="${lIns}" tIns="${tIns}" rIns="${lIns}" bIns="${tIns}" rtlCol="0" anchor="ctr"><a:normAutofit/></a:bodyPr>`;

  return `<p:sp><p:nvSpPr>${cNvPr(id, layer.name || 'Text')}<p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer.x, layer.y, layer.w, layer.h, ctx, { rotation: layer.rotation, flipX: layer.flipX, flipY: layer.flipY })}${geomXml}${shapeFill}${shapeStroke}${shapeEffect}</p:spPr><p:txBody>${bodyPr}<a:lstStyle/>${paras || '<a:p/>'}</p:txBody></p:sp>`;
}

function buildLineXml(layer: StudioLayer, ctx: SlideBuildContext, id: number): string {
  const alphaMul = layer.opacity != null ? clamp(Number(layer.opacity), 0, 1) : 1;
  const spec = layer.lineSpec || { variant: 'straight' };
  const strokeColor = layer.color || layer.strokeColor || '#0099ff';
  const strokeW = Math.max(1, Number(layer.strokeWidth) || 4);
  const lnXml = strokeXml(strokeColor, strokeW, ctx.styleScale, alphaMul, {
    dash: spec.dash,
    startCap: spec.startCap,
    endCap: spec.endCap,
    roundCap: true,
  });

  if (spec.variant === 'curved' || spec.variant === 'elbow') {
    // Use exact custom geometry matching studioRenderer.ts (scaled into 0..100000 box).
    const geom =
      spec.variant === 'curved'
        ? `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="100000" h="100000"><a:moveTo><a:pt x="4000" y="75000"/></a:moveTo><a:cubicBezTo><a:pt x="35000" y="5000"/><a:pt x="65000" y="95000"/><a:pt x="96000" y="25000"/></a:cubicBezTo></a:path></a:pathLst></a:custGeom>`
        : `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="100000" h="100000"><a:moveTo><a:pt x="4000" y="75000"/></a:moveTo><a:lnTo><a:pt x="50000" y="75000"/></a:lnTo><a:lnTo><a:pt x="50000" y="25000"/></a:lnTo><a:lnTo><a:pt x="96000" y="25000"/></a:lnTo></a:path></a:pathLst></a:custGeom>`;
    return `<p:sp><p:nvSpPr>${cNvPr(id, layer.name || 'Line')}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer.x, layer.y, layer.w, layer.h, ctx, { rotation: layer.rotation, flipX: layer.flipX, flipY: layer.flipY })}${geom}<a:noFill/>${lnXml}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
  }

  // Straight horizontal line centered vertically in the bounding box (extY = 0 avoids diagonal rendering!).
  const midY = layer.y + layer.h / 2;
  return `<p:cxnSp><p:nvCxnSpPr>${cNvPr(id, layer.name || 'Line')}<p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${xfrmXml(layer.x, midY, layer.w, 0, ctx, { rotation: layer.rotation, flipX: layer.flipX, flipY: layer.flipY, allowZeroHeight: true })}<a:prstGeom prst="line"><a:avLst/></a:prstGeom>${lnXml}</p:spPr></p:cxnSp>`;
}

function buildImageShapeXml(params: {
  id: number;
  name: string;
  asset: PptxMediaAsset;
  x: number;
  y: number;
  w: number;
  h: number;
  objectFit?: 'contain' | 'cover';
  mask?: ImageMask;
  borderRadius?: number;
  strokeColor?: string;
  strokeWidth?: number;
  shadow?: boolean;
  opacity?: number;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  ctx: SlideBuildContext;
}): string {
  const { id, name, asset, objectFit = 'cover', mask, borderRadius, strokeColor, strokeWidth, shadow, opacity, rotation, flipX, flipY, ctx } = params;
  const alphaMul = opacity != null ? clamp(Number(opacity), 0, 1) : 1;
  const token = ctx.registerMedia(asset);

  let box = { x: params.x, y: params.y, w: params.w, h: params.h };
  let srcRect = '<a:srcRect/>';
  if (objectFit === 'contain') {
    box = containBox(box.x, box.y, box.w, box.h, ctx, asset.naturalWidth, asset.naturalHeight);
  } else {
    srcRect = coverSrcRectXml(box.w * ctx.pageW, box.h * ctx.pageH, asset.naturalWidth, asset.naturalHeight);
  }

  const boxWPx = Math.max(1, box.w * ctx.pageW);
  const boxHPx = Math.max(1, box.h * ctx.pageH);
  const geom = imageMaskGeomXml(mask, borderRadius, boxWPx, boxHPx);
  const lnXml = strokeXml(strokeColor, strokeWidth, ctx.styleScale, alphaMul);
  const effectXml = shadow ? defaultShapeShadowXml(ctx.styleScale) : '';
  const xfrm = xfrmXml(box.x, box.y, box.w, box.h, ctx, { rotation, flipX, flipY });

  if (geom.isRect && !lnXml && !effectXml) {
    return `<p:pic><p:nvPicPr>${cNvPr(id, name)}<p:cNvPicPr/><p:nvPr/></p:nvPicPr>${blipFillXml('p:blipFill', token, srcRect, alphaMul)}<p:spPr>${xfrm}${geom.xml}</p:spPr></p:pic>`;
  }

  return `<p:sp><p:nvSpPr>${cNvPr(id, name)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm}${geom.xml}${blipFillXml('a:blipFill', token, srcRect, alphaMul)}${lnXml}${effectXml}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
}

function buildTableXml(layer: StudioLayer, table: StudioTableData, ctx: SlideBuildContext, id: number): string {
  const alphaMul = layer.opacity != null ? clamp(Number(layer.opacity), 0, 1) : 1;
  const rows = Math.max(1, table.rows);
  const cols = Math.max(1, table.cols);
  const padPx = Math.max(0, Number(table.tableSpacing) || 0);
  const boxW = Math.max(1, layer.w * ctx.pageW);
  const boxH = Math.max(1, layer.h * ctx.pageH);
  const innerW = Math.max(10, boxW - padPx * 2);
  const innerH = Math.max(10, boxH - padPx * 2);

  const rawColW = table.colWidths?.length === cols ? table.colWidths : Array.from({ length: cols }, () => 1 / cols);
  const rawRowH = table.rowHeights?.length === rows ? table.rowHeights : Array.from({ length: rows }, () => 1 / rows);
  const colSum = rawColW.reduce((a, b) => a + (Number(b) || 0), 0) || cols;
  const rowSum = rawRowH.reduce((a, b) => a + (Number(b) || 0), 0) || rows;

  const colEmus = rawColW.map((cw) =>
    Math.max(1, Math.round(((Number(cw) || 1) / colSum) * innerW * ctx.pxToEmuX))
  );
  const rowEmus = rawRowH.map((rh) =>
    Math.max(1, Math.round(((Number(rh) || 1) / rowSum) * innerH * ctx.pxToEmuY))
  );

  const preset = table.borderPreset || 'all';
  const borderColor = table.borderColor || '#cbd5e1';
  const borderW = Math.max(0.5, Number(table.borderWidth) || 1);
  const borderLineXml = (tag: 'a:lnL' | 'a:lnR' | 'a:lnT' | 'a:lnB', enabled: boolean) => {
    if (!enabled) return `<${tag} w="0"><a:noFill/></${tag}>`;
    const wEmu = Math.max(635, Math.round(borderW * EMU_PER_PX * ctx.styleScale));
    return `<${tag} w="${wEmu}" cap="flat" cmpd="sng" algn="ctr">${solidFillXml(borderColor, alphaMul)}</${tag}>`;
  };

  // Determine merged coverage map for valid hMerge/vMerge emission.
  const anchorFor = new Map<string, { r: number; c: number; rSpan: number; cSpan: number }>();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = table.cells[cellKey(r, c)];
      if (cell?.mergedInto) continue;
      const cSpan = Math.min(cols - c, Math.max(1, cell?.colSpan || 1));
      const rSpan = Math.min(rows - r, Math.max(1, cell?.rowSpan || 1));
      for (let rr = r; rr < r + rSpan; rr += 1) {
        for (let cc = c; cc < c + cSpan; cc += 1) {
          anchorFor.set(cellKey(rr, cc), { r, c, rSpan, cSpan });
        }
      }
    }
  }

  const gridColsXml = colEmus.map((w) => `<a:gridCol w="${w}"/>`).join('');
  const cellMargin = Math.max(0, Math.round((table.cellSpacing ?? 4) * EMU_PER_PX * ctx.styleScale));

  const trXmls: string[] = [];
  for (let r = 0; r < rows; r += 1) {
    const tcXmls: string[] = [];
    for (let c = 0; c < cols; c += 1) {
      const cell = table.cells[cellKey(r, c)];
      const anchor = anchorFor.get(cellKey(r, c));
      const isCovered = Boolean(cell?.mergedInto) || (anchor && (anchor.r !== r || anchor.c !== c));
      const hMerge = isCovered && anchor && anchor.c !== c;
      const vMerge = isCovered && anchor && anchor.r !== r;
      const cSpan = !isCovered && anchor ? anchor.cSpan : 1;
      const rSpan = !isCovered && anchor ? anchor.rSpan : 1;

      const tcAttrs = `${cSpan > 1 ? ` gridSpan="${cSpan}"` : ''}${rSpan > 1 ? ` rowSpan="${rSpan}"` : ''}${hMerge ? ' hMerge="1"' : ''}${vMerge ? ' vMerge="1"' : ''}`;

      const bg =
        cell?.bgColor ||
        (r === 0 && table.headerBgColor) ||
        (r > 0 && r % 2 === 1 && table.zebraColor) ||
        table.defaultBgColor ||
        'transparent';
      const fillXml = fillXmlForCss(bg, alphaMul);

      const hasTop =
        preset === 'all' || preset === 'top' || (preset === 'outer' && r === 0) || (preset === 'inner-h' && r > 0);
      const hasBottom =
        preset === 'all' ||
        preset === 'bottom' ||
        (preset === 'outer' && r + rSpan === rows) ||
        (preset === 'inner-h' && r + rSpan < rows);
      const hasLeft =
        preset === 'all' || preset === 'left' || (preset === 'outer' && c === 0) || (preset === 'inner-v' && c > 0);
      const hasRight =
        preset === 'all' ||
        preset === 'right' ||
        (preset === 'outer' && c + cSpan === cols) ||
        (preset === 'inner-v' && c + cSpan < cols);

      const textRaw = !isCovered && cell?.text ? (cell.uppercase ? String(cell.text).toUpperCase() : String(cell.text)) : '';
      const sz = Math.max(100, Math.round((Number(cell?.fontSize) || 14) * 75 * ctx.styleScale));
      const align = cell?.align === 'center' ? 'ctr' : cell?.align === 'right' ? 'r' : 'l';
      const textColor = cell?.textColor || (r === 0 && table.headerTextColor) || '#111827';
      const typeface = cleanFontFamily(cell?.fontFamily);
      const bold = Boolean(cell?.bold) || (r === 0 && Boolean(table.headerBgColor) && cell?.bold !== false);
      const rPrAttrs = `lang="en-US" sz="${sz}"${bold ? ' b="1"' : ''}${cell?.italic ? ' i="1"' : ''}${cell?.underline ? ' u="sng"' : ''}${cell?.strikethrough ? ' strike="sngStrike"' : ''} dirty="0"`;
      const paras = textRaw
        .split('\n')
        .map((line) =>
          line
            ? `<a:p><a:pPr algn="${align}"/><a:r><a:rPr ${rPrAttrs}>${solidFillXml(textColor, alphaMul)}<a:latin typeface="${xmlEsc(typeface)}"/></a:rPr><a:t>${xmlEsc(line)}</a:t></a:r><a:endParaRPr lang="en-US" sz="${sz}" dirty="0"/></a:p>`
            : `<a:p><a:pPr algn="${align}"/><a:endParaRPr lang="en-US" sz="${sz}" dirty="0"/></a:p>`
        )
        .join('');

      const tcPrXml = `<a:tcPr marL="${cellMargin}" marR="${cellMargin}" marT="${cellMargin}" marB="${cellMargin}" anchor="ctr">${borderLineXml('a:lnL', hasLeft)}${borderLineXml('a:lnR', hasRight)}${borderLineXml('a:lnT', hasTop)}${borderLineXml('a:lnB', hasBottom)}${fillXml}</a:tcPr>`;
      tcXmls.push(`<a:tc${tcAttrs}><a:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${paras}</a:txBody>${tcPrXml}</a:tc>`);
    }
    trXmls.push(`<a:tr h="${rowEmus[r]}">${tcXmls.join('')}</a:tr>`);
  }

  const xNorm = layer.x + padPx / Math.max(1, ctx.pageW);
  const yNorm = layer.y + padPx / Math.max(1, ctx.pageH);
  const wNorm = innerW / Math.max(1, ctx.pageW);
  const hNorm = innerH / Math.max(1, ctx.pageH);

  return `<p:graphicFrame><p:nvGraphicFramePr>${cNvPr(id, layer.name || 'Table')}<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${xfrmXml(xNorm, yNorm, wNorm, hNorm, ctx, { tag: 'p:xfrm' })}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="0" bandRow="0"/><a:tblGrid>${gridColsXml}</a:tblGrid>${trXmls.join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

function buildCollageXmls(
  layer: StudioLayer,
  ctx: SlideBuildContext,
  nextId: () => number
): string[] | null {
  const collage = layer.collage;
  if (!collage) return null;
  const alphaMul = layer.opacity != null ? clamp(Number(layer.opacity), 0, 1) : 1;
  const boxW = Math.max(1, layer.w * ctx.pageW);
  const boxH = Math.max(1, layer.h * ctx.pageH);
  const rects = computeCollageCellPxRects(collage, boxW, boxH, 1);

  // Bail out to raster fallback if any image-bearing cell failed to resolve.
  const resolvedAssets: (PptxMediaAsset | null)[] = [];
  for (const r of rects) {
    if (!r.cell.src) {
      resolvedAssets.push(null);
      continue;
    }
    const asset = ctx.resolveImageAsset([`cell:${layer.id}:${r.cell.id}`, r.cell.src]);
    if (!asset) return null;
    resolvedAssets.push(asset);
  }

  const out: string[] = [];
  if (collage.backgroundColor && collage.backgroundColor !== 'transparent') {
    const id = nextId();
    const minSide = Math.max(1, Math.min(boxW, boxH));
    const geom =
      collage.borderRadius > 0
        ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${clamp(Math.round((collage.borderRadius / (minSide * 0.5)) * 50000), 0, 50000)}"/></a:avLst></a:prstGeom>`
        : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    out.push(
      `<p:sp><p:nvSpPr>${cNvPr(id, `${layer.name || 'Collage'} bg`)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer.x, layer.y, layer.w, layer.h, ctx, { rotation: layer.rotation })}${geom}${fillXmlForCss(collage.backgroundColor, alphaMul)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`
    );
  }

  rects.forEach((entry, idx) => {
    const { cell, x, y, w, h } = entry;
    const cx = layer.x + x / Math.max(1, ctx.pageW);
    const cy = layer.y + y / Math.max(1, ctx.pageH);
    const cw = w / Math.max(1, ctx.pageW);
    const ch = h / Math.max(1, ctx.pageH);
    const asset = resolvedAssets[idx];
    const id = nextId();
    if (asset) {
      out.push(
        buildImageShapeXml({
          id,
          name: `${layer.name || 'Collage'} cell ${idx + 1}`,
          asset,
          x: cx,
          y: cy,
          w: cw,
          h: ch,
          objectFit: cell.fit,
          mask: cell.mask,
          borderRadius: collage.borderRadius,
          opacity: alphaMul,
          ctx,
        })
      );
    } else if (cell.bgColor && cell.bgColor !== 'transparent') {
      const geom = imageMaskGeomXml(cell.mask, collage.borderRadius, w, h);
      out.push(
        `<p:sp><p:nvSpPr>${cNvPr(id, `${layer.name || 'Collage'} slot ${idx + 1}`)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(cx, cy, cw, ch, ctx)}${geom.xml}${fillXmlForCss(cell.bgColor, alphaMul)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`
      );
    }
  });
  return out;
}

// ---------------------------------------------------------------------------
// Background XML
// ---------------------------------------------------------------------------
function bgXml(cssBg: string | undefined): string {
  if (!cssBg) return '';
  const trimmed = cssBg.trim();
  if (!trimmed || trimmed === 'transparent') return '';
  const fill = fillXmlForCss(trimmed, 1);
  if (fill === '<a:noFill/>') return '';
  return `<p:bg><p:bgPr>${fill}<a:effectLst/></p:bgPr></p:bg>`;
}

// ---------------------------------------------------------------------------
// ZIP writer (CRC-32 + browser CompressionStream or caller deflate or STORE)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

async function deflateWithBrowserStream(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    writer.write(copy);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export async function createZipArchive(
  entries: readonly ZipEntry[],
  deflateFn?: (data: Uint8Array) => Uint8Array | Promise<Uint8Array>
): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((Math.floor(now.getSeconds() / 2) & 0x1f));
  const dosDate =
    ((Math.max(1980, now.getFullYear()) - 1980) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    let comp: Uint8Array = data;
    let method = 0; // STORE

    if (data.length > 64 && !/\.(png|jpg|gif)$/i.test(entry.name)) {
      const candidate = deflateFn
        ? await deflateFn(data)
        : await deflateWithBrowserStream(data);
      if (candidate && candidate.length < data.length) {
        comp = candidate;
        method = 8; // DEFLATE
      }
    }

    const lh = new Uint8Array(30);
    const lhv = new DataView(lh.buffer);
    lhv.setUint32(0, 0x04034b50, true);
    lhv.setUint16(4, 20, true);
    lhv.setUint16(6, 0x0800, true); // UTF-8
    lhv.setUint16(8, method, true);
    lhv.setUint16(10, dosTime, true);
    lhv.setUint16(12, dosDate, true);
    lhv.setUint32(14, crc, true);
    lhv.setUint32(18, comp.length, true);
    lhv.setUint32(22, data.length, true);
    lhv.setUint16(26, nameBuf.length, true);
    lhv.setUint16(28, 0, true);
    locals.push(lh, nameBuf, comp);

    const ch = new Uint8Array(46);
    const chv = new DataView(ch.buffer);
    chv.setUint32(0, 0x02014b50, true);
    chv.setUint16(4, 20, true);
    chv.setUint16(6, 20, true);
    chv.setUint16(8, 0x0800, true);
    chv.setUint16(10, method, true);
    chv.setUint16(12, dosTime, true);
    chv.setUint16(14, dosDate, true);
    chv.setUint32(16, crc, true);
    chv.setUint32(20, comp.length, true);
    chv.setUint32(24, data.length, true);
    chv.setUint16(28, nameBuf.length, true);
    chv.setUint32(42, offset, true);
    centrals.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }

  const cdStart = offset;
  const cdSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const eocdv = new DataView(eocd.buffer);
  eocdv.setUint32(0, 0x06054b50, true);
  eocdv.setUint16(8, entries.length, true);
  eocdv.setUint16(10, entries.length, true);
  eocdv.setUint32(12, cdSize, true);
  eocdv.setUint32(16, cdStart, true);

  const totalSize = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of locals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centrals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

// ---------------------------------------------------------------------------
// Static OOXML boilerplate parts
// ---------------------------------------------------------------------------
const THEME_XML = `${XML_DECL}<a:theme ${NS_DECL} name="Office Theme"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

function buildSlideMasterXml(): string {
  const lvl = (align: string) =>
    `<a:lvl1pPr algn="${align}"><a:defRPr sz="1800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl1pPr><a:lvl2pPr algn="${align}"><a:defRPr sz="1400"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl2pPr>`;
  return `${XML_DECL}<p:sldMaster ${NS_DECL}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${lvl('ctr')}</p:titleStyle><p:bodyStyle>${lvl('l')}</p:bodyStyle><p:otherStyle>${lvl('l')}</p:otherStyle></p:txStyles></p:sldMaster>`;
}

const SLIDE_LAYOUT_XML = `${XML_DECL}<p:sldLayout ${NS_DECL} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const NOTES_MASTER_XML = `${XML_DECL}<p:notesMaster ${NS_DECL}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:hf sldNum="1" ftr="1" hdr="1" dt="1"/></p:notesMaster>`;

// ---------------------------------------------------------------------------
// Deck assembly
// ---------------------------------------------------------------------------
function computeDeckSlideSizeEmu(deckW: number, deckH: number): {
  slideCx: number;
  slideCy: number;
  emuScale: number;
} {
  const safeW = Math.max(1, deckW);
  const safeH = Math.max(1, deckH);
  let cx = safeW * EMU_PER_PX;
  let cy = safeH * EMU_PER_PX;
  let scale = 1;
  const maxDim = Math.max(cx, cy);
  const minDim = Math.min(cx, cy);
  if (maxDim > MAX_SLIDE_EMU) {
    scale = MAX_SLIDE_EMU / maxDim;
  } else if (minDim < MIN_SLIDE_EMU) {
    scale = Math.min(MIN_SLIDE_EMU / minDim, MAX_SLIDE_EMU / maxDim);
  }
  cx = Math.round(cx * scale);
  cy = Math.round(cy * scale);
  return { slideCx: cx, slideCy: cy, emuScale: scale };
}

function buildPageContext(params: {
  deckW: number;
  deckH: number;
  pageW: number;
  pageH: number;
  slideCx: number;
  slideCy: number;
  emuScale: number;
  pageIndex: number;
  totalPages: number;
  registerMedia: (asset: PptxMediaAsset) => number;
  resolveImageAsset: (keys: readonly (string | undefined)[]) => PptxMediaAsset | null;
}): SlideBuildContext {
  const { deckW, deckH, pageW, pageH, slideCx, slideCy, emuScale } = params;
  const fit = Math.min(slideCx / Math.max(1, pageW), slideCy / Math.max(1, pageH));
  const drawnW = pageW * fit;
  const drawnH = pageH * fit;
  const offsetX = Math.round((slideCx - drawnW) / 2);
  const offsetY = Math.round((slideCy - drawnH) / 2);
  const styleScale = fit / EMU_PER_PX;
  return {
    deckW,
    deckH,
    pageW,
    pageH,
    emuScale,
    offsetX,
    offsetY,
    pxToEmuX: fit,
    pxToEmuY: fit,
    styleScale,
    pageIndex: params.pageIndex,
    totalPages: params.totalPages,
    registerMedia: params.registerMedia,
    resolveImageAsset: params.resolveImageAsset,
  };
}

function emitRasterFallbackXml(
  fallback: PptxRasterFallback,
  layer: StudioLayer,
  ctx: SlideBuildContext,
  id: number
): string {
  const token = ctx.registerMedia({ bytes: fallback.bytes, ext: fallback.ext });
  const xfrm = xfrmXml(fallback.x, fallback.y, fallback.w, fallback.h, ctx, {
    rotation: fallback.rotation,
    flipX: fallback.flipX,
    flipY: fallback.flipY,
  });
  return `<p:pic><p:nvPicPr>${cNvPr(id, layer.name || layer.kind)}<p:cNvPicPr/><p:nvPr/></p:nvPicPr>${blipFillXml('p:blipFill', token, '<a:srcRect/>', 1)}<p:spPr>${xfrm}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}

export async function buildPptxArchive(input: PptxDeckInput): Promise<PptxBuildResult> {
  const visiblePages = input.pages.filter((p) => !p.hidden);
  const deckW = Math.max(1, input.width || 1920);
  const deckH = Math.max(1, input.height || 1080);
  const { slideCx, slideCy, emuScale } = computeDeckSlideSizeEmu(deckW, deckH);

  const media: { name: string; bytes: Uint8Array; ext: 'png' | 'jpg' | 'gif' }[] = [];
  const mediaByHash = new Map<string, number>();
  const registerMedia = (asset: PptxMediaAsset): number => {
    const key = `${asset.ext}:${asset.bytes.length}:${crc32(asset.bytes).toString(16)}`;
    const existing = mediaByHash.get(key);
    if (existing !== undefined) return existing;
    const idx = media.length + 1;
    const name = `image${idx}.${asset.ext}`;
    media.push({ name, bytes: asset.bytes, ext: asset.ext });
    mediaByHash.set(key, idx);
    return idx;
  };

  const resolveImageAsset = (keys: readonly (string | undefined)[]): PptxMediaAsset | null => {
    for (const key of keys) {
      if (!key) continue;
      const provided = input.mediaByKey?.get(key);
      if (provided) return provided;
      const inline = decodeDataUrlImage(key);
      if (inline) return inline;
    }
    return null;
  };

  const stats: PptxBuildStats = {
    native: 0,
    raster: 0,
    hidden: 0,
    tables: 0,
    images: 0,
    collages: 0,
    notes: 0,
    byReason: {},
  };
  const bumpReason = (reason: string) => {
    stats.byReason[reason] = (stats.byReason[reason] || 0) + 1;
  };

  const slideXmls: string[] = [];
  const slideRelsList: { id: string; type: string; target: string }[][] = [];
  const notesXmls: (string | null)[] = [];

  for (let pageIdx = 0; pageIdx < visiblePages.length; pageIdx += 1) {
    const page = visiblePages[pageIdx];
    const pageW = Math.max(1, page.width || deckW);
    const pageH = Math.max(1, page.height || deckH);
    const ctx = buildPageContext({
      deckW,
      deckH,
      pageW,
      pageH,
      slideCx,
      slideCy,
      emuScale,
      pageIndex: pageIdx,
      totalPages: visiblePages.length,
      registerMedia,
      resolveImageAsset,
    });

    let shapeIdCounter = 2;
    const nextId = () => shapeIdCounter++;
    const shapeXmls: string[] = [];

    for (const layer of page.layers || []) {
      const cls = classifyPptxLayer(layer);
      if (cls.status === 'hidden') {
        stats.hidden += 1;
        continue;
      }

      if (cls.status === 'raster') {
        const fallback = input.rasterByLayerId?.get(layer.id);
        stats.raster += 1;
        bumpReason(cls.reason);
        if (fallback) {
          shapeXmls.push(emitRasterFallbackXml(fallback, layer, ctx, nextId()));
        }
        continue;
      }

      const alphaMul = layer.opacity != null ? clamp(Number(layer.opacity), 0, 1) : 1;

      if (layer.kind === 'text') {
        shapeXmls.push(buildTextShapeXml(layer, ctx, nextId()));
        stats.native += 1;
        continue;
      }

      if (layer.kind === 'rect' || layer.kind === 'circle') {
        const boxWPx = Math.max(1, layer.w * ctx.pageW);
        const boxHPx = Math.max(1, layer.h * ctx.pageH);
        let geomXml: string;
        if (layer.kind === 'circle') {
          geomXml = '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>';
        } else if (layer.borderRadius && layer.borderRadius > 0) {
          const minSide = Math.max(1, Math.min(boxWPx, boxHPx));
          const adj = clamp(Math.round((Number(layer.borderRadius) / (0.5 * minSide)) * 50000), 0, 50000);
          geomXml = `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`;
        } else {
          geomXml = '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
        }
        const lnXml = strokeXml(layer.strokeColor, layer.strokeWidth, ctx.styleScale, alphaMul);
        const effXml = layer.shadow ? defaultShapeShadowXml(ctx.styleScale) : '';
        shapeXmls.push(
          `<p:sp><p:nvSpPr>${cNvPr(nextId(), layer.name || layer.kind)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer.x, layer.y, layer.w, layer.h, ctx, { rotation: layer.rotation, flipX: layer.flipX, flipY: layer.flipY })}${geomXml}${fillXmlForLayer(layer, alphaMul)}${lnXml}${effXml}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`
        );
        stats.native += 1;
        continue;
      }

      if (layer.kind === 'line') {
        shapeXmls.push(buildLineXml(layer, ctx, nextId()));
        stats.native += 1;
        continue;
      }

      if (layer.kind === 'element' && layer.elementKind === 'path' && layer.path) {
        const geomXml = buildCustGeomXml(layer.path);
        if (!geomXml) {
          const fallback = input.rasterByLayerId?.get(layer.id);
          stats.raster += 1;
          bumpReason('empty svg path');
          if (fallback) shapeXmls.push(emitRasterFallbackXml(fallback, layer, ctx, nextId()));
          continue;
        }
        const lnXml = strokeXml(layer.strokeColor, layer.strokeWidth, ctx.styleScale, alphaMul);
        const effXml = layer.shadow ? defaultShapeShadowXml(ctx.styleScale) : '';
        shapeXmls.push(
          `<p:sp><p:nvSpPr>${cNvPr(nextId(), layer.name || 'Path')}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer.x, layer.y, layer.w, layer.h, ctx, { rotation: layer.rotation, flipX: layer.flipX, flipY: layer.flipY })}${geomXml}${fillXmlForLayer(layer, alphaMul)}${lnXml}${effXml}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`
        );
        stats.native += 1;
        continue;
      }

      if (layer.kind === 'table' && layer.table) {
        shapeXmls.push(buildTableXml(layer, layer.table, ctx, nextId()));
        stats.native += 1;
        stats.tables += 1;
        continue;
      }

      if (layer.kind === 'collage' && layer.collage) {
        const collageXmls = buildCollageXmls(layer, ctx, nextId);
        if (collageXmls) {
          shapeXmls.push(...collageXmls);
          stats.native += 1;
          stats.collages += 1;
          continue;
        }
        const fallback = input.rasterByLayerId?.get(layer.id);
        stats.raster += 1;
        bumpReason('collage image preload missing');
        if (fallback) shapeXmls.push(emitRasterFallbackXml(fallback, layer, ctx, nextId()));
        continue;
      }

      if (layer.kind === 'image') {
        const src = getSlotImageSrc(layer) || layer.imageDataUrl || '';
        if (!src && layer.slot) {
          const boxWPx = Math.max(1, layer.w * ctx.pageW);
          const boxHPx = Math.max(1, layer.h * ctx.pageH);
          const geom = imageMaskGeomXml(layer.imageMask, layer.borderRadius, boxWPx, boxHPx);
          const lnXml = strokeXml(layer.strokeColor || '#94a3b8', layer.strokeWidth || 2, ctx.styleScale, alphaMul, { dash: 'dashed' });
          shapeXmls.push(
            `<p:sp><p:nvSpPr>${cNvPr(nextId(), layer.name || 'Image Slot')}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer.x, layer.y, layer.w, layer.h, ctx, { rotation: layer.rotation, flipX: layer.flipX, flipY: layer.flipY })}${geom.xml}${solidFillXml(layer.color || '#1f2937', alphaMul)}${lnXml}</p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/><a:p/></p:txBody></p:sp>`
          );
          stats.native += 1;
          continue;
        }

        const asset = resolveImageAsset([`layer:${layer.id}`, layer.imageDataUrl, src]);
        if (asset) {
          const mergedAsset: PptxMediaAsset = {
            ...asset,
            naturalWidth: asset.naturalWidth || layer.naturalWidth,
            naturalHeight: asset.naturalHeight || layer.naturalHeight,
          };
          shapeXmls.push(
            buildImageShapeXml({
              id: nextId(),
              name: layer.name || 'Image',
              asset: mergedAsset,
              x: layer.x,
              y: layer.y,
              w: layer.w,
              h: layer.h,
              objectFit: layer.slot?.fit || layer.objectFit || 'cover',
              mask: layer.imageMask,
              borderRadius: layer.borderRadius,
              strokeColor: layer.strokeColor,
              strokeWidth: layer.strokeWidth,
              shadow: layer.shadow,
              opacity: layer.opacity,
              rotation: layer.rotation,
              flipX: layer.flipX,
              flipY: layer.flipY,
              ctx,
            })
          );
          stats.native += 1;
          stats.images += 1;
          continue;
        }

        const fallback = input.rasterByLayerId?.get(layer.id);
        stats.raster += 1;
        bumpReason('image bytes unavailable');
        if (fallback) shapeXmls.push(emitRasterFallbackXml(fallback, layer, ctx, nextId()));
        continue;
      }

      const fallback = input.rasterByLayerId?.get(layer.id);
      stats.raster += 1;
      bumpReason(`unmapped kind=${layer.kind}`);
      if (fallback) shapeXmls.push(emitRasterFallbackXml(fallback, layer, ctx, nextId()));
    }

    // Resolve image tokens to per-slide rIds.
    const rels: { id: string; type: string; target: string }[] = [
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
    ];
    let bodyXml = shapeXmls.join('');
    const tokenRe = /__IMG_(\d+)__/g;
    const tokenToRid = new Map<number, string>();
    let match: RegExpExecArray | null;
    while ((match = tokenRe.exec(bodyXml))) {
      const token = Number(match[1]);
      if (!tokenToRid.has(token)) {
        const rid = `rId${rels.length + 1}`;
        const part = media[token - 1];
        rels.push({ id: rid, type: 'image', target: `../media/${part.name}` });
        tokenToRid.set(token, rid);
      }
    }
    bodyXml = bodyXml.replace(/__IMG_(\d+)__/g, (_, t: string) => tokenToRid.get(Number(t)) || '');

    const hasPageNotes = Boolean(page.notes && String(page.notes).trim());
    if (hasPageNotes) {
      stats.notes += 1;
      const rid = `rId${rels.length + 1}`;
      rels.push({
        id: rid,
        type: 'notesSlide',
        target: `../notesSlides/notesSlide${pageIdx + 1}.xml`,
      });
      const paras = String(page.notes)
        .split('\n')
        .map(
          (line) =>
            `<a:p><a:r><a:rPr lang="en-US" sz="1200" dirty="0"><a:latin typeface="Calibri"/></a:rPr><a:t>${xmlEsc(line)}</a:t></a:r></a:p>`
        )
        .join('');
      notesXmls.push(
        `${XML_DECL}<p:notes ${NS_DECL}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`
      );
    } else {
      notesXmls.push(null);
    }

    slideXmls.push(
      `${XML_DECL}<p:sld ${NS_DECL}><p:cSld>${bgXml(page.background)}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${bodyXml}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
    );
    slideRelsList.push(rels);
  }

  const hasNotes = stats.notes > 0;
  const sldIds = visiblePages
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('');
  const presRels: string[] = [
    `<Relationship Id="rId1" Type="${NS_R}/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
    ...visiblePages.map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="${NS_R}/slide" Target="slides/slide${i + 1}.xml"/>`
    ),
  ];
  let nextRid = visiblePages.length + 2;
  const notesMasterRid = hasNotes ? `rId${nextRid++}` : null;
  if (notesMasterRid) {
    presRels.push(
      `<Relationship Id="${notesMasterRid}" Type="${NS_R}/notesMaster" Target="notesMasters/notesMaster1.xml"/>`
    );
  }
  const themeRid = `rId${nextRid}`;
  presRels.push(`<Relationship Id="${themeRid}" Type="${NS_R}/theme" Target="theme/theme1.xml"/>`);

  const presentationXml = `${XML_DECL}<p:presentation ${NS_DECL} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${notesMasterRid ? `<p:notesMasterIdLst><p:notesMasterId r:id="${notesMasterRid}"/></p:notesMasterIdLst>` : ''}<p:sldIdLst>${sldIds}</p:sldIdLst><p:sldSz cx="${slideCx}" cy="${slideCy}" type="custom"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;

  const relsXml = (list: readonly { id: string; type: string; target: string }[]) =>
    `${XML_DECL}<Relationships xmlns="${NS_REL}">${list
      .map((r) => `<Relationship Id="${r.id}" Type="${NS_R}/${r.type}" Target="${r.target}"/>`)
      .join('')}</Relationships>`;
  const rawRels = (inner: string) =>
    `${XML_DECL}<Relationships xmlns="${NS_REL}">${inner}</Relationships>`;

  const overrides = [
    'ppt/presentation.xml',
    'ppt/slideMasters/slideMaster1.xml',
    'ppt/slideLayouts/slideLayout1.xml',
    'ppt/theme/theme1.xml',
    ...visiblePages.map((_, i) => `ppt/slides/slide${i + 1}.xml`),
  ];
  if (hasNotes) {
    overrides.push('ppt/notesMasters/notesMaster1.xml');
    visiblePages.forEach((_, i) => {
      if (notesXmls[i]) overrides.push(`ppt/notesSlides/notesSlide${i + 1}.xml`);
    });
  }

  const defaultExts = new Set<string>(media.map((m) => m.ext));
  const defaultExtXml = [
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    defaultExts.has('png') ? '<Default Extension="png" ContentType="image/png"/>' : '',
    defaultExts.has('jpg') ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : '',
    defaultExts.has('gif') ? '<Default Extension="gif" ContentType="image/gif"/>' : '',
  ].join('');

  const contentTypes = `${XML_DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${defaultExtXml}${overrides
    .map((o) => {
      const ct = o.includes('theme')
        ? 'application/vnd.openxmlformats-officedocument.theme+xml'
        : o.includes('slideMaster')
          ? 'application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml'
          : o.includes('slideLayout')
            ? 'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml'
            : o.includes('notesMaster')
              ? 'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml'
              : o.includes('notesSlide')
                ? 'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml'
                : o.includes('presentation.xml')
                  ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml'
                  : 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml';
      return `<Override PartName="/${o}" ContentType="${ct}"/>`;
    })
    .join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;

  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [];
  const pushXml = (name: string, xml: string) => entries.push({ name, data: encoder.encode(xml) });

  pushXml('[Content_Types].xml', contentTypes);
  pushXml(
    '_rels/.rels',
    rawRels(
      `<Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${NS_R}/extended-properties" Target="docProps/app.xml"/>`
    )
  );
  pushXml(
    'docProps/core.xml',
    `${XML_DECL}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEsc(input.title || 'Pixelify Presentation')}</dc:title><dc:creator>${xmlEsc(input.author || 'Pixelify Studio')}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified></cp:coreProperties>`
  );
  pushXml(
    'docProps/app.xml',
    `${XML_DECL}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Pixelify Studio</Application><Slides>${visiblePages.length}</Slides></Properties>`
  );
  pushXml('ppt/presentation.xml', presentationXml);
  pushXml('ppt/_rels/presentation.xml.rels', rawRels(presRels.join('')));
  pushXml('ppt/theme/theme1.xml', THEME_XML);
  pushXml('ppt/slideMasters/slideMaster1.xml', buildSlideMasterXml());
  pushXml(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    relsXml([
      { id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' },
      { id: 'rId2', type: 'theme', target: '../theme/theme1.xml' },
    ])
  );
  pushXml('ppt/slideLayouts/slideLayout1.xml', SLIDE_LAYOUT_XML);
  pushXml(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    relsXml([{ id: 'rId1', type: 'slideMaster', target: '../slideMasters/slideMaster1.xml' }])
  );

  visiblePages.forEach((_, i) => {
    pushXml(`ppt/slides/slide${i + 1}.xml`, slideXmls[i]);
    pushXml(`ppt/slides/_rels/slide${i + 1}.xml.rels`, relsXml(slideRelsList[i]));
  });

  for (const m of media) {
    entries.push({ name: `ppt/media/${m.name}`, data: m.bytes });
  }

  if (hasNotes) {
    pushXml('ppt/notesMasters/notesMaster1.xml', NOTES_MASTER_XML);
    pushXml(
      'ppt/notesMasters/_rels/notesMaster1.xml.rels',
      relsXml([{ id: 'rId1', type: 'theme', target: '../theme/theme1.xml' }])
    );
    visiblePages.forEach((_, i) => {
      if (!notesXmls[i]) return;
      pushXml(`ppt/notesSlides/notesSlide${i + 1}.xml`, notesXmls[i]!);
      pushXml(
        `ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`,
        relsXml([
          { id: 'rId1', type: 'slide', target: `../slides/slide${i + 1}.xml` },
          { id: 'rId2', type: 'notesMaster', target: '../notesMasters/notesMaster1.xml' },
        ])
      );
    });
  }

  const bytes = await createZipArchive(entries, input.deflate);
  return {
    bytes,
    slideCount: visiblePages.length,
    stats,
    parts: entries.map((e) => e.name),
  };
}

export async function exportStudioPagesToNativePptxBlob(
  input: PptxDeckInput
): Promise<{ blob: Blob; slideCount: number; stats: PptxBuildStats }> {
  const { bytes, slideCount, stats } = await buildPptxArchive(input);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return {
    blob: new Blob([copy], { type: PPTX_MIME }),
    slideCount,
    stats,
  };
}
