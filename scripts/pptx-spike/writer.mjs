// THROWAWAY SPIKE (Task 15) — zero-dependency OOXML PPTX writer prototype.
// Independently implemented from the OOXML spec for the fidelity spike;
// NOT product code. Node-only entry points: node:zlib for deflate.
// (A browser build would swap in CompressionStream / stored entries.)
import { deflateRawSync } from 'node:zlib';

// ---------------------------------------------------------------------------
// tiny helpers
// ---------------------------------------------------------------------------
export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const NAMED = { white: 'FFFFFF', black: '000000', red: 'FF0000', green: '008000', blue: '0000FF' };

/** Parse a CSS color to {hex:'RRGGBB', alpha:0..1} or null. */
export function parseColor(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (s === 'transparent') return { hex: null, alpha: 0 };
  if (NAMED[s]) return { hex: NAMED[s], alpha: 1 };
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return { hex: m[1].split('').map((c) => c + c).join('').toUpperCase(), alpha: 1 };
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return { hex: m[1].toUpperCase(), alpha: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const parts = m[1].split(',').map((p) => parseFloat(p));
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
      const hex = parts.slice(0, 3).map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('').toUpperCase();
      return { hex, alpha: parts.length > 3 ? Math.max(0, Math.min(1, parts[3])) : 1 };
    }
  }
  return null;
}

/** Parse CSS linear-gradient(...) → {angleCssDeg, stops:[{hex,posPct,alpha}]} or null. */
export function parseLinearGradient(css) {
  if (!css || typeof css !== 'string') return null;
  const m = /linear-gradient\((.*)\)\s*$/.exec(css.trim());
  if (!m) return null;
  const inner = m[1];
  // split top-level commas
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of inner) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  let angle = 180; // CSS default: to bottom
  const stopParts = [];
  for (const part of parts.map((p) => p.trim())) {
    const am = /^([\d.]+)deg$/.exec(part);
    if (am && stopParts.length === 0) { angle = parseFloat(am[1]); continue; }
    if (/^to\s/.test(part)) continue;
    stopParts.push(part);
  }
  const stops = [];
  for (const sp of stopParts) {
    const cm = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|[a-z]+)(?:\s+([\d.]+)%)?\s*$/.exec(sp);
    if (!cm) continue;
    const c = parseColor(cm[1]);
    if (!c || !c.hex) continue;
    stops.push({ hex: c.hex, alpha: c.alpha, posPct: cm[2] != null ? parseFloat(cm[2]) : null });
  }
  if (stops.length < 2) return null;
  stops.forEach((s, i) => { if (s.posPct == null) s.posPct = (i / (stops.length - 1)) * 100; });
  return { angleCssDeg: angle, stops };
}

function gradFillXml(grad, alphaMul = 1) {
  // CSS angle: 0deg = to top, clockwise. OOXML lin ang: 0 = to right, clockwise.
  const ang = Math.round(((((grad.angleCssDeg - 90) % 360) + 360) % 360) * 60000);
  const gs = grad.stops.map((s) => {
    const a = Math.max(0, Math.min(100, s.alpha * alphaMul));
    const alphaXml = a < 1 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : '';
    return `<a:gs pos="${Math.round(s.posPct * 1000)}"><a:srgbClr val="${s.hex}">${alphaXml}</a:srgbClr></a:gs>`;
  }).join('');
  return `<a:gradFill rotWithShape="1"><a:gsLst>${gs}</a:gsLst><a:lin ang="${ang}" scaled="1"/></a:gradFill>`;
}

function solidFillXml(color, alphaMul = 1) {
  const c = parseColor(color);
  if (!c || !c.hex) return '<a:noFill/>';
  const a = c.alpha * alphaMul;
  const alphaXml = a < 1 ? `<a:alpha val="${Math.round(Math.max(0, Math.min(1, a)) * 100000)}"/>` : '';
  return `<a:solidFill><a:srgbClr val="${c.hex}">${alphaXml}</a:srgbClr></a:solidFill>`;
}

