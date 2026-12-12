#!/usr/bin/env node
/**
 * Sorts, deduplicates, strips bloat, and indexes new asset packs in public/:
 * - Deletes public/Iphone-12-mockups-free (.fig source only; non-renderable)
 * - Cleans 8 Illustration packs into public/illustrations/<pack>/ + public/illustrations/manifest.json
 *   (prioritizing SVGs, falling back to PNG/JPG only where no SVG exists, stripping CSS style dumps in IraDesign)
 * - Packs 5 SVG Icon libraries + 8 migrated Audio icons into public/icon-library/*.json
 *   + updates data/icons/manifest.json, then removes redundant unpacked source folders.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const ILLUST_OUT = path.join(PUBLIC_DIR, 'illustrations');
const ICON_LIB_OUT = path.join(PUBLIC_DIR, 'icon-library');
const ICON_MANIFEST_PATH = path.join(ROOT, 'data', 'icons', 'manifest.json');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function rmSafe(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    return true;
  }
  return false;
}

function walkCleanFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '__MACOSX' || ent.name === '.DS_Store' || ent.name.startsWith('._')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkCleanFiles(full, out);
    else out.push(full);
  }
  return out.sort();
}

function toHumanLabel(raw) {
  return decodeURIComponent(raw)
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^(Asset|icon|example)[-_ ]+/i, (m) => m.trim() + ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseSvgDimensions(svgText) {
  const openTagMatch = svgText.match(/<svg\b([^>]*)>/i);
  if (!openTagMatch) return { width: 400, height: 400 };
  const attrs = openTagMatch[1];
  const vbMatch = attrs.match(/\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vbMatch) {
    const w = parseFloat(vbMatch[1]);
    const h = parseFloat(vbMatch[2]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: Number(w.toFixed(2)), height: Number(h.toFixed(2)) };
    }
  }
  const wMatch = attrs.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const hMatch = attrs.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const w = wMatch ? parseFloat(wMatch[1]) : 400;
  const h = hMatch ? parseFloat(hMatch[1]) : 400;
  return {
    width: Number.isFinite(w) && w > 0 ? w : 400,
    height: Number.isFinite(h) && h > 0 ? h : 400,
  };
}

function parsePngDimensions(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') {
    return { width: 800, height: 800 };
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function parseJpgDimensions(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: buf.readUInt16BE(i + 5),
        width: buf.readUInt16BE(i + 7),
      };
    }
    i += 2 + len;
  }
  return { width: 800, height: 600 };
}

/**
 * Strip non-rendering / default computed CSS bloat exported into IraDesign SVGs
 * while preserving every visual style declaration (fill, stroke, opacity, stop-color, etc.).
 */
function sanitizeComputedStyleSvg(svgText) {
  const RENDER_PROPS = new Map([
    ['fill', new Set(['rgb(0, 0, 0)', '#000', '#000000', 'black'])],
    ['fill-opacity', new Set(['1', '100%'])],
    ['fill-rule', new Set(['nonzero'])],
    ['stroke', new Set(['none'])],
    ['stroke-width', new Set(['1px', '1'])],
    ['stroke-opacity', new Set(['1', '100%'])],
    ['stroke-linecap', new Set(['butt'])],
    ['stroke-linejoin', new Set(['miter'])],
    ['stroke-miterlimit', new Set(['4'])],
    ['stroke-dasharray', new Set(['none'])],
    ['stroke-dashoffset', new Set(['0px', '0'])],
    ['opacity', new Set(['1', '100%'])],
    ['stop-color', new Set(['rgb(0, 0, 0)', '#000', '#000000', 'black'])],
    ['stop-opacity', new Set(['1', '100%'])],
    ['clip-path', new Set(['none'])],
    ['clip-rule', new Set(['nonzero'])],
    ['mask', new Set(['none'])],
    ['mix-blend-mode', new Set(['normal'])],
    ['display', new Set(['inline'])],
    ['visibility', new Set(['visible'])],
  ]);

  let cleaned = svgText.replace(/\s+style="([^"]*)"/gi, (_full, rawStyle) => {
    const decodedStyle = rawStyle.replace(/&quot;/gi, '"').replace(/&apos;/gi, "'");
    const kept = [];
    for (const part of decodedStyle.split(';')) {
      const idx = part.indexOf(':');
      if (idx === -1) continue;
      const prop = part.slice(0, idx).trim().toLowerCase();
      const val = part.slice(idx + 1).trim().replace(/^["']|["']$/g, (q) => q);
      const defaults = RENDER_PROPS.get(prop);
      if (!defaults) continue;
      if (defaults.has(val.toLowerCase())) continue;
      kept.push(`${prop}:${val.replace(/"/g, "'")}`);
    }
    return kept.length ? ` style="${kept.join(';')}"` : '';
  });

  // Also tidy whitespace between tags
  cleaned = cleaned.replace(/>\s+</g, '><').trim();
  return cleaned;
}

