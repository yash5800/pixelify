// Canvix -> Pixelify template converter (Wave 0 spike + Wave 1 full run).
//
// Consumes Canvix `TemplateDef` / `PageData` / element union (MIT, © 2026 Ashiq
// Hussain Mir — see docs/audits/canvix-doory-port-wave0.md and
// Real_Assests/templates/canvix-source/LICENSE.canvix) and produces
// Pixelify `StudioLayer` / `StudioTemplateDefinition` shapes.
// Run as a CLI (`node scripts/convert-canvix-templates.mjs`) it loads the
// vendored collections in Real_Assests/templates/canvix-source/ and
// regenerates Real_Assests/templates/convertedCanvixTemplates.ts
// deterministically (see loadCanvixBaseTemplates / renderConvertedCanvixTemplates).
//
// Coordinate rule (spike decision, task-2 brief): Canvix absolute px are
// normalized against the SOURCE page size (page.width/height, else the
// canvas argument): x = xPx/sourceWidth etc. Font sizes and px-denominated
// fields (strokeWidth, borderRadius, letterSpacing) stay absolute px scaled
// by fontScale = outputWidth/sourceWidth. When output == source size (the
// normal template case) fontScale is 1 and sizes pass through unchanged.
//
// Element mapping at spike scope:
//   text -> text; rect -> rect; ellipse -> circle;
//   triangle/star/polygon/path -> element+path (24x24 box);
//   line -> line; stroke -> element+stroke; image -> image;
//   sticker(emoji) -> text; sticker(svg) -> element+image data URI;
//   group -> children flattened to page coords, sharing groupId.
// Degraded to a flagged placeholder (never throws): table, frame, chart,
// embed, audio, video, plugin, and any unknown type. Degraded types are
// reported once each, in first-seen order, in `degraded`.
//
// Rotation pivots differ between renderers: Canvix rotates most elements
// around their top-left (x,y) (ellipse/star/polygon around their center),
// Pixelify always around the box center. Top-left-pivot elements get a
// compensating x/y shift so the rendered geometry matches (see
// compensatedBox). Group rotation is not compensated at spike scope
// (children keep page coords; shipped Canvix templates use no groups).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));

