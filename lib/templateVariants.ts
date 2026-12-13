// ─────────────────────────────────────────────────────────────
// Aurora / Ink template variants (Canvix+Doory port, Wave 1).
// Adapted from Canvix `src/lib/templates/variants.ts` (MIT,
// © 2026 Ashiq Hussain Mir — see THIRD_PARTY.md): every base
// template gets two deterministic computed variants instead of
// shipping extra template files:
//
//   · Aurora — colourway shift (hue rotation + sat/light tune)
//   · Ink    — typography swap (same-category font exchange)
//
// Pure transforms over StudioLayer[]: inputs are never mutated
// (callers may deep-freeze templates) and outputs are deep
// copies of every plain-data field, so bases and their Aurora/
// Ink siblings can coexist in one array and be edited in place
// independently (only inherently uncloneable values such as
// Blob pass by reference). Near-monochrome colours
// (saturation < 0.08 — whites, blacks, greys) are returned
// unchanged by Aurora, and non-hex values ('transparent', named
// colours) pass through untouched. Variants are computed at
// runtime; ids are suffixed here (`<id>-aurora` / `<id>-ink`)
// so consumers (Task 5 drawer assembly) only spread the result.
// ─────────────────────────────────────────────────────────────

import type { StudioLayer } from './studioTypes';
import type { TemplateField } from './templateFields';

// ── plain-data deep clone ─────────────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deep-copies arrays and plain objects recursively (with a
 * WeakMap so shared sub-objects stay shared within the copy
 * and cycles cannot overflow). Everything else — primitives,
 * Blob, Date, class instances, functions — passes by reference:
 * those are either immutable-enough or inherently uncloneable,
 * and StudioLayer's only such field is `blob` (lib/studioTypes).
 */
function clonePlainData<T>(value: T): T {
  const seen = new WeakMap<object, unknown>();
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      const cached = seen.get(v);
      if (cached) return cached;
      const copy: unknown[] = [];
      seen.set(v, copy);
      for (const item of v) copy.push(walk(item));
      return copy;
    }
    if (isPlainObject(v)) {
      const cached = seen.get(v);
      if (cached) return cached;
      const copy: Record<string, unknown> = {};
      seen.set(v, copy);
      for (const [key, val] of Object.entries(v)) copy[key] = walk(val);
      return copy;
    }
    return v;
  };
  return walk(value) as T;
}

// ── colour math (hex <-> HSL, ported from upstream) ──────────

function hexToRgb(hex: string): [number, number, number] | null {
  const h = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(h)) return null;
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const f = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const seg = Math.floor(h / 60) % 6;
  const table: [number, number, number][] = [
    [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x],
  ];
  const [r, g, b] = table[seg];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

// Upstream Aurora page tuning: bold hue rotation.
const AURORA_HUE_SHIFT = 150;
const AURORA_SAT_MUL = 1.12;
const AURORA_LIGHT_PUSH = 0.05;
const NEAR_NEUTRAL_SATURATION = 0.08;

/**
 * Shifts one RGB colour. Near-neutral colours (whites/blacks/greys)
 * are returned unchanged so ink-on-paper templates keep their
 * monochrome anchors — per the Task 4 brief this is exact, not
 * the upstream "barely move" lightness nudge.
 */
function shiftRgb(r: number, g: number, b: number): [number, number, number] {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (s < NEAR_NEUTRAL_SATURATION) return [r, g, b];
  const s2 = Math.max(0.15, Math.min(0.95, s * AURORA_SAT_MUL));
  const l2 = Math.max(0.12, Math.min(0.92, l + AURORA_LIGHT_PUSH * (l > 0.5 ? -1 : 1) * 0.5 + AURORA_LIGHT_PUSH * 0.5));
  return hslToRgb(h + AURORA_HUE_SHIFT, s2, l2);
}

/** Recolours a single hex token; 8-digit tokens keep their alpha suffix. */
function recolorHexToken(token: string): string {
  const alpha = /^[0-9a-fA-F]{8}$/.test(token.slice(1)) ? token.slice(7) : '';
  const rgb = hexToRgb(alpha ? token.slice(0, 7) : token);
  if (!rgb) return token;
  const shifted = shiftRgb(...rgb);
  if (shifted[0] === rgb[0] && shifted[1] === rgb[1] && shifted[2] === rgb[2]) return token;
  return rgbToHex(...shifted) + alpha;
}

const HEX_TOKEN_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
const RGB_TOKEN_RE = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)/g;

/**
 * Recolours every colour token inside a CSS colour string
 * (gradient stops, text-shadow, template backgrounds…). Plain
 * hex values and non-colour strings pass through the same path:
 * a bare '#RRGGBB' is one token; 'transparent'/named colours
 * simply contain no tokens and are returned verbatim.
 */