function namespaceIconClassesAndIds(markup, prefix) {
  let next = markup;
  // Prefix id="..."
  const ids = new Set();
  for (const m of next.matchAll(/\sid="([^"]+)"/g)) ids.add(m[1]);
  for (const id of ids) {
    next = next
      .replaceAll(`id="${id}"`, `id="${prefix}-${id}"`)
      .replaceAll(`url(#${id})`, `url(#${prefix}-${id})`)
      .replaceAll(`href="#${id}"`, `href="#${prefix}-${id}"`)
      .replaceAll(`xlink:href="#${id}"`, `xlink:href="#${prefix}-${id}"`);
  }
  // Prefix Adobe Illustrator style class names like .cls-1 -> .<prefix>-cls-1
  const clsSet = new Set();
  for (const m of next.matchAll(/\sclass="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) {
      if (c) clsSet.add(c);
    }
  }
  if (clsSet.size > 0) {
    for (const cls of clsSet) {
      const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      next = next.replace(new RegExp(`\\.(${escaped})(?=[\\s,{:])`, 'g'), `.${prefix}-$1`);
    }
    next = next.replace(/\sclass="([^"]+)"/g, (_m, list) => {
      const mapped = list
        .split(/\s+/)
        .filter(Boolean)
        .map((c) => `${prefix}-${c}`)
        .join(' ');
      return ` class="${mapped}"`;
    });
  }
  return next;
}

function extractSvgInner(svgText, options = {}) {
  const { width, height } = parseSvgDimensions(svgText);
  const noDecl = svgText
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const match = noDecl.match(/^[\s\S]*?<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/i);
  if (!match) return { width, height, body: noDecl };

  const svgAttrs = match[1];
  let inner = match[2].replace(/>\s+</g, '><').trim();

  if (options.monochrome) {
    inner = inner
      .replace(/\s+(fill|stroke)="#0{3,6}"/gi, ' $1="currentColor"')
      .replace(/\s+(fill|stroke)="black"/gi, ' $1="currentColor"')
      .replace(/\s+(fill|stroke)="rgb\(0,\s*0,\s*0\)"/gi, ' $1="currentColor"');

    // Hoist critical root attributes from <svg> onto a wrapping <g>
    const rootFill = svgAttrs.match(/\bfill="([^"]+)"/i)?.[1];
    const rootStroke = svgAttrs.match(/\bstroke="([^"]+)"/i)?.[1];
    const rootStrokeWidth = svgAttrs.match(/\bstroke-width="([^"]+)"/i)?.[1];
    const rootLinecap = svgAttrs.match(/\bstroke-linecap="([^"]+)"/i)?.[1];
    const rootLinejoin = svgAttrs.match(/\bstroke-linejoin="([^"]+)"/i)?.[1];

    const groupAttrs = [];
    if (rootFill) {
      groupAttrs.push(`fill="${/^#0{3,6}$|^black$/i.test(rootFill) ? 'currentColor' : rootFill}"`);
    } else if (!rootStroke && !/\bfill=/.test(inner)) {
      groupAttrs.push('fill="currentColor"');
    } else if (options.defaultCurrentFill) {
      groupAttrs.push('fill="currentColor"');
    }
    if (rootStroke) {
      groupAttrs.push(`stroke="${/^#0{3,6}$|^black$/i.test(rootStroke) ? 'currentColor' : rootStroke}"`);
    }
    if (rootStrokeWidth) groupAttrs.push(`stroke-width="${rootStrokeWidth}"`);
    if (rootLinecap) groupAttrs.push(`stroke-linecap="${rootLinecap}"`);
    if (rootLinejoin) groupAttrs.push(`stroke-linejoin="${rootLinejoin}"`);

    if (groupAttrs.length > 0) {
      inner = `<g ${groupAttrs.join(' ')}>${inner}</g>`;
    }
  }

  return { width, height, body: inner };
}

