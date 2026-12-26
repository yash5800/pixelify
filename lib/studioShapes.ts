import blobshape from 'blobshape';
import { namespaceSvgIds, svgToDataUri } from '../components/icons/icon-utils';
import { fetchAssetWithFallback } from './studioAssetsCdn';
import type { StudioShapeSource, StudioShapeSpec } from './studioTypes';

export type ShapePackKey =
  | 'coolshapes'
  | 'shaape-normal'
  | 'shaape-gradient'
  | 'shaape-grainy'
  | 'contentshapes'
  | 'svgshapes'
  | 'blobs';

export interface StudioShapeCatalogItem {
  id: string;
  source: Exclude<StudioShapeSource, 'basic' | 'illustration'>;
  category: string;
  label: string;
  viewBox: string;
  packKey: ShapePackKey;
  coolshapeType?: string;
  coolshapeIndex?: number;
  hasNoise?: boolean;
  shaapeBaseName?: string;
  monochrome?: boolean;
}

export const SHAPE_SOURCE_FILTERS: {
  id: 'all' | Exclude<StudioShapeSource, 'illustration'>;
  label: string;
  tagline: string;
  license: string;
}[] = [
  {
    id: 'all',
    label: 'All',
    tagline: 'Browse editable vector shapes from every library.',
    license: 'MIT / Open Source',
  },
  {
    id: 'coolshapes',
    label: 'Coolshapes',
    tagline: '100+ Abstract shapes with cool grainy gradient.',
    license: 'MIT · coolshapes-react',
  },
  {
    id: 'shaape',
    label: 'Shaape',
    tagline: 'Abstract shapes with normal, gradient & grainy styles.',
    license: 'Free · shaape.co',
  },
  {
    id: 'contentshapes',
    label: 'ContentShapes',
    tagline: 'Minimal geometric vector blocks & symbols.',
    license: 'Open Source',
  },
  {
    id: 'svgshapes',
    label: 'SVGShapes',
    tagline: 'Designer abstract & organic gradient vector shapes.',
    license: 'MIT · anup-a/svg.shapes',
  },
  {
    id: 'blobs',
    label: 'Blobs',
    tagline: 'Procedural organic SVG blob shapes.',
    license: 'MIT · blobshape',
  },
  {
    id: 'basic',
    label: 'Basic',
    tagline: 'Core geometric shapes & quick primitives.',
    license: 'Built-in',
  },
];

let manifestPromise: Promise<StudioShapeCatalogItem[]> | null = null;
const packPromises = new Map<ShapePackKey, Promise<Record<string, string>>>();
const packCache = new Map<ShapePackKey, Record<string, string>>();

export async function loadShapeManifest(): Promise<StudioShapeCatalogItem[]> {
  if (!manifestPromise) {
    manifestPromise = fetchAssetWithFallback('shapes-packs/manifest.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load shape manifest (${res.status})`);
        return res.json() as Promise<StudioShapeCatalogItem[]>;
      })
      .catch((err) => {
        manifestPromise = null;
        throw err;
      });
  }
  return manifestPromise;
}

export async function loadShapePack(packKey: ShapePackKey): Promise<Record<string, string>> {
  const cached = packCache.get(packKey);
  if (cached) return cached;
  let promise = packPromises.get(packKey);
  if (!promise) {
    promise = fetchAssetWithFallback(`shapes-packs/pack-${packKey}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load ${packKey} pack (${res.status})`);
        return res.json() as Promise<Record<string, string>>;
      })
      .then((data) => {
        packCache.set(packKey, data);
        return data;
      })
      .catch((err) => {
        packPromises.delete(packKey);
        throw err;
      });
    packPromises.set(packKey, promise);
  }
  return promise;
}

export function getCachedShapePack(packKey: ShapePackKey): Record<string, string> | null {
  return packCache.get(packKey) || null;
}

const RANDOM_BLOB_GRADIENTS: [string, string][] = [
  ['#0099ff', '#6a4cf5'],
  ['#d44df0', '#6a4cf5'],
  ['#ff5577', '#ff7a3d'],
  ['#22c55e', '#0099ff'],
  ['#f59e0b', '#ff5577'],
  ['#38bdf8', '#8b5cf6'],
];

export function generateRandomBlobShape(): {
  id: string;
  label: string;
  svgMarkup: string;
  viewBox: string;
} {
  const edges = 5 + Math.floor(Math.random() * 5);
  const growth = 4 + Math.floor(Math.random() * 4);
  const { path, seedValue } = blobshape({ size: 200, growth, edges });
  const [c1, c2] = RANDOM_BLOB_GRADIENTS[seedValue % RANDOM_BLOB_GRADIENTS.length];
  const gradId = `blob_rand_${seedValue}`;
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none"><defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><path d="${path}" fill="url(#${gradId})"/></svg>`;
  return {
    id: `blob-rand-${seedValue}`,
    label: `Blob #${seedValue}`,
    svgMarkup,
    viewBox: '0 0 200 200',
  };
}

function parseViewBoxCoords(viewBox: string): [number, number, number, number] {
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
    return [parts[0], parts[1], parts[2], parts[3]];
  }
  return [0, 0, 200, 200];
}