// Known-font list is generated from Pixelify's catalog source
// (FONT_FAMILIES in components/bgremove/DesignAssets.ts) instead of a
// hardcoded copy: extract the `id:` values from that array literal. This
// keeps the converter runnable as plain `node scripts/...` (no TS import
// hooks needed — DesignAssets pulls in React-adjacent modules) while
// staying in lockstep with the catalog; the test suite cross-checks the
// extracted ids against a real FONT_FAMILIES import.
function loadPixelifyFontFamilies() {
  const sourcePath = resolve(SCRIPT_DIR, '../components/bgremove/DesignAssets.ts');
  const source = readFileSync(sourcePath, 'utf8');
  const start = source.indexOf('export const FONT_FAMILIES');
  const end = start >= 0 ? source.indexOf('\n];', start) : -1;
  if (start < 0 || end < 0) {
    throw new Error(`FONT_FAMILIES array not found in ${sourcePath}`);
  }
  const ids = [...source.slice(start, end).matchAll(/^\s*\{\s*id:\s*'([^']+)'/gm)].map((m) => m[1]);
  if (!ids.length) throw new Error(`No FONT_FAMILIES ids extracted from ${sourcePath}`);
  return ids;
}

export const PIXELIFY_FONT_FAMILIES = loadPixelifyFontFamilies();
const PIXELIFY_FONT_IDS = new Set(PIXELIFY_FONT_FAMILIES);

// Deterministic substitutions for families used by converted templates
// that Pixelify's catalog does not carry. Task 21e (Wave 5) moved the
// entire former substitution set (DM Mono, Archivo, Fraunces, ...) into
// FONT_FAMILIES as data-only OFL entries, so this map is now empty and
// resolveFontFamily passes those families through verbatim; entries
// here are only for future non-catalog families.
export const FONT_SUBSTITUTIONS = {};

export function resolveFontFamily(name) {
  const family = typeof name === 'string' ? name.trim() : '';
  if (!family) return 'Inter';
  if (PIXELIFY_FONT_IDS.has(family)) return family;
  if (FONT_SUBSTITUTIONS[family]) return FONT_SUBSTITUTIONS[family];
  // Unknown family: fall back by class keywords in the name.
  if (/mono/i.test(family)) return 'JetBrains Mono';
  if (/script|vibes|hand|calligraph|flower|comic/i.test(family)) return 'Caveat';
  if (/serif|garamond|bodoni|prata|georgia|times/i.test(family)) return 'Playfair Display';
  if (/black|fatface|display|luckiest|titan/i.test(family)) return 'Anton';
  return 'Inter';
}

export const CANVIX_DEGRADED_TYPES = ['table', 'frame', 'chart', 'embed', 'audio', 'video', 'plugin'];

// Canvix graphic paths (100x100 box) for the `gr()` collection helper,
// MIT data from Canvix `GRAPHICS` in editor-utils.ts (see THIRD_PARTY.md).
// Only the path strings are embedded here so the converter can load the
// vendored collections without vendoring Canvix's editor code.
const CANVIX_GRAPHICS_PATHS = {
  "heart": "M50 88 C22 66 4 48 4 28 C4 12 17 2 31 2 C40 2 47 7 50 13 C53 7 60 2 69 2 C83 2 96 12 96 28 C96 48 78 66 50 88 Z",
  "star": "M50 2 L62 34 L96 35 L69 56 L78 90 L50 70 L22 90 L31 56 L4 35 L38 34 Z",
  "burst": "M50 0 L58 14 L74 8 L76 26 L92 30 L84 44 L96 54 L82 64 L88 80 L70 78 L64 94 L50 84 L36 94 L30 78 L12 80 L18 64 L4 54 L16 44 L8 30 L24 26 L26 8 L42 14 Z",
  "blob": "M42 2 C70 -6 98 16 96 46 C94 78 68 100 40 96 C12 92 -4 66 6 40 C14 18 24 8 42 2 Z",
  "badge": "M50 2 L62 10 L77 6 L82 21 L96 27 L92 42 L99 55 L87 64 L87 79 L72 82 L64 96 L50 91 L36 96 L28 82 L13 79 L13 64 L1 55 L8 42 L4 27 L18 21 L23 6 L38 10 Z",
  "arrow": "M8 38 L38 38 L38 12 L64 50 L38 88 L38 62 L8 62 Z",
  "ribbon": "M2 26 L50 2 L98 26 L98 74 L50 98 L2 74 Z M50 24 L18 42 L50 60 L82 42 Z",
  "speech": "M12 2 H88 C94 2 98 6 98 12 V62 C98 68 94 72 88 72 H44 L24 96 L26 72 H12 C6 72 2 68 2 62 V12 C2 6 6 2 12 2 Z",
  "sparkle": "M50 0 C54 26 62 34 88 38 L96 50 L88 62 C62 66 54 74 50 100 L46 74 C38 66 26 62 12 62 L4 50 L12 38 C26 34 38 26 42 0 Z",
  "wave": "M2 60 C20 30 40 30 58 50 C72 66 86 66 98 46 L98 70 H2 Z M2 40 H98 V46 C84 58 70 56 56 40 C38 20 18 20 2 48 Z",
  "banner": "M2 10 H98 V74 L82 62 L66 74 L50 62 L34 74 L18 62 L2 74 Z",
  "pentagon": "M50 2 L96 36 L78 94 H22 L4 36 Z",
  "hexagon": "M25 4 H75 L96 50 L75 96 H25 L4 50 Z",
  "octagon": "M30 2 H70 L96 30 V70 L70 98 H30 L4 70 V30 Z",
  "cloud": "M24 76 C10 76 2 66 2 54 C2 42 12 33 24 34 C28 18 42 8 58 8 C76 8 90 20 92 38 C96 44 98 50 96 58 C94 70 84 76 74 76 Z",
  "moon": "M62 2 C30 8 6 34 6 62 C6 86 26 98 40 98 C20 88 12 64 22 42 C32 22 52 8 78 8 C74 4 68 2 62 2 Z",
  "bolt": "M56 2 L18 56 H44 L38 98 L82 40 H54 Z",
  "check-circle": "M50 2 C76 2 98 24 98 50 C98 76 76 98 50 98 C24 98 2 76 2 50 C2 24 24 2 50 2 Z M44 72 L76 40 L68 32 L44 56 L32 44 L24 52 Z",
  "diamond": "M50 2 L98 50 L50 98 L2 50 Z",
  "semi-circle": "M2 50 A48 48 0 0 1 98 50 Z",
  "frame": "M2 2 H98 V98 H2 Z M14 14 V86 H86 V14 Z",
};

// ── Vendored collection loading ──────────────────────────────────────────
// The 8 collection files in Real_Assests/templates/canvix-source/ are
// vendored Canvix data verbatim (MIT). They call the compact builders
// tx/sh/ln/st/gr from Canvix's helpers.ts, which in turn use factory
// defaults from types.ts — neither file is vendored. The shims below
// reimplement only those defaults (Pixelify's own script code, with
// deterministic counter ids instead of Canvix's random uids — element ids
// are stripped from template layers during conversion anyway) so the CLI
// can evaluate the vendored data in plain Node: import lines and the
// `: TemplateDef[]` annotation are stripped, builders are injected.

export const CANVIX_COLLECTION_FILES = [
  { file: 'collection-v07.ts', exportName: 'COLLECTION_V07' },
  { file: 'collection-v08-social.ts', exportName: 'COLLECTION_V08_SOCIAL' },
  { file: 'collection-v08-decks.ts', exportName: 'COLLECTION_V08_DECKS' },
  { file: 'collection-v08-print.ts', exportName: 'COLLECTION_V08_PRINT' },
  { file: 'collection-v08-docs.ts', exportName: 'COLLECTION_V08_DOCS' },
  { file: 'collection-v08-thumbnails.ts', exportName: 'COLLECTION_V08_THUMBNAILS' },
  { file: 'collection-v08-logos.ts', exportName: 'COLLECTION_V08_LOGOS' },
  { file: 'collection-v17-fields.ts', exportName: 'COLLECTION_V17_FIELDS' },
];

function createCanvixFactories() {
  let counter = 0;
  const uid = (type) => {
    counter += 1;
    return `${type}-${counter}`;
  };
  const baseElement = (type, init = {}) => ({
    id: uid(type),
    type,
    x: init.x ?? 120,
    y: init.y ?? 120,
    width: init.width ?? 240,
    height: init.height ?? 120,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    shadow: { enabled: false, color: '#000000', blur: 12, offsetX: 0, offsetY: 6 },
  });
  const tx = (init = {}) => ({
    ...baseElement('text', init),
    type: 'text',
    text: 'Add a little bit of body text',
    fontSize: 32,
    fontFamily: 'Poppins',
    bold: false, italic: false, underline: false, strike: false, uppercase: false,
    fill: '#1F2226', align: 'center', lineHeight: 1.25, letterSpacing: 0,
    ...init,
  });
  const sh = (type, init = {}) => ({
    ...baseElement(type, init),
    type,
    fill: '#00C4CC', stroke: 'transparent', strokeWidth: 0,
    cornerRadius: type === 'rect' ? 24 : 0,
    pathData: init.pathData,
    ...(type === 'polygon' ? { sides: Math.min(12, Math.max(3, Math.round(init.sides ?? 6))) } : {}),
    ...(type === 'star' ? { numPoints: Math.min(16, Math.max(3, Math.round(init.numPoints ?? 5))), innerRatio: init.innerRatio ?? 0.55 } : {}),
    ...init,
  });
  const ln = (init = {}) => ({
    ...baseElement('line', { width: 280, height: 0, ...init }),
    type: 'line',
    stroke: '#1F2226', strokeWidth: 6, dashed: false, arrowStart: false, arrowEnd: false,
    ...init,
  });
  const st = (char, init = {}) => ({
    ...baseElement('sticker', { width: 160, height: 160, ...init }),
    type: 'sticker', char, fontSize: 120,
    ...init,
  });
  const GRAPHICS = Object.entries(CANVIX_GRAPHICS_PATHS).map(([id, path]) => ({ id, name: id, path }));
  const gr = (graphicId, init = {}) => sh('path', {
    pathData: GRAPHICS.find((g) => g.id === graphicId)?.path ?? GRAPHICS[0].path,
    ...init,
  });
  return { tx, sh, ln, st, gr, GRAPHICS };
}

export function loadCanvixBaseTemplates(sourceDir) {
  const dir = sourceDir || resolve(SCRIPT_DIR, '../Real_Assests/templates/canvix-source');
  const { tx, sh, ln, st, gr, GRAPHICS } = createCanvixFactories();
  const all = [];
  for (const { file, exportName } of CANVIX_COLLECTION_FILES) {
    const source = readFileSync(join(dir, file), 'utf8');
    const body = source
      .split('\n')
      .filter((line) => !/^import\s/.test(line))
      .join('\n')
      .replace(`export const ${exportName}: TemplateDef[] =`, `const ${exportName} =`);
    if (!body.includes(`const ${exportName} =`)) {
      throw new Error(`Cannot load vendored collection ${file}: export ${exportName} not found`);
    }
    const evaluate = new Function('tx', 'sh', 'ln', 'st', 'gr', 'GRAPHICS', `${body}\nreturn ${exportName};`);
    const defs = evaluate(tx, sh, ln, st, gr, GRAPHICS);
    if (!Array.isArray(defs)) throw new Error(`Vendored collection ${file} did not evaluate to an array`);
    all.push(...defs);
  }
  return all;
}

const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const fmt = (n) => parseFloat(n.toFixed(3));

// Canvix gradient angles use the math/screen convention (0deg = to the
// right, 90deg = down — see svg-export.ts gradientDef / editor-utils
// elementGradientProps); CSS linear-gradient uses 0deg = to the top.
// cssDeg = canvixDeg + 90.
function gradientCss(fillGradient) {
  if (!fillGradient || fillGradient.type !== 'linear') return null;
  const from = fillGradient.from || '#000000';
  const to = fillGradient.to || from;
  const cssAngle = (num(fillGradient.angle, 0) + 90) % 360;
  return `linear-gradient(${cssAngle}deg, ${from}, ${to})`;
}

function backgroundCss(background) {
  if (!background) return '#ffffff';
  if (typeof background === 'string') return background;
  if (background.type === 'gradient') {
    const cssAngle = (num(background.angle, 0) + 90) % 360;
    return `linear-gradient(${cssAngle}deg, ${background.from || '#000000'}, ${background.to || background.from || '#000000'})`;
  }
  return background.color || '#ffffff';
}

// Scale a Canvix path authored in a 100x100 box into Pixelify's 24x24 path
// box. Uniform scale: every coordinate (and arc radii) scales by 0.24;
// arc rotation/flag parameters do not.
const PATH_ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
function scalePathTo24(pathData) {
  const scale = 24 / 100;
  const tokens = String(pathData || '').match(/[MLHVCSQTAZmlhvcsqtaz]|[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?/gi) || [];
  let out = '';
  let cmd = null;
  let params = [];
  const flush = () => {
    if (!cmd || params.length === 0) return;
    const upper = cmd.toUpperCase();
    const arity = PATH_ARITY[upper];
    const groupParams = params;
    params = [];
    // Arity 0 (Z) or unknown command: stray numbers after Z are malformed —
    // drop them instead of looping forever on `i += 0`.
    if (!arity) return;
    // Only complete param groups are emitted; a trailing incomplete group is
    // dropped (never hangs, never emits a partial group).
    for (let i = 0; i + arity <= groupParams.length; i += arity) {
      const group = groupParams.slice(i, i + arity).map((v, j) => {
        if (upper === 'A' && (j === 2 || j === 3 || j === 4)) return fmt(v);
        return fmt(v * scale);
      });
      out += `${i === 0 ? cmd : ' '}${group.join(' ')}`;
    }
  };
  for (const tok of tokens) {
    if (/^[MLHVCSQTAZmlhvcsqtaz]$/.test(tok)) {
      flush();
      cmd = tok;
      if (cmd.toUpperCase() === 'Z') out += cmd;
    } else {
      params.push(parseFloat(tok));
    }
  }
  flush();
  return out;
}

function pointsPath(points) {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${fmt(x)} ${fmt(y)}`).join('') + 'Z';
}

function starPath24(numPoints, innerRatio) {
  const n = Math.min(16, Math.max(3, Math.round(num(numPoints, 5)) || 5));
  const ratio = Math.min(0.85, Math.max(0.15, num(innerRatio, 0.55) || 0.55));
  const outer = 48 * 0.24; // Canvix authors in 100-box with r=48 inset
  const inner = outer * ratio;
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outer : inner;
    pts.push([12 + r * Math.cos(a), 12 + r * Math.sin(a)]);
  }
  return pointsPath(pts);
}

function polygonPath24(sides) {
  const n = Math.min(12, Math.max(3, Math.round(num(sides, 6)) || 6));
  const r = 48 * 0.24;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    pts.push([12 + r * Math.cos(a), 12 + r * Math.sin(a)]);
  }
  return pointsPath(pts);
}

// Top-left position (source px) for a layer whose box must render identically
// under Pixelify's center pivot. For Canvix center-pivot types (ellipse,
// star, polygon) the box is unchanged.
function compensatedBox(el, wPx, hPx, centerPivot, rotDyOverride) {
  const x = num(el.x);
  const y = num(el.y);
  const rotation = num(el.rotation);
  if (!rotation || centerPivot) return { x, y };
  const dx = wPx / 2;
  const dy = rotDyOverride !== undefined ? rotDyOverride : hPx / 2;
  const rad = (rotation * Math.PI) / 180;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  return { x: x + rx - dx, y: y + ry - hPx / 2 };
}

const DEGRADED_LABELS = {
  table: 'Table', frame: 'Frame', chart: 'Chart', embed: 'Embed',
  audio: 'Audio', video: 'Video', plugin: 'Plugin',
};
const TYPE_NAMES = {
  text: 'Text', rect: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle',
  star: 'Star', polygon: 'Polygon', path: 'Path', line: 'Line',
  image: 'Image', sticker: 'Sticker', stroke: 'Stroke',
};

export function convertCanvixPage(page, canvas) {
  const layers = [];
  const degraded = [];
  const safePage = page && typeof page === 'object' ? page : {};
  const elements = Array.isArray(safePage.elements) ? safePage.elements : [];
  const sourceW = num(safePage.width, 0) || num(canvas?.width, 0) || 1080;
  const sourceH = num(safePage.height, 0) || num(canvas?.height, 0) || 1080;
  const fontScale = (num(canvas?.width, 0) || sourceW) / sourceW;
  let counter = 0;

  const layerId = (el) => {
    if (el && typeof el.id === 'string' && el.id) return el.id;
    counter += 1;
    return `cx-${counter}`;
  };

  function baseLayer(el, kind, name) {
    const layer = { id: layerId(el), kind, name: el.name || name };
    if (el.rotation) layer.rotation = num(el.rotation);
    if (el.opacity !== undefined && num(el.opacity, 1) !== 1) layer.opacity = num(el.opacity, 1);
    if (el.visible === false) layer.visible = false;
    if (el.locked === true) layer.locked = true;
    return layer;
  }

  function place(layer, el, wPx, hPx, centerPivot, rotDyOverride) {
    const { x, y } = compensatedBox(el, wPx, hPx, centerPivot, rotDyOverride);
    layer.x = x / sourceW;
    layer.y = y / sourceH;
    layer.w = wPx / sourceW;
    layer.h = hPx / sourceH;
    return layer;
  }

  function strokeProps(layer, el) {
    const sw = num(el.strokeWidth);
    if (sw > 0 && el.stroke && el.stroke !== 'transparent') {
      layer.strokeColor = el.stroke;
      layer.strokeWidth = sw * fontScale;
    }
  }

  function convertText(el, ctx) {
    const fontSize = num(el.fontSize, 32) || 32;
    const hPx = num(el.height, 0) || fontSize * (num(el.lineHeight, 1.25) || 1.25);
    const layer = baseLayer(el, 'text', (el.text || 'Text').split('\n')[0].slice(0, 32) || 'Text');
    place(layer, el, num(el.width), hPx, false);
    layer.color = el.fill || '#000000';
    const grad = gradientCss(el.fillGradient);
    if (grad) layer.gradientFill = grad;
    layer.text = el.text ?? '';
    layer.fontSize = fontSize * fontScale;
    layer.fontFamily = resolveFontFamily(el.fontFamily);
    if (el.bold) { layer.bold = true; layer.fontWeight = '700'; }
    if (el.italic) layer.italic = true;
    if (el.underline) layer.underline = true;
    if (el.strike) layer.strikethrough = true;
    if (el.uppercase) layer.uppercase = true;
    if (num(el.letterSpacing)) layer.letterSpacing = num(el.letterSpacing) * fontScale;
    if (num(el.lineHeight)) layer.lineHeight = num(el.lineHeight);
    layer.align = el.align === 'center' || el.align === 'right' ? el.align : 'left';
    if (num(el.curve) > 0) layer.textCurve = num(el.curve); // Pixelify: positive arc, single line
    if (el.effectBackground) layer.bgPill = el.effectBackground;
    if (el.shadow?.enabled || el.effect === 'shadow') layer.shadow = true;
    if (el.effect === 'glow' || el.effect === 'neon') layer.glow = true;
    if (ctx.groupId) layer.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
    return [layer];
  }

  function convertShape(el, ctx) {
    const grad = gradientCss(el.fillGradient);
    const fillColor = el.fillGradient?.type === 'radial'
      ? (el.fillGradient.from || el.fill || '#000000')
      : (el.fill || '#000000');
    const wPx = num(el.width);
    const hPx = num(el.height);
    let layer;
    if (el.type === 'rect') {
      layer = baseLayer(el, 'rect', TYPE_NAMES.rect);
      place(layer, el, wPx, hPx, false);
      if (num(el.cornerRadius)) layer.borderRadius = num(el.cornerRadius) * fontScale;
    } else if (el.type === 'ellipse') {
      layer = baseLayer(el, 'circle', TYPE_NAMES.ellipse);
      place(layer, el, wPx, hPx, true);
    } else {
      let path;
      if (el.type === 'triangle') path = 'M0 24L12 0L24 24Z';
      else if (el.type === 'star') path = starPath24(el.numPoints, el.innerRatio);
      else if (el.type === 'polygon') path = polygonPath24(el.sides);
      else path = scalePathTo24(el.pathData || '');
      // Malformed pathData (empty, or only stray numbers after Z, or only
      // incomplete param groups) scales to nothing drawable — degrade to a
      // flagged placeholder instead of emitting an invisible empty path.
      if (el.type === 'path' && !/[MLHVCSQTAmlhvcsqta]/.test(path)) {
        return convertDegraded(el, ctx);
      }
      layer = baseLayer(el, 'element', TYPE_NAMES[el.type]);
      layer.elementKind = 'path';
      layer.path = path;
      place(layer, el, wPx, hPx, el.type === 'star' || el.type === 'polygon');
    }
    layer.color = fillColor;
    if (grad) layer.gradientFill = grad;
    strokeProps(layer, el);
    if (ctx.groupId) layer.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
    return [layer];
  }

  function convertLine(el, ctx) {
    const wPx = Math.max(num(el.width), 12);
    const hPx = Math.max(num(el.strokeWidth, 4), 2);
    const layer = baseLayer(el, 'line', TYPE_NAMES.line);
    place(layer, el, wPx, hPx, false, 0); // segment pivots around its start point
    layer.color = el.stroke || '#000000';
    layer.strokeWidth = num(el.strokeWidth, 4) * fontScale;
    layer.lineSpec = {
      variant: 'straight',
      dash: el.dashed ? 'dashed' : 'solid',
      startCap: el.arrowStart ? 'arrow' : 'none',
      endCap: el.arrowEnd ? 'arrow' : 'none',
    };
    if (ctx.groupId) layer.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
    return [layer];
  }

  function convertStroke(el, ctx) {
    const pts = Array.isArray(el.points) ? el.points : [];
    const points = [];
    for (let i = 0; i + 1 < pts.length; i += 2) {
      points.push({
        x: ((num(el.x) + num(pts[i])) / sourceW) * 100,
        y: ((num(el.y) + num(pts[i + 1])) / sourceH) * 100,
      });
    }
    const layer = baseLayer(el, 'element', TYPE_NAMES.stroke);
    layer.x = 0; layer.y = 0; layer.w = 1; layer.h = 1;
    layer.elementKind = 'stroke';
    layer.stroke = { brush: 'pen', points };
    layer.color = el.stroke || '#000000';
    layer.strokeWidth = num(el.strokeWidth, 4) * fontScale;
    if (ctx.groupId) layer.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
    return [layer];
  }

  function convertImage(el, ctx) {
    const wPx = num(el.width);
    const hPx = num(el.height);
    const layer = baseLayer(el, 'image', TYPE_NAMES.image);
    place(layer, el, wPx, hPx, false);
    layer.color = '#ffffff';
    layer.src = el.src || '';
    if (num(el.naturalWidth)) layer.naturalWidth = num(el.naturalWidth);
    if (num(el.naturalHeight)) layer.naturalHeight = num(el.naturalHeight);
    layer.objectFit = 'cover';
    if (num(el.radius)) layer.borderRadius = num(el.radius) * fontScale;
    if (el.flipH) layer.flipX = true;
    if (el.flipV) layer.flipY = true;
    const maskMap = { circle: 'circle', ellipse: 'circle', hexagon: 'hexagon', rect: 'rounded', rounded: 'rounded' };
    if (maskMap[el.maskShape]) layer.imageMask = maskMap[el.maskShape];
    const b = num(el.brightness), c = num(el.contrast), s = num(el.saturation);
    if (b || c || s) {
      layer.filters = {
        brightness: Math.max(0, 100 + b),
        contrast: Math.max(0, 100 + c),
        saturate: Math.max(0, 100 + s),
        blur: 0,
      };
    }
    if (el.credit?.author) {
      layer.imageContributor = el.credit.author;
      layer.imageAttributionRequired = true;
    }
    if (ctx.groupId) layer.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
    return [layer];
  }

  function convertSticker(el, ctx) {
    if (el.svg) {
      const wPx = num(el.width);
      const hPx = num(el.height);
      const layer = baseLayer(el, 'element', TYPE_NAMES.sticker);
      layer.elementKind = 'image';
      layer.imageDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(el.svg)}`;
      layer.color = '#090909';
      place(layer, el, wPx, hPx, false);
      if (ctx.groupId) layer.groupId = ctx.groupId;
      if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
      return [layer];
    }
    const layer = baseLayer(el, 'text', el.char || TYPE_NAMES.sticker);
    const hPx = num(el.height, 0) || num(el.fontSize, 32);
    place(layer, el, num(el.width), hPx, false);
    layer.color = '#000000';
    layer.text = el.char || '';
    layer.fontSize = (num(el.fontSize, 32) || 32) * fontScale;
    layer.fontFamily = 'Noto Color Emoji';
    layer.align = 'center';
    layer.lineHeight = 1;
    if (ctx.groupId) layer.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) layer.opacity = (layer.opacity ?? 1) * ctx.opacityMul;
    return [layer];
  }

  function convertDegraded(el, ctx = { groupId: null, opacityMul: 1 }) {
    const type = typeof el.type === 'string' ? el.type : 'unknown';
    if (!degraded.includes(type)) degraded.push(type);
    let label = DEGRADED_LABELS[type] || type.charAt(0).toUpperCase() + type.slice(1);
    if (type === 'embed' && el.title) label = el.title;
    if (type === 'audio' && el.name) label = el.name;
    if (type === 'plugin' && el.pluginId) label = `Plugin · ${el.pluginId}`;
    const wPx = Math.max(num(el.width), 40);
    const hPx = Math.max(num(el.height), 40);
    const rect = baseLayer(el, 'rect', `${label} (simplified placeholder)`);
    place(rect, el, wPx, hPx, false);
    rect.color = '#E5E7EB';
    rect.strokeColor = '#9CA3AF';
    rect.strokeWidth = 2 * fontScale;
    rect.borderRadius = 8 * fontScale;
    if (ctx.groupId) rect.groupId = ctx.groupId;
    if (ctx.opacityMul !== 1) rect.opacity = (rect.opacity ?? 1) * ctx.opacityMul;
    const text = {
      id: `${rect.id}-label`, kind: 'text', name: `${label} label`,
      x: rect.x, y: rect.y, w: rect.w, h: rect.h,
      color: '#374151', text: label,
      fontSize: Math.max(14, 28 * fontScale), fontFamily: 'Inter',
      align: 'center', lineHeight: 1.2,
    };
    if (rect.groupId) text.groupId = rect.groupId;
    return [rect, text];
  }

  function convertElement(el, ctx) {
    if (!el || typeof el !== 'object') return [];
    switch (el.type) {
      case 'text': return convertText(el, ctx);
      case 'rect': case 'ellipse': case 'triangle': case 'star': case 'polygon': case 'path':
        return convertShape(el, ctx);
      case 'line': return convertLine(el, ctx);
      case 'stroke': return convertStroke(el, ctx);
      case 'image': return convertImage(el, ctx);
      case 'sticker': return convertSticker(el, ctx);
      case 'group': {
        const groupId = ctx.groupId || (typeof el.id === 'string' && el.id ? el.id : `group-${layerId(el)}`);
        const childCtx = {
          groupId,
          opacityMul: ctx.opacityMul * (el.opacity === undefined ? 1 : num(el.opacity, 1)),
        };
        const children = Array.isArray(el.children) ? el.children : [];
        return children.flatMap((child) => convertElement(child, childCtx));
      }
      default:
        return convertDegraded(el, ctx);
    }
  }

  for (const el of elements) {
    try {
      layers.push(...convertElement(el, { groupId: null, opacityMul: 1 }));
    } catch {
      // Degrade, never throw: a hostile/broken element becomes a placeholder.
      try { layers.push(...convertDegraded(el || { type: 'unknown' })); } catch { /* give up on this element */ }
    }
  }
  return { layers, degraded };
}