function cleanIllustrations() {
  ensureDir(ILLUST_OUT);
  const items = [];

  const copyIllustrationFile = (src, pack, category, labelOverride, sanitizeIra = false) => {
    const ext = path.extname(src).toLowerCase().slice(1);
    const destRel = path.posix.join(pack, ...(category ? [slugify(category)] : []), path.basename(src).replace(/\s+/g, '-'));
    const destAbs = path.join(ILLUST_OUT, destRel);
    ensureDir(path.dirname(destAbs));

    let dims = { width: 400, height: 400 };
    if (ext === 'svg') {
      let text = fs.readFileSync(src, 'utf8');
      if (sanitizeIra) text = sanitizeComputedStyleSvg(text);
      dims = parseSvgDimensions(text);
      fs.writeFileSync(destAbs, text, 'utf8');
    } else {
      const buf = fs.readFileSync(src);
      dims = ext === 'png' ? parsePngDimensions(buf) : parseJpgDimensions(buf);
      fs.copyFileSync(src, destAbs);
    }

    const baseName = path.basename(src, path.extname(src));
    const label = labelOverride || toHumanLabel(baseName);
    const id = slugify(`${pack}-${category}-${baseName}`);
    items.push({
      id,
      pack,
      category: category || 'General',
      label,
      path: `illustrations/${destRel}`,
      format: ext,
      width: dims.width,
      height: dims.height,
    });
  };

  // 1. Humaans (SVG only — skips PNG / 1x / 2x)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'Humaans_Illustrations', 'Flat Assets', 'Humaaans');
    for (const f of walkCleanFiles(srcRoot)) {
      if (!f.endsWith('.svg')) continue;
      const rel = path.relative(srcRoot, f);
      const topCat = rel.split(path.sep)[0] || 'Characters';
      copyIllustrationFile(f, 'humaans', topCat);
    }
  }

  // 2. OpenPeeps (SVG only — skips PNG & __MACOSX)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'OpenPeeps_Illustrations', 'Flat Assets');
    for (const f of walkCleanFiles(srcRoot)) {
      if (!f.endsWith('.svg')) continue;
      const rel = path.relative(srcRoot, f);
      const parts = rel.split(path.sep);
      // e.g. Templates/Bust/SVG/... -> Bust, or Separate Atoms/accessories/SVG/... -> Accessories
      const cat = parts[0] === 'Templates' ? (parts[1] || 'Templates') : (parts[1] || parts[0] || 'Atoms');
      copyIllustrationFile(f, 'openpeeps', toHumanLabel(cat));
    }
  }

  // 3. Transhumans (SVG only — skips PSD & PNG)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'Transhumans_Illuatrations', 'transhumans art', 'SVG');
    for (const f of walkCleanFiles(srcRoot)) {
      if (!f.endsWith('.svg')) continue;
      copyIllustrationFile(f, 'transhumans', 'Characters');
    }
  }

  // 4. IraDesign (Sanitize style="..." CSS bloat!)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'IraDesign_Illustrations');
    for (const f of walkCleanFiles(srcRoot)) {
      if (!f.endsWith('.svg')) continue;
      copyIllustrationFile(f, 'iradesign', 'Scenes', null, true);
    }
  }

  // 5. Lukasz Adam 01_illustrations (SVG priority; fallback PNG/JPG only when folder has 0 SVGs)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'Lukasz_adam_illustrations', '01_illustrations');
    if (fs.existsSync(srcRoot)) {
      for (const group of fs.readdirSync(srcRoot).sort()) {
        const gDir = path.join(srcRoot, group);
        if (!fs.statSync(gDir).isDirectory()) continue;
        const files = walkCleanFiles(gDir);
        const svgs = files.filter((f) => f.endsWith('.svg'));
        const chosen = svgs.length > 0
          ? svgs
          : files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !/(^|\/)(2x|3x|4x)\//i.test(f) && !/@[234]x\./i.test(f));
        for (const f of chosen) {
          copyIllustrationFile(f, 'lukasz', toHumanLabel(group));
        }
      }
    }
  }

  // 6. Humanities (PNG-only: keep transparent/*.png + license/credits)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'humanities-free_Illustrations');
    const trDir = path.join(srcRoot, 'transparent');
    for (const f of walkCleanFiles(trDir)) {
      if (!f.endsWith('.png')) continue;
      const num = path.basename(f, '.png');
      copyIllustrationFile(f, 'humanities', 'Characters', `Humanity ${num}`);
    }
    for (const docFile of ['credits.txt', 'license.txt']) {
      const docSrc = path.join(srcRoot, docFile);
      if (fs.existsSync(docSrc)) {
        const docDest = path.join(ILLUST_OUT, 'humanities', docFile);
        ensureDir(path.dirname(docDest));
        fs.copyFileSync(docSrc, docDest);
      }
    }
  }

  // 7. Faticons Devices (PNG-only)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'Faticons-devices_Illustrations', 'PNG');
    for (const f of walkCleanFiles(srcRoot)) {
      if (!f.endsWith('.png')) continue;
      copyIllustrationFile(f, 'faticons-devices', 'Devices');
    }
  }

  // 8. Faticons Medicine (PNG-only)
  {
    const srcRoot = path.join(PUBLIC_DIR, 'Faticons-medicine_Illustrations', 'PNG');
    for (const f of walkCleanFiles(srcRoot)) {
      if (!f.endsWith('.png')) continue;
      copyIllustrationFile(f, 'faticons-medicine', 'Medicine');
    }
  }

  // Ensure unique IDs across manifest
  const seenIds = new Set();
  for (const item of items) {
    let candidate = item.id;
    let n = 2;
    while (seenIds.has(candidate)) {
      candidate = `${item.id}-${n++}`;
    }
    seenIds.add(candidate);
    item.id = candidate;
  }

  const packsMeta = [
    { id: 'humaans', label: 'Humaans', license: 'CC0 · Pablo Stanley', format: 'svg' },
    { id: 'openpeeps', label: 'Open Peeps', license: 'CC0 · Pablo Stanley', format: 'svg' },
    { id: 'transhumans', label: 'Transhumans', license: 'CC0 · Pablo Stanley', format: 'svg' },
    { id: 'iradesign', label: 'Ira Design', license: 'MIT · Creative Tim', format: 'svg' },
    { id: 'lukasz', label: 'Lukasz Adam', license: 'MIT · Lukasz Adam', format: 'mixed' },
    { id: 'humanities', label: 'Humanities', license: 'Free Attribution · Humanities', format: 'png' },
    { id: 'faticons-devices', label: '3D Devices', license: 'Free · Faticons', format: 'png' },
    { id: 'faticons-medicine', label: '3D Medicine', license: 'Free · Faticons', format: 'png' },
  ];

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    total: items.length,
    packs: packsMeta.map((p) => ({
      ...p,
      count: items.filter((i) => i.pack === p.id).length,
    })),
    items,
  };

  fs.writeFileSync(path.join(ILLUST_OUT, 'manifest.json'), JSON.stringify(manifest));
  return manifest;
}