function parseCssGradientStops(gradientCss: string): { angleDeg: number; stops: { color: string; offset: string }[] } | null {
  const inner = /linear-gradient\((.+)\)/i.exec(gradientCss.trim());
  if (!inner) return null;
  const tokens = inner[1].split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
  if (tokens.length < 2) return null;

  let angleDeg = 135;
  let colorTokens = tokens;
  const angleMatch = /^(-?\d+(?:\.\d+)?)deg$/i.exec(tokens[0]);
  if (angleMatch) {
    angleDeg = Number(angleMatch[1]);
    colorTokens = tokens.slice(1);
  }
  if (colorTokens.length < 2) return null;

  const stops = colorTokens.map((tok, idx) => {
    const m = /^(.+?)\s+(\d+(?:\.\d+)?%)$/.exec(tok);
    if (m) return { color: m[1].trim(), offset: m[2] };
    const pct = Math.round((idx / Math.max(1, colorTokens.length - 1)) * 100);
    return { color: tok, offset: `${pct}%` };
  });

  return { angleDeg, stops };
}

function findBalancedTagRange(markup: string, startIdx: number, tagName: string): { openEnd: number; closeStart: number; closeEnd: number } | null {
  const openEnd = markup.indexOf('>', startIdx);
  if (openEnd === -1) return null;
  const openRe = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
  const closeRe = new RegExp(`</${tagName}>`, 'gi');
  let depth = 1;
  let cursor = openEnd + 1;

  while (depth > 0 && cursor < markup.length) {
    openRe.lastIndex = cursor;
    closeRe.lastIndex = cursor;
    const nextOpen = openRe.exec(markup);
    const nextClose = closeRe.exec(markup);
    if (!nextClose) return null;
    if (nextOpen && nextOpen.index < nextClose.index) {
      if (!nextOpen[0].endsWith('/>')) depth += 1;
      cursor = nextOpen.index + nextOpen[0].length;
    } else {
      depth -= 1;
      if (depth === 0) {
        return {
          openEnd,
          closeStart: nextClose.index,
          closeEnd: nextClose.index + nextClose[0].length,
        };
      }
      cursor = nextClose.index + nextClose[0].length;
    }
  }
  return null;
}

function stripCoolshapesNoise(markup: string): string {
  let out = markup;
  const noiseGIdx = out.search(/<g\b[^>]*mix-blend-mode\s*:\s*overlay[^>]*>/i);
  if (noiseGIdx !== -1) {
    const range = findBalancedTagRange(out, noiseGIdx, 'g');
    if (range) {
      out = out.slice(0, noiseGIdx) + out.slice(range.closeEnd);
    }
  }
  out = out.replace(/<defs>\s*<filter\s+id="cs_noise_[^"]*"[\s\S]*?<\/filter>\s*<\/defs>/gi, '');
  out = out.replace(/<filter\s+id="cs_noise_[^"]*"[\s\S]*?<\/filter>/gi, '');
  return out;
}

function recolorNonMaskedSvg(markup: string, fillValue: string): string {
  // Preserve <defs>...</defs> and <mask>...</mask> blocks untouched while recoloring visible shapes
  const preserved: string[] = [];
  let maskedOut = markup.replace(/<(defs|mask)\b[\s\S]*?<\/\1>/gi, (block) => {
    const token = `__PF_PRESERVED_${preserved.length}__`;
    preserved.push(block);
    return token;
  });

  maskedOut = maskedOut.replaceAll('currentColor', fillValue);

  // Recolor shape tags outside preserved blocks
  maskedOut = maskedOut.replace(
    /<(path|circle|rect|ellipse|polygon|polyline)\b([^>]*?)(\/?)>/gi,
    (full, tag: string, attrs: string, selfClose: string) => {
      if (/\bfill="(none|transparent)"/i.test(attrs)) return full;
      if (/\bfill="[^"]*"/i.test(attrs)) {
        const updatedAttrs = attrs.replace(/\bfill="[^"]*"/i, `fill="${fillValue}"`);
        return `<${tag}${updatedAttrs}${selfClose}>`;
      }
      return `<${tag}${attrs} fill="${fillValue}"${selfClose}>`;
    }
  );

  // Restore preserved blocks
  preserved.forEach((block, i) => {
    maskedOut = maskedOut.replace(`__PF_PRESERVED_${i}__`, block);
  });

  return maskedOut;
}