function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) { [x, y] = [y, x % y]; }
  return x || 1;
}

// TemplateLayer = StudioLayer without id, plus fontSizeScale so the editor
// recomputes fontSize at the chosen output width (StudioEditor apply path).
function toTemplateLayers(layers, width) {
  return layers.map((layer) => {
    const { id: _id, ...rest } = layer;
    if (rest.kind === 'text' && rest.fontSize) {
      return { ...rest, fontSizeScale: rest.fontSize / width };
    }
    return rest;
  });
}

// ── Layout repairs for confirmed glyph collisions/clipping (Task 23) ──────
// Each entry nudges one converted layer (matched by text prefix, or by
// kind+near-geometry for shapes) so its rendered glyphs fit their box /
// clear neighbours at the template's true aspect. Values were measured
// in-browser (canvas measureText at native size, 14px floor applied) and
// verified by before/after editor screenshots. Vendor sources stay
// verbatim; repairs live here so regeneration is deterministic.
const near = (a, b, tol = 0.002) => Math.abs(a - b) <= tol;
export const LAYOUT_FIXES = {
  'cafe-menu': [
    { text: '☕', set: { x: 0.65, y: 0.288, w: 0.19, h: 0.15, fontSize: 108 } },
  ],
  'fashion-lookbook': [
    { text: 'Twelve quiet', set: { x: 0.565, y: 0.2074, w: 0.3515, h: 0.215 } },
  ],
  'gym-flyer': [
    { text: 'No contracts.', set: { w: 0.8 } },
  ],
  'invoice-clean': [
    { text: 'Studio Fern\nh', set: { y: 0.1806, h: 0.112 } },
    { text: 'Meridian Logistics', set: { y: 0.1806, h: 0.112 } },
    { text: 'Due within 14 days', set: { y: 0.7761, h: 0.084 } },
  ],
  'ai-tools-thumb': [
    { text: 'new video every friday', set: { y: 0.5864, h: 0.23 } },
  ],
  'prompt-playground': [
    { text: 'PRODUCTIVITY,', set: { y: 0.5393, h: 0.19 } },
  ],
  'opt-out-era': [
    { text: 'Opt out\nof the noise.', set: { y: 0.1213, h: 0.35 } },
    { text: 'Structured simplicity.', set: { y: 0.465 } },
    { text: 'LESS, BETTER', set: { w: 0.25 } },
  ],
  'minimal-resume': [
    { text: 'ALEX MORGAN', set: { y: 0.0582, h: 0.0604 } },
    { text: 'UI / UX Design', set: { lineHeight: 1.5 } },
  ],
  'clean-invoice': [
    { text: 'Acme Corporation', set: { y: 0.1789, h: 0.0812 } },
  ],
  'spa-voucher': [
    { text: 'SERENITY SPA', set: { y: 0.7641, h: 0.085 } },
  ],
  'project-proposal-doc': [
    { text: 'PROJECT SNAPSHOT', set: { w: 0.34 } },
    { text: 'Timeline — 8 weeks', set: { lineHeight: 1.4 } },
  ],
  'community-newsletter': [
    { text: 'What’s new on Elm Street', set: { y: 0.0969, h: 0.1215 } },
  ],
  'whitepaper-tech': [
    { text: '1  Why CRUD breaks', set: { y: 0.6437, h: 0.098, lineHeight: 1.45 } },
  ],
  'school-newsletter': [
    { text: 'Congratulations to Leila', set: { y: 0.2321, h: 0.126, lineHeight: 1.25 } },
    { text: 'The gym turns into', set: { y: 0.4039, h: 0.11, lineHeight: 1.3 } },
    { text: 'New menu starts', set: { y: 0.5612, h: 0.092, lineHeight: 1.35 } },
    { text: 'Mar 10–12', set: { lineHeight: 1.45 } },
    { text: '🏃 FUN RUN SPONSORS', set: { y: 0.5363, h: 0.045 } },
    { text: 'Pledges are at', set: { y: 0.5535, w: 0.26, h: 0.185, lineHeight: 1.15 } },
    { near: { kind: 'rect', x: 0.6452, y: 0.5245, w: 0.2823, h: 0.171 }, set: { h: 0.205 } },
  ],
  'linkedin-banner': [
    { text: 'PRODUCT DESIGN', set: { w: 0.7, letterSpacing: 2.5 } },
    { text: 'Building calm', set: { y: 0.3477, h: 0.34, lineHeight: 1.02 } },
  ],
  'restaurant-pasta': [
    { text: 'Hand-rolled daily', set: { y: 0.4998, h: 0.1413 } },
    { text: '🍝', set: { y: 0.8068, fontSize: 88 } },
  ],
  'webinar-announcement': [
    { text: 'FREE LIVE WEBINAR', set: { y: 0.104, w: 0.8, h: 0.095 } },
    { text: 'THU · JUNE 12', set: { y: 0.5506, w: 0.94, h: 0.095, letterSpacing: 0.5 } },
    { text: 'DK', set: { x: 0.0558, w: 0.075 } },
    { text: 'Dana Kim', set: { y: 0.6445, h: 0.165, lineHeight: 1.0 } },
    { text: 'Host of The Shipping', set: { y: 0.7883, h: 0.165, lineHeight: 1.0 } },
    { text: 'SAVE MY SEAT', set: { x: 0.6525, y: 0.7373, w: 0.32, h: 0.09, letterSpacing: 0 } },
    { near: { kind: 'rect', x: 0.6833, y: 0.7018, w: 0.2583, h: 0.1467 }, set: { x: 0.6375, w: 0.35 } },
  ],
  'resume-creative': [
    { text: 'Led the design system', set: { y: 0.4571, h: 0.135, lineHeight: 1.3 } },
    { text: 'Owned onboarding', set: { lineHeight: 1.35 } },
    { text: 'BFA Communication', set: { y: 0.7116, h: 0.065, lineHeight: 1.25 } },
  ],
  'project-proposal': [
    { text: 'A full rebuild', set: { y: 0.2476, h: 0.115 } },
    { text: 'Demolition & site prep', set: { lineHeight: 1.3 } },
    { text: 'Kickoff: May 26', set: { y: 0.4381, h: 0.15, lineHeight: 1.25 } },
    { text: 'Greenfield Build Co.', set: { y: 0.9205, w: 0.72, h: 0.032 } },
  ],
  'meeting-agenda': [
    { text: 'Outcomes we need', set: { y: 0.8521, w: 0.9, h: 0.032 } },
  ],
  'press-release': [
    { text: 'FOR IMMEDIATE RELEASE', set: { y: 0.1727, h: 0.0314, lineHeight: 0.92 } },
    { text: 'Denver, Austin and Philadelphia', set: { y: 0.3045, h: 0.044 } },
    { text: 'Brooklyn, NY', set: { y: 0.3705, h: 0.12, lineHeight: 1.45 } },
    { text: '“Parking is a math problem', set: { lineHeight: 1.4 } },
    { text: 'Fernway’s model uses', set: { y: 0.6032, h: 0.122, lineHeight: 1.45 } },
    { text: 'Founded in 2023', set: { y: 0.7692, h: 0.075, lineHeight: 1.45 } },
  ],
  'yt-podcast-thumb': [
    { text: '“Focus is a', set: { y: 0.2009, h: 0.376 } },
  ],
  'certificate-excellence': [
    { text: 'CERTIFICATE OF EXCELLENCE', set: { x: 0.1, w: 0.8 } },
  ],
  'certificate-appreciation': [
    { text: 'CERTIFICATE OF APPRECIATION', set: { x: 0.08, y: 0.1893, w: 0.84, h: 0.065 } },
  ],
  'certificate-completion-dark': [
    { text: 'CERTIFICATE OF COMPLETION', set: { x: 0.12, y: 0.198, w: 0.76, h: 0.08 } },
  ],
  'event-flyer-modern': [
    { text: 'TICKETS {{ticket_price}}', set: { y: 0.6813, h: 0.048 } },
  ],
  'resume-executive': [
    { text: 'CHIEF OPERATING OFFICER', set: { y: 0.1272, w: 0.3, h: 0.045 } },
    { text: 'rachel.okonjo@mail.com', set: { w: 0.29 } },
    { text: 'CORE STRENGTHS', set: { y: 0.3632, w: 0.29, h: 0.032 } },
    { text: 'P&L ownership', set: { y: 0.3878, h: 0.205, lineHeight: 1.25 } },
    { text: 'English (native)', set: { y: 0.8091, h: 0.075, lineHeight: 1.45 } },
    { text: 'Scaled revenue from', set: { y: 0.3011, h: 0.165, lineHeight: 1.22 } },
    { text: 'Owned supply chain', set: { y: 0.5008, h: 0.132, lineHeight: 1.3 } },
    { text: 'Introduced S&OP', set: { lineHeight: 1.45 } },
    { text: 'Supply Chain Executive', set: { lineHeight: 1.5 } },
  ],
  'cover-letter': [
    { text: 'I noticed Northbay', set: { y: 0.4263, h: 0.128, lineHeight: 1.5 } },
    { text: 'What drew me to', set: { y: 0.5517, h: 0.128, lineHeight: 1.5 } },
  ],
  'invoice-smart': [
    { text: 'TOTAL DUE', set: { y: 0.7711, h: 0.045 } },
  ],
  'pitch-deck-noir': [
    { text: 'CONFIDENTIAL', set: { x: 0.064583, w: 0.109375, letterSpacing: 0.5 } },
  ],
};