function buildAudioMigratedIcons() {
  const accent = 'currentColor';
  const motifs = [
    {
      name: 'audio-waveform',
      label: 'Waveform',
      tags: ['audio', 'waveform', 'sound', 'podcast', 'bars'],
      body: [12, 26, 44, 30, 58, 38, 66, 48, 72, 42, 60, 34, 48, 24, 36, 18, 26, 12]
        .map((val, idx) => {
          const x = (4 + idx * 5.2).toFixed(1);
          const barH = ((val / 100) * 60).toFixed(1);
          const y = (50 - (val / 100) * 30).toFixed(1);
          const op = (0.45 + (idx % 4) * 0.15).toFixed(2);
          return `<rect x="${x}" y="${y}" width="3" height="${barH}" rx="1.5" fill="${accent}" opacity="${op}"/>`;
        })
        .join(''),
    },
    {
      name: 'audio-equalizer',
      label: 'Equalizer Bars',
      tags: ['audio', 'equalizer', 'mixer', 'levels', 'sliders'],
      body: [30, 55, 80, 62, 40]
        .map((val, idx) => {
          const x = 12 + idx * 16;
          const filled = ((val / 100) * 68).toFixed(1);
          const yTop = (84 - (val / 100) * 68).toFixed(1);
          return `<rect x="${x}" y="16" width="9" height="68" rx="2" fill="${accent}" opacity="0.2"/><rect x="${x}" y="${yTop}" width="9" height="${filled}" rx="2" fill="${accent}"/><circle cx="${x + 4.5}" cy="${yTop}" r="3.5" fill="${accent}"/>`;
        })
        .join(''),
    },
    {
      name: 'audio-note',
      label: 'Music Note',
      tags: ['audio', 'music', 'note', 'melody', 'song'],
      body: `<path d="M 38 74 V 26 L 74 18 V 62" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="31" cy="76" rx="9" ry="7" fill="${accent}"/><ellipse cx="67" cy="64" rx="9" ry="7" fill="${accent}"/>`,
    },
    {
      name: 'audio-vinyl',
      label: 'Vinyl Record',
      tags: ['audio', 'vinyl', 'disc', 'record', 'music'],
      body: `<circle cx="50" cy="50" r="38" fill="${accent}" opacity="0.18" stroke="${accent}" stroke-width="3"/><circle cx="50" cy="50" r="28" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2.5"/><circle cx="50" cy="50" r="19" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/><circle cx="50" cy="50" r="10" fill="${accent}"/><circle cx="50" cy="50" r="2.8" fill="#090909"/>`,
    },
    {
      name: 'audio-mic',
      label: 'Podcast Mic',
      tags: ['audio', 'microphone', 'podcast', 'voice', 'record'],
      body: `<rect x="38" y="14" width="24" height="42" rx="12" fill="${accent}"/><path d="M 28 46 v 4 a 22 22 0 0 0 44 0 v -4" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round"/><line x1="50" y1="72" x2="50" y2="86" stroke="${accent}" stroke-width="4" stroke-linecap="round"/><line x1="40" y1="86" x2="60" y2="86" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`,
    },
    {
      name: 'audio-headphones',
      label: 'Headphones',
      tags: ['audio', 'headphones', 'listen', 'music', 'studio'],
      body: `<path d="M 18 62 V 48 a 32 32 0 0 1 64 0 V 62" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/><rect x="10" y="56" width="16" height="28" rx="7" fill="${accent}"/><rect x="74" y="56" width="16" height="28" rx="7" fill="${accent}"/>`,
    },
    {
      name: 'audio-on',
      label: 'Sound On',
      tags: ['audio', 'sound', 'volume', 'speaker', 'unmute'],
      body: `<path d="M 16 40 H 30 L 48 26 V 74 L 30 60 H 16 Z" fill="${accent}"/><path d="M 58 36 a 18 18 0 0 1 0 28" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/><path d="M 67 27 a 30 30 0 0 1 0 46" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" opacity="0.7"/>`,
    },
    {
      name: 'audio-off',
      label: 'Sound Off',
      tags: ['audio', 'mute', 'silent', 'volume', 'off'],
      body: `<path d="M 16 40 H 30 L 48 26 V 74 L 30 60 H 16 Z" fill="${accent}"/><line x1="60" y1="38" x2="82" y2="62" stroke="${accent}" stroke-width="5.5" stroke-linecap="round"/><line x1="82" y1="38" x2="60" y2="62" stroke="${accent}" stroke-width="5.5" stroke-linecap="round"/>`,
    },
  ];

  return motifs.map((m) => ({
    id: m.name,
    name: m.name,
    label: m.label,
    category: 'audio',
    pack: 'pixelify-audio',
    license: 'MIT',
    width: 100,
    height: 100,
    color: false,
    body: m.body,
    tags: m.tags,
  }));
}

