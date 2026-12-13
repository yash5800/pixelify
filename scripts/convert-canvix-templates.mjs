// Canvix -> Pixelify template converter (Wave 0 spike scope).
//
// Consumes Canvix `TemplateDef` / `PageData` / element union (MIT, © Ashiq
// Hussain Mir — see docs/audits/canvix-doory-port-wave0.md) and produces
// Pixelify `StudioLayer` / `StudioTemplateDefinition` shapes.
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

const PIXELIFY_FONT_IDS = new Set([
  'Plus Jakarta Sans', 'Inter', 'DM Sans', 'Manrope', 'Work Sans', 'Outfit',
  'Montserrat', 'Poppins', 'Space Grotesk', 'Syne', 'Lexend',
  'Playfair Display', 'Lora', 'Source Serif 4', 'Cinzel', 'Cormorant Garamond',
  'Merriweather', 'DM Serif Display',
  'Bebas Neue', 'Anton', 'Impact', 'Righteous', 'Bungee', 'Russo One', 'Orbitron',
  'Pacifico', 'Dancing Script', 'Caveat', 'Satisfy',
  'JetBrains Mono', 'Space Mono', 'Fira Code', 'Courier New',
]);

// Deterministic substitutions for families used by the 122 shipped Canvix
// templates that Pixelify's 33-family catalog does not carry. Rationale:
// closest catalog family by class (mono/script/serif/display/sans) and
// weight. Revisit in Wave 5 if the font catalog expands (data-only change).
export const FONT_SUBSTITUTIONS = {
  'DM Mono': 'JetBrains Mono',
  'Archivo': 'Inter',
  'Archivo Black': 'Anton',
  'Fraunces': 'Playfair Display',
  'Quicksand': 'Outfit',
  'Bodoni Moda': 'Playfair Display',
  'Prata': 'Playfair Display',
  'Great Vibes': 'Dancing Script',
  'Kalam': 'Caveat',
  'Luckiest Guy': 'Bungee',
  'EB Garamond': 'Cormorant Garamond',
  'Amatic SC': 'Caveat',
  'Monoton': 'Cinzel',
  'Sacramento': 'Dancing Script',
  'Figtree': 'Inter',
  'Indie Flower': 'Caveat',
  'Abril Fatface': 'DM Serif Display',
  'Titan One': 'Bungee',
};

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

export function convertCanvixTemplate(def) {
  const safeDef = def && typeof def === 'object' ? def : {};
  const width = num(safeDef.width, 1080) || 1080;
  const height = num(safeDef.height, 1080) || 1080;
  const pages = Array.isArray(safeDef.pages) ? safeDef.pages : [];
  const firstPage = pages[0] && typeof pages[0] === 'object' ? pages[0] : { elements: [] };
  const { layers } = convertCanvixPage(firstPage, { width, height });

  // TemplateLayer = StudioLayer without id, plus fontSizeScale so the editor
  // recomputes fontSize at the chosen output width (StudioEditor apply path).
  const templateLayers = layers.map((layer) => {
    const { id: _id, ...rest } = layer;
    if (rest.kind === 'text' && rest.fontSize) {
      return { ...rest, fontSizeScale: rest.fontSize / width };
    }
    return rest;
  });

  const textElements = (Array.isArray(firstPage.elements) ? firstPage.elements : [])
    .filter((el) => el && el.type === 'text');
  const headlineEl = textElements.reduce(
    (best, el) => (!best || num(el.fontSize) > num(best.fontSize) ? el : best),
    null,
  );
  const fontDependencies = [...new Set(
    layers.filter((l) => l.kind === 'text').map((l) => l.fontFamily).filter(Boolean),
  )];
  const palette = [...new Set([
    firstPage.background?.type === 'solid' ? firstPage.background.color : null,
    safeDef.accent || null,
    headlineEl?.fill || null,
    ...textElements.map((el) => el.fill).filter(Boolean),
    ...layers.map((l) => l.color).filter((c) => c && c !== 'transparent'),
  ].filter(Boolean))].slice(0, 12);

  const g = gcd(Math.round(width), Math.round(height));
  return {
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
  };
}