export function applyLayoutFixes(slug, layers) {
  const fixes = LAYOUT_FIXES[slug];
  if (!fixes || !Array.isArray(layers)) return layers;
  for (const fix of fixes) {
    for (const layer of layers) {
      const hit = fix.text
        ? layer.kind === 'text' && typeof layer.text === 'string' && layer.text.startsWith(fix.text)
        : layer.kind === fix.near.kind
          && near(layer.x, fix.near.x) && near(layer.y, fix.near.y)
          && near(layer.w, fix.near.w) && near(layer.h, fix.near.h);
      if (hit) Object.assign(layer, fix.set);
    }
  }
  return layers;
}

// Full conversion with the degraded signal surfaced: `degraded` is the
// union (first-seen order, across all pages) of placeholder-flagged source
// kinds. `convertCanvixTemplate` below keeps the spike's plain
// StudioTemplateDefinition return for existing callers/tests.
// Multi-page (rulings R8+R10): `layers` is page 1 (its background is the
// template `bg`); remaining pages go to the optional `additionalPages`,
// each entry carrying that page's layers AND its source background as a
// CSS string (same encoding as `bg`) — 7 of the 10 multi-page decks in
// the corpus have differing later-page backgrounds. Absent for
// single-page templates. Per-page size overrides are not carried:
// verified absent in the converted corpus (no page declares
// width/height overrides). Task 5 applies layers + background per page.
export function convertCanvixTemplateDetailed(def) {
  const safeDef = def && typeof def === 'object' ? def : {};
  const width = num(safeDef.width, 1080) || 1080;
  const height = num(safeDef.height, 1080) || 1080;
  const pages = Array.isArray(safeDef.pages) ? safeDef.pages : [];
  const firstPage = pages[0] && typeof pages[0] === 'object' ? pages[0] : { elements: [] };
  const convertedPages = (pages.length ? pages : [firstPage]).map(
    (page) => convertCanvixPage(page && typeof page === 'object' ? page : { elements: [] }, { width, height }),
  );
  // Task 23 layout repairs (page 1 only): nudge confirmed colliding/
  // clipped layers to their measured fits before template layers drop ids.
  if (convertedPages[0]) applyLayoutFixes(safeDef.slug, convertedPages[0].layers);
  const degraded = [];
  for (const r of convertedPages) {
    for (const t of r.degraded) if (!degraded.includes(t)) degraded.push(t);
  }
  const layers = convertedPages[0].layers;
  const templateLayers = toTemplateLayers(layers, width);
  const additionalPages = convertedPages.slice(1).map((r, i) => ({
    layers: toTemplateLayers(r.layers, width),
    background: backgroundCss(pages[i + 1]?.background),
  }));

  const textElements = (Array.isArray(firstPage.elements) ? firstPage.elements : [])
    .filter((el) => el && el.type === 'text');
  const headlineEl = textElements.reduce(
    (best, el) => (!best || num(el.fontSize) > num(best.fontSize) ? el : best),
    null,
  );
  // Fonts actually used across all pages; emoji stickers render with the
  // system emoji font, which is never a downloadable font dependency.
  const fontDependencies = [...new Set(
    convertedPages.flatMap((r) => r.layers)
      .filter((l) => l.kind === 'text')
      .map((l) => l.fontFamily)
      .filter((f) => f && f !== 'Noto Color Emoji'),
  )];
  const palette = [...new Set([
    firstPage.background?.type === 'solid' ? firstPage.background.color : null,
    safeDef.accent || null,
    headlineEl?.fill || null,
    ...textElements.map((el) => el.fill).filter(Boolean),
    ...convertedPages.flatMap((r) => r.layers).map((l) => l.color).filter((c) => c && c !== 'transparent'),
  ].filter(Boolean))].slice(0, 12);

  // Smart-template field metadata (Task 6 pass-through): Canvix defs may
  // declare `fields: [{key,label,example}]` for their {{key}} markers.
  // Carry well-formed entries verbatim (deduped by key, first wins);
  // absent/empty stays absent so non-smart templates are byte-unchanged.
  const seenFieldKeys = new Set();
  const templateFields = (Array.isArray(safeDef.fields) ? safeDef.fields : [])
    .filter((f) => f && typeof f.key === 'string' && f.key && !seenFieldKeys.has(f.key) && seenFieldKeys.add(f.key))
    .map((f) => ({
      key: f.key,
      label: typeof f.label === 'string' && f.label ? f.label : f.key,
      ...(typeof f.example === 'string' && f.example ? { example: f.example } : {}),
    }));

  const g = gcd(Math.round(width), Math.round(height));
  const template = {
    id: safeDef.slug ? `canvix-${safeDef.slug}` : 'canvix-template',
    title: safeDef.name || safeDef.slug || 'Canvix template',
    bg: backgroundCss(firstPage.background),
    accent: safeDef.accent || '#0099ff',
    eyebrow: (safeDef.category || 'canvix').toUpperCase(),
    headline: (headlineEl?.text || safeDef.name || '').split('\n')[0],
    headlineFont: resolveFontFamily(headlineEl?.fontFamily),
    ink: headlineEl?.fill || '#090909',
    category: safeDef.category || 'canvix',
    tags: ['canvix', safeDef.category].filter(Boolean),
    ratio: `${Math.round(width / g)}:${Math.round(height / g)}`,
    palette,
    fontDependencies,
    layers: templateLayers,
    ...(templateFields.length ? { fields: templateFields } : {}),
    ...(additionalPages.length ? { additionalPages } : {}),
  };
  return { template, degraded };
}