function packIcons() {
  ensureDir(ICON_LIB_OUT);
  const existingManifest = JSON.parse(fs.readFileSync(ICON_MANIFEST_PATH, 'utf8'));
  const addedCounts = {};

  const writePack = (category, records) => {
    fs.writeFileSync(path.join(ICON_LIB_OUT, `${category}.json`), JSON.stringify(records));
    addedCounts[category] = records.length;
  };

  // 1. Audio migrated icons
  writePack('audio', buildAudioMigratedIcons());

  // 2. Feather (287 SVGs)
  {
    const dir = path.join(PUBLIC_DIR, 'feather_icons');
    const records = walkCleanFiles(dir)
      .filter((f) => f.endsWith('.svg'))
      .map((f) => {
        const stem = path.basename(f, '.svg');
        const { width, height, body } = extractSvgInner(fs.readFileSync(f, 'utf8'), { monochrome: true });
        return {
          id: `feather-${stem}`,
          name: stem,
          label: toHumanLabel(stem),
          category: 'feather',
          pack: 'feather',
          license: 'MIT',
          width,
          height,
          color: false,
          body,
          tags: ['feather', ...stem.split(/[-_]/g).filter(Boolean)],
        };
      });
    writePack('feather', records);
  }

  // 3. Ionicons (1,357 SVGs)
  {
    const dir = path.join(PUBLIC_DIR, 'ionicons_icons');
    const records = walkCleanFiles(dir)
      .filter((f) => f.endsWith('.svg'))
      .map((f) => {
        const stem = path.basename(f, '.svg');
        const isOutline = stem.endsWith('-outline');
        const isLogo = stem.startsWith('logo-');
        const { width, height, body } = extractSvgInner(fs.readFileSync(f, 'utf8'), {
          monochrome: true,
          defaultCurrentFill: !isOutline,
        });
        return {
          id: `ion-${stem}`,
          name: stem,
          label: toHumanLabel(stem),
          category: 'ionicons',
          pack: 'ionicons',
          license: 'MIT',
          width,
          height,
          color: false,
          body,
          tags: ['ionicons', ...(isLogo ? ['brand', 'logo'] : []), ...stem.split(/[-_]/g).filter(Boolean)],
        };
      });
    writePack('ionicons', records);
  }

  // 4. Phosphor Icons (split cleanly into 6 weight JSON packs)
  {
    const baseDir = path.join(PUBLIC_DIR, 'Phosphors_SVG_icons');
    for (const weight of ['regular', 'bold', 'duotone', 'fill', 'light', 'thin']) {
      const wDir = path.join(baseDir, weight);
      const records = walkCleanFiles(wDir)
        .filter((f) => f.endsWith('.svg'))
        .map((f) => {
          const stem = path.basename(f, '.svg');
          const catId = `phosphor-${weight}`;
          const { width, height, body } = extractSvgInner(fs.readFileSync(f, 'utf8'), {
            monochrome: true,
            defaultCurrentFill: weight === 'duotone' || weight === 'fill' || weight === 'regular',
          });
          return {
            id: `ph-${weight}-${stem}`,
            name: stem,
            label: toHumanLabel(stem.replace(new RegExp(`-${weight}$`, 'i'), '')),
            category: catId,
            pack: 'phosphor',
            license: 'MIT',
            width,
            height,
            color: false,
            body,
            tags: ['phosphor', weight, ...stem.split(/[-_]/g).filter(Boolean)],
          };
        });
      writePack(`phosphor-${weight}`, records);
    }
  }

  // 5. Remix Icons (3,229 SVGs across semantic category folders)
  {
    const baseDir = path.join(PUBLIC_DIR, 'Remix_icons');
    const records = walkCleanFiles(baseDir)
      .filter((f) => f.endsWith('.svg'))
      .map((f) => {
        const rel = path.relative(baseDir, f);
        const group = rel.split(path.sep)[0] || 'General';
        const stem = path.basename(f, '.svg');
        const { width, height, body } = extractSvgInner(fs.readFileSync(f, 'utf8'), {
          monochrome: true,
          defaultCurrentFill: true,
        });
        return {
          id: `remix-${slugify(group)}-${stem}`,
          name: stem,
          label: toHumanLabel(stem),
          category: 'remix',
          pack: 'remix',
          license: 'Apache-2.0',
          width,
          height,
          color: false,
          body,
          tags: ['remix', group.toLowerCase(), ...stem.split(/[-_]/g).filter(Boolean)],
        };
      });
    writePack('remix', records);
  }

  // 6. Lukasz 02_icons (SVG priority per pack + 4 web_design_icons PNG fallbacks)
  {
    const baseDir = path.join(PUBLIC_DIR, 'Lukasz_adam_illustrations', '02_icons');
    const records = [];
    if (fs.existsSync(baseDir)) {
      for (const packDirName of fs.readdirSync(baseDir).sort()) {
        const pDir = path.join(baseDir, packDirName);
        if (!fs.statSync(pDir).isDirectory()) continue;
        const files = walkCleanFiles(pDir);
        const svgs = files.filter((f) => f.endsWith('.svg'));
        const groupLabel = toHumanLabel(packDirName.replace(/_?icons?_?/gi, ' ').trim() || packDirName);
        if (svgs.length > 0) {
          svgs.forEach((f, idx) => {
            const stem = path.basename(f, '.svg');
            const uid = `lk-${slugify(packDirName)}-${slugify(stem)}-${idx}`;
            const raw = fs.readFileSync(f, 'utf8');
            const parsed = extractSvgInner(raw, { monochrome: false });
            const hasExplicitColor = /#[0-9a-fA-F]{3,8}|rgb\(|<style|linearGradient|radialGradient/i.test(parsed.body);
            const safeBody = hasExplicitColor
              ? namespaceIconClassesAndIds(parsed.body, uid)
              : extractSvgInner(raw, { monochrome: true, defaultCurrentFill: true }).body;
            records.push({
              id: uid,
              name: stem,
              label: /^asset\s+\d+/i.test(stem) ? `${groupLabel} ${stem.replace(/Asset\s+/i, '#')}` : toHumanLabel(stem),
              category: 'lukasz',
              pack: 'lukasz-icons',
              license: 'MIT',
              width: parsed.width,
              height: parsed.height,
              color: hasExplicitColor,
              body: safeBody,
              tags: ['lukasz', groupLabel.toLowerCase(), slugify(packDirName), ...stem.split(/[-_\s]+/g).filter(Boolean)],
            });
          });
        } else {
          const pngs = files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
          pngs.forEach((f, idx) => {
            const buf = fs.readFileSync(f);
            const dims = parsePngDimensions(buf);
            const stem = path.basename(f, path.extname(f));
            const b64 = buf.toString('base64');
            records.push({
              id: `lk-${slugify(packDirName)}-${slugify(stem)}-${idx}`,
              name: stem,
              label: toHumanLabel(stem),
              category: 'lukasz',
              pack: 'lukasz-icons',
              license: 'MIT',
              width: dims.width,
              height: dims.height,
              color: true,
              body: `<image href="data:image/png;base64,${b64}" width="${dims.width}" height="${dims.height}"/>`,
              tags: ['lukasz', groupLabel.toLowerCase(), slugify(packDirName)],
            });
          });
        }
      }
    }
    writePack('lukasz', records);
  }

  const nextManifest = {
    ...existingManifest,
    ...addedCounts,
  };
  fs.writeFileSync(ICON_MANIFEST_PATH, JSON.stringify(nextManifest, null, 2) + '\n');
  return addedCounts;
}