function recolorCss(value: string): string {
  const rgbShifted = value.replace(RGB_TOKEN_RE, (token, r: string, g: string, b: string, a: string | undefined) => {
    const rgb: [number, number, number] = [Number(r), Number(g), Number(b)];
    const shifted = shiftRgb(...rgb);
    if (shifted[0] === rgb[0] && shifted[1] === rgb[1] && shifted[2] === rgb[2]) return token;
    return a !== undefined
      ? `rgba(${Math.round(shifted[0])}, ${Math.round(shifted[1])}, ${Math.round(shifted[2])}, ${a})`
      : `rgb(${Math.round(shifted[0])}, ${Math.round(shifted[1])}, ${Math.round(shifted[2])})`;
  });
  return rgbShifted.replace(HEX_TOKEN_RE, recolorHexToken);
}

// ── Aurora: layer transform ───────────────────────────────────

function auroraLayer(layer: StudioLayer): StudioLayer {
  // Clone first: every plain-data field (specs, table geometry,
  // icon records…) becomes variant-owned before we recolour.
  const out = clonePlainData(layer);
  if (typeof out.color === 'string') out.color = recolorCss(out.color);
  if (typeof out.gradientFill === 'string') out.gradientFill = recolorCss(out.gradientFill);
  if (typeof out.strokeColor === 'string') out.strokeColor = recolorCss(out.strokeColor);
  if (typeof out.bgPill === 'string') out.bgPill = recolorCss(out.bgPill);
  if (typeof out.textShadow === 'string') out.textShadow = recolorCss(out.textShadow);
  if (typeof out.depthColor === 'string') out.depthColor = recolorCss(out.depthColor);

  if (out.table) {
    out.table.borderColor = recolorCss(out.table.borderColor);
    out.table.defaultBgColor = recolorCss(out.table.defaultBgColor);
    for (const cell of Object.values(out.table.cells)) {
      if (typeof cell.bgColor === 'string') cell.bgColor = recolorCss(cell.bgColor);
      if (typeof cell.textColor === 'string') cell.textColor = recolorCss(cell.textColor);
    }
  }

  // Keys are the shape's source palette (renderer matches against
  // them); only the replacement values are recolourable.
  if (out.shapeSpec?.colorReplacements) {
    for (const [source, replacement] of Object.entries(out.shapeSpec.colorReplacements)) {
      out.shapeSpec.colorReplacements[source] = recolorCss(replacement);
    }
  }

  if (out.chart) out.chart.palette = out.chart.palette.map(recolorCss);
  if (out.animatedIcon?.secondaryColor) {
    out.animatedIcon.secondaryColor = recolorCss(out.animatedIcon.secondaryColor);
  }
  if (out.studioIcon) {
    const o = out.studioIcon.options;
    o.fg = recolorCss(o.fg);
    o.gradientFrom = recolorCss(o.gradientFrom);
    o.gradientTo = recolorCss(o.gradientTo);
    o.backgroundColor = recolorCss(o.backgroundColor);
    o.shadowColor = recolorCss(o.shadowColor);
  }
  return out;
}

/** Aurora colourway over a layer list. Pure: inputs never mutated. */
export function applyAuroraVariant(layers: StudioLayer[]): StudioLayer[] {
  return layers.map(auroraLayer);
}

// ── Ink: typography swap ──────────────────────────────────────

/**
 * Curated same-category exchanges for the Ink variant, adapted
 * from the upstream FONT_SWAP table but restricted to families
 * bundled in Pixelify's FONT_FAMILIES catalog (components/
 * bgremove/DesignAssets.ts) so swapped layers always resolve.
 */
export const DEFAULT_INK_FONT_MAP: Record<string, string> = {
  // sans
  Inter: 'Manrope', Manrope: 'DM Sans', 'DM Sans': 'Outfit', Outfit: 'DM Sans',
  Poppins: 'Montserrat', Montserrat: 'Poppins', 'Space Grotesk': 'Syne', Syne: 'Space Grotesk',
  'Work Sans': 'Lexend', Lexend: 'Work Sans', 'Plus Jakarta Sans': 'Inter',
  // serif
  'Playfair Display': 'Cormorant Garamond', 'Cormorant Garamond': 'Source Serif 4',
  'Source Serif 4': 'Lora', Lora: 'Merriweather', Merriweather: 'Lora',
  'DM Serif Display': 'Playfair Display', Cinzel: 'Cormorant Garamond',
  // display
  'Bebas Neue': 'Anton', Anton: 'Bebas Neue', Righteous: 'Bungee', Bungee: 'Impact',
  Impact: 'Russo One', 'Russo One': 'Orbitron', Orbitron: 'Russo One',
  // script
  Pacifico: 'Dancing Script', 'Dancing Script': 'Pacifico', Caveat: 'Satisfy', Satisfy: 'Caveat',
  // mono
  'JetBrains Mono': 'Fira Code', 'Fira Code': 'Space Mono', 'Space Mono': 'JetBrains Mono',
  'Courier New': 'JetBrains Mono',
};