function fillXmlFor(layer, alphaMul = 1) {
  if (layer.gradientFill) {
    const g = parseLinearGradient(layer.gradientFill);
    if (g) return gradFillXml(g, alphaMul);
  }
  return solidFillXml(layer.color, alphaMul);
}

function strokeXml(layer, alphaMul = 1) {
  const wPx = Number(layer.strokeWidth) || 0;
  if (!wPx || !layer.strokeColor) return '';
  const dash = layer.lineSpec?.dash && layer.lineSpec.dash !== 'solid'
    ? `<a:prstDash val="${layer.lineSpec.dash === 'dotted' ? 'sysDot' : 'dash'}"/>` : '';
  const head = layer.lineSpec?.startCap === 'arrow' ? '<a:headEnd type="arrow"/>' : '';
  const tail = layer.lineSpec?.endCap === 'arrow' ? '<a:tailEnd type="arrow"/>' : '';
  return `<a:ln w="${Math.round(wPx * 9525)}">${solidFillXml(layer.strokeColor, alphaMul)}${dash}${head}${tail}</a:ln>`;
}

const shadowXml = '<a:effectLst><a:outerShdw blurRad="50800" dist="22860" dir="2700000" algn="ctr" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="35000"/></a:srgbClr></a:outerShdw></a:effectLst>';

// ---------------------------------------------------------------------------
// SVG path → custGeom segments (M/L/H/V/C/S/Q/T/Z, absolute + relative)
// ---------------------------------------------------------------------------
export function parseSvgPath(d) {
  const tokens = String(d).match(/[MmLlHhVvCcSsQqTtZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  const segs = [];
  let i = 0, cmd = null;
  let cx = 0, cy = 0, sx = 0, sy = 0;
  let prevC2 = null, prevQ = null;
  const num = () => parseFloat(tokens[i++]);
  const hasNum = () => i < tokens.length && /[-\d.]/.test(tokens[i]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) { cmd = tokens[i++]; }
    if (!cmd) break;
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'Z') {
      segs.push({ t: 'Z' });
      cx = sx; cy = sy; prevC2 = null; prevQ = null; cmd = null; continue;
    }
    if (!hasNum()) { cmd = null; continue; }
    if (C === 'M') {
      let x = num(), y = num();
      if (rel) { x += cx; y += cy; }
      cx = x; cy = y; sx = x; sy = y;
      segs.push({ t: 'M', p: [x, y] });
      cmd = rel ? 'l' : 'L';
      prevC2 = null; prevQ = null; continue;
    }
    if (C === 'L') {
      let x = num(), y = num(); if (rel) { x += cx; y += cy; }
      segs.push({ t: 'L', p: [x, y] }); cx = x; cy = y; prevC2 = null; prevQ = null; continue;
    }
    if (C === 'H') {
      let x = num(); if (rel) x += cx;
      segs.push({ t: 'L', p: [x, cy] }); cx = x; prevC2 = null; prevQ = null; continue;
    }
    if (C === 'V') {
      let y = num(); if (rel) y += cy;
      segs.push({ t: 'L', p: [cx, y] }); cy = y; prevC2 = null; prevQ = null; continue;
    }
    if (C === 'C') {
      let x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num();
      if (rel) { x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy; }
      segs.push({ t: 'C', c1: [x1, y1], c2: [x2, y2], p: [x, y] });
      prevC2 = [x2, y2]; prevQ = null; cx = x; cy = y; continue;
    }
    if (C === 'S') {
      let x2 = num(), y2 = num(), x = num(), y = num();
      if (rel) { x2 += cx; y2 += cy; x += cx; y += cy; }
      const c1 = prevC2 ? [2 * cx - prevC2[0], 2 * cy - prevC2[1]] : [cx, cy];
      segs.push({ t: 'C', c1, c2: [x2, y2], p: [x, y] });
      prevC2 = [x2, y2]; prevQ = null; cx = x; cy = y; continue;
    }
    if (C === 'Q') {
      let qx = num(), qy = num(), x = num(), y = num();
      if (rel) { qx += cx; qy += cy; x += cx; y += cy; }
      const c1 = [cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy)];
      const c2 = [x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y)];
      segs.push({ t: 'C', c1, c2, p: [x, y] });
      prevQ = [qx, qy]; prevC2 = null; cx = x; cy = y; continue;
    }
    if (C === 'T') {
      let x = num(), y = num(); if (rel) { x += cx; y += cy; }
      const q = prevQ ? [2 * cx - prevQ[0], 2 * cy - prevQ[1]] : [cx, cy];
      const c1 = [cx + (2 / 3) * (q[0] - cx), cy + (2 / 3) * (q[1] - cy)];
      const c2 = [x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y)];
      segs.push({ t: 'C', c1, c2, p: [x, y] });
      prevQ = q; prevC2 = null; cx = x; cy = y; continue;
    }
    cmd = null;
  }
  return segs;
}