function measureDir(dir) {
  let bytes = 0;
  let files = 0;
  for (const f of walkCleanFiles(dir)) {
    bytes += fs.statSync(f).size;
    files++;
  }
  return { files, mb: (bytes / 1024 / 1024).toFixed(2) };
}

console.log('1) Deleting public/Iphone-12-mockups-free (.fig file)...');
rmSafe(path.join(PUBLIC_DIR, 'Iphone-12-mockups-free'));

console.log('2) Sorting & deduplicating Illustrations into public/illustrations/...');
const illustManifest = cleanIllustrations();
console.log(`   Indexed ${illustManifest.total} illustrations across ${illustManifest.packs.length} packs.`);
for (const p of illustManifest.packs) {
  const stats = measureDir(path.join(ILLUST_OUT, p.id));
  console.log(`   - ${p.id}: ${stats.files} files (${stats.mb} MB), ${p.count} catalog items`);
}

console.log('3) Packing SVG Icon sets + migrated Audio icons into public/icon-library/...');
const iconCounts = packIcons();
console.log('   Packed icon counts:', iconCounts);

console.log('4) Removing original unsorted source directories in public/...');
for (const oldDir of [
  'feather_icons',
  'ionicons_icons',
  'Phosphors_SVG_icons',
  'Remix_icons',
  'Humaans_Illustrations',
  'OpenPeeps_Illustrations',
  'Transhumans_Illuatrations',
  'IraDesign_Illustrations',
  'Lukasz_adam_illustrations',
  'humanities-free_Illustrations',
  'Faticons-devices_Illustrations',
  'Faticons-medicine_Illustrations',
]) {
  rmSafe(path.join(PUBLIC_DIR, oldDir));
}
console.log('Done!');