function applyStrokeToNonMaskedSvg(markup: string, strokeColor: string, strokeWidth: number): string {
  const preserved: string[] = [];
  let maskedOut = markup.replace(/<(defs|mask)\b[\s\S]*?<\/\1>/gi, (block) => {
    const token = `__PF_PRESERVED_${preserved.length}__`;
    preserved.push(block);
    return token;
  });

  maskedOut = maskedOut.replace(
    /<(path|circle|rect|ellipse|polygon|polyline)\b([^>]*?)(\/?)>/gi,
    (_full, tag: string, attrs: string, selfClose: string) => {
      let nextAttrs = attrs
        .replace(/\s*\bstroke="[^"]*"/gi, '')
        .replace(/\s*\bstroke-width="[^"]*"/gi, '')
        .replace(/\s*\bstroke-linejoin="[^"]*"/gi, '');
      nextAttrs += ` stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round"`;
      return `<${tag}${nextAttrs}${selfClose}>`;
    }
  );

  preserved.forEach((block, i) => {
    maskedOut = maskedOut.replace(`__PF_PRESERVED_${i}__`, block);
  });
  return maskedOut;
}

export interface BuildShapeMarkupOptions {
  color?: string;
  gradientFill?: string;
  strokeColor?: string;
  strokeWidth?: number;
  widthPx?: number;
}