function custGeomXml(d) {
  const segs = parseSvgPath(d);
  if (!segs.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const eat = (p) => { if (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); } };
  for (const s of segs) { eat(s.p); eat(s.c1); eat(s.c2); }
  if (!Number.isFinite(minX)) return null;
  const spanX = maxX - minX || 1, spanY = maxY - minY || 1;
  const pt = (p) => `<a:pt x="${Math.round(((p[0] - minX) / spanX) * 100000)}" y="${Math.round(((p[1] - minY) / spanY) * 100000)}"/>`;
  const body = segs.map((s) => {
    if (s.t === 'M') return `<a:moveTo>${pt(s.p)}</a:moveTo>`;
    if (s.t === 'L') return `<a:lnTo>${pt(s.p)}</a:lnTo>`;
    if (s.t === 'C') return `<a:cubicBezTo>${pt(s.c1)}${pt(s.c2)}${pt(s.p)}</a:cubicBezTo>`;
    return '<a:close/>';
  }).join('');
  return `<a:custGeom><a:pathLst><a:path w="100000" h="100000">${body}</a:path></a:pathLst></a:custGeom>`;
}

// ---------------------------------------------------------------------------
// Layer classification: native | raster (reason) | hidden
// ---------------------------------------------------------------------------
const RASTER_ELEMENT_KINDS = new Set(['chart', 'grid', 'form', 'sheet', 'mockup', 'audio', 'stroke', 'animated-icon', 'studio-icon', 'vector-shape', 'badge', 'signature', 'table', 'image']);