function inkLayer(layer: StudioLayer, fontMap: Record<string, string>): StudioLayer {
  // Clone first (see auroraLayer): even layers/cells whose fonts
  // are not swapped must not share plain-data structure with the
  // input, or editing the variant would corrupt the base.
  const out = clonePlainData(layer);
  if (out.fontFamily) {
    const swapped = fontMap[out.fontFamily];
    if (swapped && swapped !== out.fontFamily) out.fontFamily = swapped;
  }
  if (out.table) {
    for (const cell of Object.values(out.table.cells)) {
      if (!cell.fontFamily) continue;
      const swapped = fontMap[cell.fontFamily];
      if (swapped && swapped !== cell.fontFamily) cell.fontFamily = swapped;
    }
  }
  return out;
}

/**
 * Ink typography swap over a layer list: `fontFamily` (and table
 * cell fonts) are exchanged only when present in `fontMap`.
 * Pure: inputs never mutated; outputs are deep plain-data
 * copies, never reference-identical to inputs.
 */
export function applyInkVariant(layers: StudioLayer[], fontMap: Record<string, string>): StudioLayer[] {
  return layers.map((layer) => inkLayer(layer, fontMap));
}

// ── Template-level variants ───────────────────────────────────

/**
 * Structural shape `withTemplateVariants` needs. Layers accept
 * template drafts without ids (`Omit<StudioLayer, 'id'>`), which
 * is how StudioTemplateDefinition layers are stored; the layer
 * transforms clone-and-copy so absence of `id` (and extra fields
 * like `fontSizeScale`) is preserved. Optional colour/font
 * fields are transformed only when present, so minimal
 * `{ id, layers }` templates work too.
 */
export interface VariantTemplateSource {
  id: string;
  layers: Array<Omit<StudioLayer, 'id'> & { id?: string }>;
  title?: string;
  bg?: string;
  accent?: string;
  ink?: string;
  palette?: string[];
  headlineFont?: string;
  fontDependencies?: string[];
  additionalPages?: Array<{
    layers: Array<Omit<StudioLayer, 'id'> & { id?: string }>;
    background?: string;
  }>;
  /** Smart-field metadata; variants clone it verbatim with the template. */
  fields?: TemplateField[];
}

function auroraTemplate<T extends VariantTemplateSource>(base: T): T {
  // Deep-clone the whole template (tags/platforms/assetSources/
  // palette/fontDependencies/docContent…) so no plain-data
  // structure is shared with the base; transformed fields are
  // overwritten below (layer transforms clone layers again —
  // deliberate simplicity over micro-optimising module load).
  const next = clonePlainData(base) as unknown as Record<string, unknown>;
  next.id = `${base.id}-aurora`;
  if (base.title) next.title = `${base.title} · Aurora`;
  next.layers = applyAuroraVariant(base.layers as unknown as StudioLayer[]);
  if (typeof base.bg === 'string') next.bg = recolorCss(base.bg);
  if (typeof base.accent === 'string') next.accent = recolorCss(base.accent);
  if (typeof base.ink === 'string') next.ink = recolorCss(base.ink);
  if (Array.isArray(base.palette)) next.palette = base.palette.map(recolorCss);
  if (Array.isArray(base.additionalPages)) {
    next.additionalPages = base.additionalPages.map((page) => ({
      ...page,
      background: typeof page.background === 'string' ? recolorCss(page.background) : page.background,
      layers: applyAuroraVariant(page.layers as unknown as StudioLayer[]),
    }));
  }
  return next as unknown as T;
}

function inkTemplate<T extends VariantTemplateSource>(base: T): T {
  // Deep-clone first, same independence rationale as aurora.
  const next = clonePlainData(base) as unknown as Record<string, unknown>;
  next.id = `${base.id}-ink`;
  if (base.title) next.title = `${base.title} · Ink`;
  next.layers = applyInkVariant(base.layers as unknown as StudioLayer[], DEFAULT_INK_FONT_MAP);
  if (typeof base.headlineFont === 'string') {
    next.headlineFont = DEFAULT_INK_FONT_MAP[base.headlineFont] ?? base.headlineFont;
  }
  if (Array.isArray(base.fontDependencies)) {
    const swapped = base.fontDependencies.map((f) => DEFAULT_INK_FONT_MAP[f] ?? f);
    next.fontDependencies = [...new Set(swapped)];
  }
  if (Array.isArray(base.additionalPages)) {
    next.additionalPages = base.additionalPages.map((page) => ({
      ...page,
      layers: applyInkVariant(page.layers as unknown as StudioLayer[], DEFAULT_INK_FONT_MAP),
    }));
  }
  return next as unknown as T;
}

/**
 * Every base template × 2 computed variants (no extra files
 * shipped). This helper owns id suffixing per controller
 * ruling R1: clones carry `<id>-aurora` / `<id>-ink`, so Task 5
 * assembly only spreads the result alongside the bases.
 * Pure: base templates are never mutated.
 */
export function withTemplateVariants<T extends VariantTemplateSource>(templates: readonly T[]): T[] {
  const out: T[] = [];
  for (const base of templates) {
    out.push(auroraTemplate(base), inkTemplate(base));
  }
  return out;
}