/** Normalize any CSS/SVG color (#rgb, #rrggbb, rgb(...), black/white) into lowercase #rrggbb. */
export function normalizeSvgColor(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (!s || s === 'none' || s === 'transparent' || s === 'currentcolor' || s.startsWith('url(')) {
    return null;
  }
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{8}$/.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  if (s === 'black') return '#000000';
  if (s === 'white') return '#ffffff';
  const rgbMatch = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
  if (rgbMatch) {
    const hex = [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('');
    return `#${hex}`;
  }
  return null;
}

/** Extract up to `maxColors` unique visible fill/stroke/stop colors from an SVG markup string. */
export function extractSvgPaletteColors(svgMarkup: string, maxColors = 8): string[] {
  const counts = new Map<string, number>();
  const addRaw = (raw: string) => {
    const norm = normalizeSvgColor(raw);
    if (!norm) return;
    counts.set(norm, (counts.get(norm) || 0) + 1);
  };

  for (const m of svgMarkup.matchAll(/\b(?:fill|stroke|stop-color)\s*=\s*["']([^"']+)["']/gi)) {
    addRaw(m[1]);
  }
  for (const m of svgMarkup.matchAll(/\b(?:fill|stroke|stop-color)\s*:\s*([^;}"']+)/gi)) {
    addRaw(m[1]);
  }

  return Array.from(counts.keys()).slice(0, maxColors);
}

/** Replace specific palette colors selectively inside an SVG without flattening the whole artwork. */
export function applySvgColorReplacements(
  svgMarkup: string,
  replacements: Record<string, string>
): string {
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(replacements)) {
    const nk = normalizeSvgColor(k);
    if (nk && v) map.set(nk, v);
  }
  if (map.size === 0) return svgMarkup;

  let out = svgMarkup.replace(
    /\b(fill|stroke|stop-color)\s*=\s*(["'])([^"']+)\2/gi,
    (full, attr: string, quote: string, val: string) => {
      const norm = normalizeSvgColor(val);
      if (!norm) return full;
      const rep = map.get(norm);
      return rep ? `${attr}=${quote}${rep}${quote}` : full;
    }
  );

  out = out.replace(
    /\b(fill|stroke|stop-color)\s*:\s*([^;}"']+)/gi,
    (full, prop: string, val: string) => {
      const norm = normalizeSvgColor(val);
      if (!norm) return full;
      const rep = map.get(norm);
      return rep ? `${prop}:${rep}` : full;
    }
  );

  return out;
}

/**
 * Build standalone, ID-namespaced SVG markup for any `vector-shape` layer.
 * Supports original multi-tone/grainy gradients, solid color overrides,
 * linear gradient overrides, Coolshapes noise toggles, and vector borders.
 */
export function buildStudioShapeMarkup(
  spec: StudioShapeSpec,
  options: BuildShapeMarkupOptions,
  idPrefix: string
): string {
  let markup = spec.svgMarkup || '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"></svg>';
  const [vbX, vbY, vbW, vbH] = parseViewBoxCoords(spec.viewBox || '0 0 200 200');

  if (spec.source === 'coolshapes' && spec.noise === false) {
    markup = stripCoolshapesNoise(markup);
  }

  if (spec.colorMode === 'original' && spec.colorReplacements && Object.keys(spec.colorReplacements).length > 0) {
    markup = applySvgColorReplacements(markup, spec.colorReplacements);
  }

  const wantsCustomFill = spec.colorMode === 'solid' || spec.colorMode === 'gradient';
  let customDefs = '';
  let fillValue = options.color || '#0099ff';

  if (spec.colorMode === 'gradient' && options.gradientFill) {
    const parsed = parseCssGradientStops(options.gradientFill);
    if (parsed) {
      const rad = ((parsed.angleDeg - 90) * Math.PI) / 180;
      const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
      const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
      const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
      const y2 = (50 + Math.sin(rad) * 50).toFixed(1);
      const stopsXml = parsed.stops
        .map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`)
        .join('');
      customDefs = `<defs><linearGradient id="pf_shape_custom_grad" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopsXml}</linearGradient></defs>`;
      fillValue = 'url(#pf_shape_custom_grad)';
    }
  }

  const hasAlphaMask = /<mask\b/i.test(markup);

  if (wantsCustomFill) {
    if (hasAlphaMask) {
      // Find the masked fill <g mask="url(#...)"> (excluding the noise overlay <g style="mix-blend-mode:overlay"...>)
      const maskGMatch = /<g\b[^>]*\bmask="url\(#([^"]+)\)"[^>]*>/gi;
      let match: RegExpExecArray | null;
      while ((match = maskGMatch.exec(markup)) !== null) {
        if (/mix-blend-mode\s*:\s*overlay/i.test(match[0])) continue;
        const range = findBalancedTagRange(markup, match.index, 'g');
        if (range) {
          const rect = `<rect x="${vbX - 20}" y="${vbY - 20}" width="${vbW + 40}" height="${vbH + 40}" fill="${fillValue}"/>`;
          markup = markup.slice(0, range.openEnd + 1) + rect + markup.slice(range.closeStart);
          break;
        }
      }
    } else {
      markup = recolorNonMaskedSvg(markup, fillValue);
    }
  } else if (markup.includes('currentColor')) {
    markup = markup.replaceAll('currentColor', fillValue);
  }

  if (customDefs) {
    markup = markup.replace(/(<svg\b[^>]*>)/i, `$1${customDefs}`);
  }

  if (options.strokeWidth && options.strokeWidth > 0) {
    const strokeColor = options.strokeColor || '#ffffff';
    const scaledStroke = Number(
      ((options.strokeWidth * vbW) / Math.max(40, options.widthPx || vbW)).toFixed(2)
    );
    if (hasAlphaMask) {
      const maskMatch = /<mask\b[^>]*>([\s\S]*?)<\/mask>/i.exec(markup);
      if (maskMatch) {
        const outlineShapes = maskMatch[1].replace(
          /<(path|circle|rect|ellipse|polygon|polyline)\b([^>]*?)(\/?)>/gi,
          (_f, tag: string, attrs: string, selfClose: string) => {
            const cleanAttrs = attrs
              .replace(/\s*\bfill="[^"]*"/gi, '')
              .replace(/\s*\bstroke="[^"]*"/gi, '')
              .replace(/\s*\bstroke-width="[^"]*"/gi, '');
            return `<${tag}${cleanAttrs} fill="none" stroke="${strokeColor}" stroke-width="${scaledStroke}" stroke-linejoin="round"${selfClose}>`;
          }
        );
        markup = markup.replace(/<\/svg>\s*$/i, `<g>${outlineShapes}</g></svg>`);
      }
    } else {
      markup = applyStrokeToNonMaskedSvg(markup, strokeColor, scaledStroke);
    }
  }

  // Ensure root <svg> scales to container via preserveAspectRatio="xMidYMid meet"
  if (!/\bpreserveAspectRatio="/i.test(markup)) {
    markup = markup.replace(/<svg\b/i, '<svg preserveAspectRatio="xMidYMid meet"');
  }

  return namespaceSvgIds(markup, idPrefix);
}

export function buildStudioShapeDataUri(
  spec: StudioShapeSpec,
  options: BuildShapeMarkupOptions,
  idPrefix: string
): string {
  return svgToDataUri(buildStudioShapeMarkup(spec, options, idPrefix));
}

export function placeStudioShapeMarkup(
  markup: string,
  x: number,
  y: number,
  width: number,
  height: number
): string {
  const cleaned = markup.replace(
    /^<svg([^>]*?)>/i,
    (_match, attrs: string) => {
      const stripped = attrs
        .replace(/\s+\b(?:x|y|width|height)="[^"]*"/gi, '')
        .replace(/\s+\bpreserveAspectRatio="[^"]*"/gi, '');
      return `<svg${stripped} x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet">`;
    }
  );
  return cleaned;
}