export function classifyLayer(layer) {
  if (!layer) return { status: 'hidden', reason: 'missing' };
  if (layer.visible === false) return { status: 'hidden', reason: 'visible=false' };
  const has = (k) => layer[k] !== undefined && layer[k] !== null;
  if (has('chart')) return { status: 'raster', reason: 'chart element' };
  if (has('grid') || has('form') || has('sheet') || has('mockup') || has('audio') || has('stroke')) {
    return { status: 'raster', reason: 'plugin element (grid/form/sheet/mockup/audio/stroke)' };
  }
  if (has('animatedIcon')) return { status: 'raster', reason: 'animated icon' };
  if (has('studioIcon')) return { status: 'raster', reason: 'studio icon (SVG record)' };
  if (has('shapeSpec')) return { status: 'raster', reason: 'vector shapeSpec SVG markup' };
  if (layer.kind === 'table' || has('table')) return { status: 'raster', reason: 'table (PNG fallback per brief)' };
  if (layer.kind === 'element') {
    const ek = layer.elementKind;
    if (ek === 'path' && layer.path) return { status: 'native', reason: 'path→custGeom' };
    if (ek === 'image') return { status: 'raster', reason: 'element image' };
    return { status: 'raster', reason: `elementKind=${ek || '?'}` };
  }
  if (layer.kind === 'image') {
    const f = layer.filters;
    const filtered = f && (f.brightness !== 100 || f.contrast !== 100 || f.saturate !== 100 || (f.blur || 0) !== 0);
    if (filtered) return { status: 'raster', reason: 'filtered image' };
    if (layer.objectFit === 'contain') return { status: 'raster', reason: 'contain-fit image (letterbox)' };
    const src = layer.imageDataUrl || layer.src || '';
    if (/^data:image\/(png|jpeg);base64,/.test(src) || layer.imageDataUrl) return { status: 'native', reason: 'embedded image bytes' };
    if (/^(https?:)?\/\//.test(src) || src.startsWith('/')) return { status: 'raster', reason: 'external image src (needs browser preload)' };
    return { status: 'raster', reason: 'image without embedded bytes' };
  }
  if (layer.kind === 'text') {
    if (layer.textCurve) return { status: 'raster', reason: 'curved text' };
    if (layer.bgPill) return { status: 'raster', reason: 'text bgPill' };
    if (layer.textShadow) return { status: 'raster', reason: 'text shadow' };
    if (layer.depth) return { status: 'raster', reason: 'text depth effect' };
    return { status: 'native', reason: 'text→txBody' };
  }
  if (layer.kind === 'rect' || layer.kind === 'circle' || layer.kind === 'line') {
    if (layer.glow) return { status: 'raster', reason: 'glow effect' };
    return { status: 'native', reason: `${layer.kind} preset geometry` };
  }
  return { status: 'raster', reason: `unknown kind=${layer.kind}` };
}

// ---------------------------------------------------------------------------
// Shape XML builders. ctx: {W,H (canvas px), media: Map srcKey→{name,bytes,ext}}
// ---------------------------------------------------------------------------
const EMU_PER_PX = 9525; // 96 dpi

function xfrmXml(layer, ctx, extra = '') {
  const rot = Number(layer.rotation) || 0;
  const rotAttr = rot ? ` rot="${Math.round(rot * 60000)}"` : '';
  const flip = `${layer.flipX ? ' flipH="1"' : ''}${layer.flipY ? ' flipV="1"' : ''}`;
  const offX = Math.round(layer.x * ctx.W * EMU_PER_PX);
  const offY = Math.round(layer.y * ctx.H * EMU_PER_PX);
  const extX = Math.max(1, Math.round(layer.w * ctx.W * EMU_PER_PX));
  const extY = Math.max(1, Math.round(layer.h * ctx.H * EMU_PER_PX));
  return `<a:xfrm${rotAttr}${flip}${extra}><a:off x="${offX}" y="${offY}"/><a:ext cx="${extX}" cy="${extY}"/></a:xfrm>`;
}

function cNvPr(id, name) {
  return `<p:cNvPr id="${id}" name="${esc(name || 'Shape')}"/>`;
}

function textBodyXml(layer, pageIndex, totalPages) {
  let raw = layer.text || '';
  if (layer.dynamicToken === 'page-number') raw = String(pageIndex + 1);
  else if (layer.dynamicToken === 'page-of-total') raw = `Page ${pageIndex + 1} of ${Math.max(1, totalPages)}`;
  else raw = raw.replace(/\{\{page_of_total\}\}/gi, `Page ${pageIndex + 1} of ${Math.max(1, totalPages)}`)
    .replace(/\{\{page\}\}/gi, String(pageIndex + 1))
    .replace(/\{\{total_pages\}\}/gi, String(Math.max(1, totalPages)));
  if (layer.uppercase) raw = raw.toUpperCase();
  const align = layer.align === 'center' ? 'ctr' : layer.align === 'right' ? 'r' : 'l';
  const sz = Math.max(100, Math.round((Number(layer.fontSize) || 16) * 75)); // px→pt(×0.75)→1/100pt
  const bold = layer.bold || ['700', '800', '900', 'bold'].includes(String(layer.fontWeight || ''));
  const spc = layer.letterSpacing ? ` spc="${Math.round(Number(layer.letterSpacing) * 75)}"` : '';
  const typeface = String(layer.fontFamily || 'Calibri').replace(/['"]/g, '');
  const lnSpc = Math.round((Number(layer.lineHeight) || 1.2) * 100000);
  const rPr = `lang="en-US" sz="${sz}"${bold ? ' b="1"' : ''}${layer.italic ? ' i="1"' : ''}${layer.underline ? ' u="sng"' : ''}${layer.strikethrough ? ' strike="sngStrike"' : ''}${spc}`;
  const paras = raw.split('\n').map((line) => {
    if (!line) return '<a:p/>';
    return `<a:p><a:pPr algn="${align}"><a:lnSpc><a:spcPct val="${lnSpc}"/></a:lnSpc></a:pPr><a:r><a:rPr ${rPr}>${solidFillXml(layer.color)}<a:latin typeface="${esc(typeface)}"/></a:rPr><a:t>${esc(line)}</a:t></a:r></a:p>`;
  }).join('');
  return `<p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras || '<a:p/>'}</p:txBody>`;
}

/** Decode embedded image bytes from a data URL (png/jpeg) or imageDataUrl. */
function imageBytes(layer) {
  const src = layer.imageDataUrl || layer.src || '';
  const m = /^data:image\/(png|jpeg|jpg);base64,(.*)$/.exec(src);
  if (m) return { bytes: Buffer.from(m[2], 'base64'), ext: m[1] === 'png' ? 'png' : 'jpg', mimeExt: m[1] };
  return null;
}

export function mapLayer(layer, ctx, id) {
  const cls = classifyLayer(layer);
  if (cls.status !== 'native') return { ...cls, xml: '' };
  const alphaMul = layer.opacity != null ? Math.max(0, Math.min(1, Number(layer.opacity))) : 1;
  const name = layer.name || layer.kind;
  if (layer.kind === 'text') {
    return {
      ...cls,
      xml: `<p:sp><p:nvSpPr>${cNvPr(id, name)}<p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer, ctx)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>${textBodyXml(layer, ctx.pageIndex, ctx.totalPages)}</p:sp>`,
    };
  }
  if (layer.kind === 'rect' || layer.kind === 'circle') {
    const isCircle = layer.kind === 'circle';
    let geom;
    if (isCircle) geom = '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>';
    else if (layer.borderRadius) {
      const minSidePx = Math.min(layer.w * ctx.W, layer.h * ctx.H) || 1;
      const adj = Math.max(0, Math.min(100000, Math.round((Number(layer.borderRadius) / (0.5 * minSidePx)) * 100000)));
      geom = `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`;
    } else geom = '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    const xml = `<p:sp><p:nvSpPr>${cNvPr(id, name)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer, ctx)}${geom}${fillXmlFor(layer, alphaMul)}${strokeXml(layer, alphaMul)}${layer.shadow ? shadowXml : ''}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
    return { ...cls, xml };
  }
  if (layer.kind === 'line') {
    const lnW = Number(layer.strokeWidth) || 1;
    const probe = { ...layer, strokeWidth: lnW, strokeColor: layer.strokeColor || layer.color };
    return {
      ...cls,
      xml: `<p:cxnSp><p:nvCxnSpPr>${cNvPr(id, name)}<p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${xfrmXml(layer, ctx)}<a:prstGeom prst="line"><a:avLst/></a:prstGeom>${strokeXml(probe, alphaMul)}</p:spPr></p:cxnSp>`,
    };
  }
  if (layer.kind === 'element' && layer.elementKind === 'path') {
    const geom = custGeomXml(layer.path);
    if (!geom) return { status: 'raster', reason: 'path parse yielded no geometry', xml: '' };
    return {
      ...cls,
      xml: `<p:sp><p:nvSpPr>${cNvPr(id, name)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer, ctx)}${geom}${fillXmlFor(layer, alphaMul)}${strokeXml(layer, alphaMul)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`,
    };
  }
  if (layer.kind === 'image') {
    const img = imageBytes(layer);
    if (!img) return { status: 'raster', reason: 'image bytes unavailable', xml: '' };
    const reg = ctx.registerMedia(img.bytes, img.ext);
    // cover-fit crop from natural dims when known
    let srcRect = '';
    if (layer.objectFit === 'cover' && layer.naturalWidth && layer.naturalHeight) {
      const frameAspect = (layer.w * ctx.W) / Math.max(1, layer.h * ctx.H);
      const imgAspect = layer.naturalWidth / layer.naturalHeight;
      if (imgAspect > frameAspect) {
        const crop = Math.round((1 - frameAspect / imgAspect) * 500); // in 1000ths of %/2… (l+r)/2
        srcRect = `<a:srcRect l="${crop}" r="${crop}"/>`;
      } else if (imgAspect < frameAspect) {
        const crop = Math.round((1 - imgAspect / frameAspect) * 500);
        srcRect = `<a:srcRect t="${crop}" b="${crop}"/>`;
      }
    }
    const rid = reg; // {rid} assigned later by slide assembler via placeholder
    const mask = layer.imageMask || 'none';
    const blipFill = `<p:blipFill><a:blip r:embed="__IMG_${reg}__"/>${srcRect || '<a:srcRect/>'}<a:stretch><a:fillRect/></a:stretch></p:blipFill>`;
    const spPrInner = `${xfrmXml(layer, ctx)}__GEOM__<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>`;
    if (mask === 'none' && !layer.borderRadius) {
      return {
        ...cls,
        xml: `<p:pic><p:nvPicPr>${cNvPr(id, name)}<p:cNvPicPr/><p:nvPr/></p:nvPicPr>${blipFill.replace('p:blipFill', 'p:blipFill')}<p:spPr>${xfrmXml(layer, ctx)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`,
      };
    }
    const geomName = mask === 'circle' ? 'ellipse' : mask === 'hexagon' ? 'hexagon' : 'roundRect';
    const geom = geomName === 'roundRect'
      ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 16667"/></a:avLst></a:prstGeom>`
      : `<a:prstGeom prst="${geomName}"><a:avLst/></a:prstGeom>`;
    void spPrInner; void rid;
    return {
      ...cls,
      xml: `<p:sp><p:nvSpPr>${cNvPr(id, name)}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrmXml(layer, ctx)}${geom}<a:blipFill><a:blip r:embed="__IMG_${reg}__"/>${srcRect || '<a:srcRect/>'}<a:stretch><a:fillRect/></a:stretch></a:blipFill></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`,
    };
  }
  return { status: 'raster', reason: `unmapped native kind=${layer.kind}`, xml: '' };
}

// ---------------------------------------------------------------------------
// ZIP writer (own implementation: CRC-32 + raw deflate via zlib)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zipStore(entries) {
  // entries: [{name, data:Buffer}] → deflated zip Buffer
  const locals = [], centrals = [];
  let offset = 0;
  const dosTime = 0, dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8');
    const data = Buffer.isBuffer(e.data) ? e.data : Buffer.from(e.data);
    const comp = deflateRawSync(data, { level: 6 });
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 flag
    lh.writeUInt16LE(8, 8); // deflate
    lh.writeUInt16LE(dosTime, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(dosTime, 12);
    ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + comp.length;
  }
  const cdStart = offset;
  const cdSize = centrals.reduce((a, b) => a + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(cdStart, 16);
  return Buffer.concat([...locals, ...centrals, eocd]);
}

// ---------------------------------------------------------------------------
// Static parts
// ---------------------------------------------------------------------------
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const themeXml = `${XML_DECL}<a:theme ${NS} name="Office Theme"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

function slideMasterXml() {
  const lvl = (align) => `<a:lvl1pPr algn="${align}"><a:defRPr sz="1800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl1pPr><a:lvl2pPr algn="${align}"><a:defRPr sz="1400"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:lvl2pPr>`;
  return `${XML_DECL}<p:sldMaster ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${lvl('ctr')}</p:titleStyle><p:bodyStyle>${lvl('l')}</p:bodyStyle><p:otherStyle>${lvl('l')}</p:otherStyle></p:txStyles></p:sldMaster>`;
}

const slideLayoutXml = `${XML_DECL}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const notesMasterXml = `${XML_DECL}<p:notesMaster ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:hf sldNum="1" ftr="1" hdr="1" dt="1"/></p:notesMaster>`;

// ---------------------------------------------------------------------------
// Deck assembly
// deck: {title, W, H (canvas px), pages:[{background, layers, notes?}]}
// ---------------------------------------------------------------------------
function bgXml(cssBg) {
  if (!cssBg || cssBg === 'transparent') return '';
  const g = parseLinearGradient(cssBg);
  if (g) return `<p:bg><p:bgPr>${gradFillXml(g)}<a:effectLst/></p:bgPr></p:bg>`;
  const c = parseColor(cssBg);
  if (c && c.hex) return `<p:bg><p:bgPr>${solidFillXml(cssBg)}<a:effectLst/></p:bgPr></p:bg>`;
  const rad = /radial-gradient\((.*)\)\s*$/.exec(cssBg.trim());
  if (rad) {
    const m = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/.exec(rad[1]);
    if (m && parseColor(m[1])?.hex) return `<p:bg><p:bgPr>${solidFillXml(m[1])}<a:effectLst/></p:bgPr></p:bg>`;
  }
  return '';
}

export function buildPptx(deck) {
  const W = deck.W, H = deck.H;
  const slideCx = Math.round(W * EMU_PER_PX), slideCy = Math.round(H * EMU_PER_PX);
  const media = []; // {name, data}
  const mediaByKey = new Map();
  const registerMedia = (bytes, ext) => {
    const key = `${ext}:${bytes.length}:${crc32(bytes).toString(16)}`;
    if (mediaByKey.has(key)) return mediaByKey.get(key);
    const name = `image${media.length + 1}.${ext}`;
    media.push({ name, data: bytes, ext });
    const idx = media.length; // 1-based token
    mediaByKey.set(key, idx);
    return idx;
  };

  const stats = { native: 0, raster: 0, hidden: 0, byReason: {}, notes: 0 };
  const slideXmls = [], slideRelsList = [], notesXmls = [];

  deck.pages.forEach((page, pageIdx) => {
    const ctx = { W, H, pageIndex: pageIdx, totalPages: deck.pages.length, registerMedia };
    let nextId = 2;
    const shapeXmls = [];
    const pageMediaTokens = new Set();
    for (const layer of page.layers || []) {
      const m = mapLayer(layer, ctx, nextId);
      if (m.status === 'native') { stats.native++; shapeXmls.push(m.xml); nextId++; }
      else if (m.status === 'hidden') stats.hidden++;
      else { stats.raster++; stats.byReason[m.reason] = (stats.byReason[m.reason] || 0) + 1; }
    }
    // resolve image tokens → rIds for this slide
    const rels = [{ id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' }];
    let xml = shapeXmls.join('');
    // find tokens in order
    const tokenRe = /__IMG_(\d+)__/g;
    let match;
    const tokenToRid = new Map();
    while ((match = tokenRe.exec(xml))) {
      const token = Number(match[1]);
      if (!tokenToRid.has(token)) {
        const rid = `rId${rels.length + 1}`;
        const part = media[token - 1];
        rels.push({ id: rid, type: 'image', target: `../media/${part.name}` });
        tokenToRid.set(token, rid);
        pageMediaTokens.add(token);
      }
    }
    xml = xml.replace(/__IMG_(\d+)__/g, (_, t) => tokenToRid.get(Number(t)));
    const hasNotes = !!(page.notes && String(page.notes).trim());
    if (hasNotes) {
      stats.notes++;
      const rid = `rId${rels.length + 1}`;
      rels.push({ id: rid, type: 'notesSlide', target: `../notesSlides/notesSlide${pageIdx + 1}.xml` });
      const paras = String(page.notes).split('\n').map((l) => `<a:p><a:r><a:rPr lang="en-US" sz="1200"><a:latin typeface="Calibri"/></a:rPr><a:t>${esc(l)}</a:t></a:r></a:p>`).join('');
      notesXmls[pageIdx] = `${XML_DECL}<p:notes ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
    }
    slideXmls.push(`${XML_DECL}<p:sld ${NS}><p:cSld>${bgXml(page.background)}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${xml}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
    slideRelsList.push(rels);
  });

  const hasNotes = stats.notes > 0;
  const sldIds = deck.pages.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('');
  const presRels = [
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
    ...deck.pages.map((_, i) => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`),
  ];
  let nextRid = deck.pages.length + 2;
  if (hasNotes) presRels.push(`<Relationship Id="rId${nextRid++}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="notesMasters/notesMaster1.xml"/>`);
  presRels.push(`<Relationship Id="rId${nextRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>`);

  const presentationXml = `${XML_DECL}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${hasNotes ? '<p:notesMasterIdLst><p:notesMasterId r:id="rId' + (deck.pages.length + 2) + '"/></p:notesMasterIdLst>' : ''}<p:sldIdLst>${sldIds}</p:sldIdLst><p:sldSz cx="${slideCx}" cy="${slideCy}" type="custom"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;

  const REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const relsXml = (list) => `${XML_DECL}<Relationships xmlns="${REL}">${list.map((r) => `<Relationship Id="${r.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${r.type}" Target="${r.target}"/>`).join('')}</Relationships>`;
  const rawRels = (inner) => `${XML_DECL}<Relationships xmlns="${REL}">${inner}</Relationships>`;

  const overrides = [
    'ppt/presentation.xml', 'ppt/slideMasters/slideMaster1.xml', 'ppt/slideLayouts/slideLayout1.xml', 'ppt/theme/theme1.xml',
    ...deck.pages.map((_, i) => `ppt/slides/slide${i + 1}.xml`),
  ];
  if (hasNotes) {
    overrides.push('ppt/notesMasters/notesMaster1.xml');
    deck.pages.forEach((p, i) => { if (notesXmls[i]) overrides.push(`ppt/notesSlides/notesSlide${i + 1}.xml`); });
  }
  const contentTypes = `${XML_DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>${overrides.map((o) => {
    const ct = o.includes('theme') ? 'application/vnd.openxmlformats-officedocument.theme+xml'
      : o.includes('slideMaster') ? 'application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml'
      : o.includes('slideLayout') ? 'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml'
      : o.includes('notesMaster') ? 'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml'
      : o.includes('notesSlide') ? 'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml'
      : o.includes('presentation.xml') ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml'
      : 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml';
    return `<Override PartName="/${o}" ContentType="${ct}"/>`;
  }).join('')}</Types>`;

  const files = [
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rawRels('<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>') },
    { name: 'docProps/core.xml', data: `${XML_DECL}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(deck.title || 'Untitled')}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">2026-01-01T00:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2026-01-01T00:00:00Z</dcterms:modified></cp:coreProperties>` },
    { name: 'docProps/app.xml', data: `${XML_DECL}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Pixelify PPTX spike</Application><Slides>${deck.pages.length}</Slides></Properties>` },
    { name: 'ppt/presentation.xml', data: presentationXml },
    { name: 'ppt/_rels/presentation.xml.rels', data: rawRels(presRels.join('')) },
    { name: 'ppt/theme/theme1.xml', data: themeXml },
    { name: 'ppt/slideMasters/slideMaster1.xml', data: slideMasterXml() },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: relsXml([{ id: 'rId1', type: 'slideLayout', target: '../slideLayouts/slideLayout1.xml' }, { id: 'rId2', type: 'theme', target: '../theme/theme1.xml' }]) },
    { name: 'ppt/slideLayouts/slideLayout1.xml', data: slideLayoutXml },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: relsXml([{ id: 'rId1', type: 'slideMaster', target: '../slideMasters/slideMaster1.xml' }]) },
  ];
  deck.pages.forEach((_, i) => {
    files.push({ name: `ppt/slides/slide${i + 1}.xml`, data: slideXmls[i] });
    files.push({ name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, data: relsXml(slideRelsList[i]) });
  });
  for (const m of media) files.push({ name: `ppt/media/${m.name}`, data: m.data });
  if (hasNotes) {
    files.push({ name: 'ppt/notesMasters/notesMaster1.xml', data: notesMasterXml });
    files.push({ name: 'ppt/notesMasters/_rels/notesMaster1.xml.rels', data: relsXml([{ id: 'rId1', type: 'theme', target: '../theme/theme1.xml' }]) });
    deck.pages.forEach((_, i) => {
      if (!notesXmls[i]) return;
      files.push({ name: `ppt/notesSlides/notesSlide${i + 1}.xml`, data: notesXmls[i] });
      files.push({ name: `ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`, data: relsXml([
        { id: 'rId1', type: 'slide', target: `../slides/slide${i + 1}.xml` },
        { id: 'rId2', type: 'notesMaster', target: '../notesMasters/notesMaster1.xml' },
      ]) });
    });
  }
  const buffer = zipStore(files.map((f) => ({ name: f.name, data: Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, 'utf8') })));
  return { buffer, stats, parts: files.map((f) => f.name) };
}