export function convertCanvixTemplate(def) {
  return convertCanvixTemplateDetailed(def).template;
}

// ── Generated-file rendering + CLI ───────────────────────────────────────

function roundNumbers(_key, value) {
  return typeof value === 'number' ? parseFloat(value.toFixed(6)) : value;
}

export function renderConvertedCanvixTemplates(defs) {
  const detailed = defs.map((d) => convertCanvixTemplateDetailed(d));
  const templates = detailed.map((r) => r.template);
  const degradedCounts = {};
  for (const r of detailed) for (const t of r.degraded) degradedCounts[t] = (degradedCounts[t] || 0) + 1;
  const multiCount = templates.filter((t) => t.additionalPages?.length).length;
  const extraPages = templates.reduce((n, t) => n + (t.additionalPages?.length || 0), 0);
  const degradedSummary = Object.entries(degradedCounts)
    .map(([kind, count]) => `${kind}=${count}`)
    .join(', ') || 'none';
  const header = [
    '// GENERATED by scripts/convert-canvix-templates.mjs — do not edit by hand.',
    '// Regenerate: node scripts/convert-canvix-templates.mjs',
    '// Source: Real_Assests/templates/canvix-source/collection-*.ts — Canvix template',
    '// data, MIT License, © 2026 Ashiq Hussain Mir (see canvix-source/LICENSE.canvix',
    '// and THIRD_PARTY.md). Converted Canvix -> Pixelify StudioTemplateDefinition.',
    `// Templates: ${templates.length}; ${multiCount} carry additionalPages (${extraPages} extra pages).`,
    `// Degraded (placeholder-flagged) kinds per template, aggregated templates-affected: ${degradedSummary}.`,
    '// Known flattenings are NOT flagged as degraded: radial gradients -> solid',
    '// from-color, justify align -> left, negative text curve -> straight, curved',
    '// rich-text spans -> flat text (see docs/audits/canvix-doory-port-wave0.md §7.2).',
    '// Multi-page: additionalPages entries carry layers + per-page background',
    '// (CSS string, same encoding as bg); page 1 uses the template bg.',
    '// Per-page size overrides are not carried — verified absent in the',
    '// converted corpus (0 pages declare width/height overrides).',
    '// Manifest (degraded=- means none; additionalPages = pages beyond page 1):',
    ...detailed.map((r) => `// manifest: ${r.template.id} degraded=${r.degraded.join(',') || '-'} additionalPages=${r.template.additionalPages?.length || 0}`),
  ].join('\n');
  const source = `${header}\nimport type { StudioTemplateDefinition } from './studioTemplates';\n\nexport const CONVERTED_CANVIX_TEMPLATES: StudioTemplateDefinition[] = ${JSON.stringify(templates, roundNumbers, 2)};\n`;
  return { source, templates, detailed, degradedCounts, multiCount, extraPages };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const defs = loadCanvixBaseTemplates();
  const { source, templates, detailed, degradedCounts, multiCount, extraPages } = renderConvertedCanvixTemplates(defs);
  const outPath = resolve(SCRIPT_DIR, '../Real_Assests/templates/convertedCanvixTemplates.ts');
  writeFileSync(outPath, source);
  console.log(`converted ${templates.length} Canvix templates -> ${outPath}`);
  console.log(`multi-page: ${multiCount} templates carry additionalPages (${extraPages} extra pages)`);
  const degradedLines = detailed.filter((r) => r.degraded.length);
  console.log(`degraded kinds (templates affected): ${Object.entries(degradedCounts).map(([k, n]) => `${k}=${n}`).join(', ') || 'none'}`);
  for (const r of degradedLines) console.log(`  degraded ${r.template.id}: ${r.degraded.join(', ')}`);
  if (!degradedLines.length) console.log('degraded per template: none (all manifest entries "-")');
}
