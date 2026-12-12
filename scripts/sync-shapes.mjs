import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { shapes as coolshapesMap } from '../node_modules/coolshapes-react/dist/esm/coolshapes.js';

const require = createRequire(import.meta.url);
const blobshape = require('blobshape');

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'shapes');
const REAL_SHAPES_DIR = path.join(ROOT, 'Real_Assests', 'Shapes');

const BLOB_GRADIENTS = [
  ['#0099ff', '#6a4cf5'],
  ['#d44df0', '#6a4cf5'],
  ['#ff5577', '#ff7a3d'],
  ['#22c55e', '#0099ff'],
  ['#f59e0b', '#ff5577'],
  ['#38bdf8', '#8b5cf6'],
  ['#ec4899', '#8b5cf6'],
  ['#14b8a6', '#3b82f6'],
];

function capitalize(value) {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function extractViewBox(svg, fallback = '0 0 200 200') {
  const match = /\bviewBox="([^"]+)"/i.exec(svg);
  if (match) return match[1];
  const wMatch = /\bwidth="(\d+(?:\.\d+)?)"/i.exec(svg);
  const hMatch = /\bheight="(\d+(?:\.\d+)?)"/i.exec(svg);
  if (wMatch && hMatch) return `0 0 ${wMatch[1]} ${hMatch[1]}`;
  return fallback;
}

function normalizeSvg(svg, fallbackViewBox = '0 0 200 200') {
  let out = svg.trim();
  const vb = extractViewBox(out, fallbackViewBox);
  if (!/\bviewBox="/i.test(out)) {
    out = out.replace(/<svg\b/i, `<svg viewBox="${vb}"`);
  }
  // Remove fixed pixel width/height attributes on root <svg> so CSS/canvas controls sizing cleanly
  out = out.replace(/(<svg\b[^>]*?)\s+width="[^"]*"/i, '$1');
  out = out.replace(/(<svg\b[^>]*?)\s+height="[^"]*"/i, '$1');
  // Normalize single-quoted id='...' to double quotes so per-layer namespacing catches every id
  out = out.replace(/\sid='([^']+)'/g, ' id="$1"');
  return { svg: out, viewBox: vb };
}

function naturalFileSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const manifest = [];
  const coolshapesPack = {};
  const shaapeNormalPack = {};
  const shaapeGradientPack = {};
  const shaapeGrainyPack = {};
  const contentShapesPack = {};
  const svgShapesPack = {};
  const blobsPack = {};

  // 1. Coolshapes (coolshapes-react: 115 abstract shapes with grainy gradients)
  for (const [type, list] of Object.entries(coolshapesMap)) {
    list.forEach((ShapeComp, idx) => {
      const raw = renderToStaticMarkup(
        React.createElement(ShapeComp, { size: 200, noise: true })
      );
      const { svg, viewBox } = normalizeSvg(raw, '0 0 200 200');
      const id = `cool-${type}-${idx}`;
      coolshapesPack[id] = svg;
      manifest.push({
        id,
        source: 'coolshapes',
        category: capitalize(type),
        label: `${capitalize(type)} ${idx + 1}`,
        viewBox,
        packKey: 'coolshapes',
        coolshapeType: type,
        coolshapeIndex: idx,
        hasNoise: true,
      });
    });
  }

  // 2. Shaape (Real_Assests/Shapes/shaape.co: normal, gradient, grainy)
  const shaapeDir = path.join(REAL_SHAPES_DIR, 'shaape.co');
  const shaapeNormalDir = path.join(shaapeDir, 'normal');
  const shaapeGradientDir = path.join(shaapeDir, 'gradient');
  const shaapeGrainyDir = path.join(shaapeDir, 'grainy');
  if (fs.existsSync(shaapeNormalDir)) {
    const files = fs
      .readdirSync(shaapeNormalDir)
      .filter((f) => f.endsWith('.svg') && !f.startsWith('._'))
      .sort(naturalFileSort);

    for (const file of files) {
      const baseName = file.replace(/\.svg$/i, '');
      const parts = baseName.split('_');
      const category = parts[0] || 'Abstract';
      const label = parts.join(' ');
      const id = `shaape-${baseName}`;

      const normalPath = path.join(shaapeNormalDir, file);
      const gradientPath = path.join(shaapeGradientDir, file);
      const grainyPath = path.join(shaapeGrainyDir, file);

      let vb = '0 0 200 200';
      if (fs.existsSync(normalPath)) {
        const res = normalizeSvg(fs.readFileSync(normalPath, 'utf8'), '0 0 200 200');
        shaapeNormalPack[id] = res.svg;
        vb = res.viewBox;
      }
      if (fs.existsSync(gradientPath)) {
        const res = normalizeSvg(fs.readFileSync(gradientPath, 'utf8'), vb);
        shaapeGradientPack[id] = res.svg;
        vb = res.viewBox;
      }
      if (fs.existsSync(grainyPath)) {
        const res = normalizeSvg(fs.readFileSync(grainyPath, 'utf8'), vb);
        shaapeGrainyPack[id] = res.svg;
        vb = res.viewBox;
      }

      manifest.push({
        id,
        source: 'shaape',
        category,
        label,
        viewBox: vb,
        packKey: 'shaape-grainy',
        shaapeBaseName: baseName,
      });
    }
  }

  // 3. ContentShapes (Real_Assests/Shapes/shapes_contentshapes: 72 geometric SVGs)
  const contentDir = path.join(REAL_SHAPES_DIR, 'shapes_contentshapes');
  if (fs.existsSync(contentDir)) {
    const files = fs
      .readdirSync(contentDir)
      .filter((f) => f.endsWith('.svg') && !f.startsWith('._') && f !== '__MACOSX')
      .sort(naturalFileSort);

    for (const file of files) {
      const raw = fs.readFileSync(path.join(contentDir, file), 'utf8');
      const base = file.replace(/\.svg$/i, '');
      const num = base.replace(/[^0-9]/g, '') || base;
      const id = `contentshapes-${num}`;
      const monochromeRaw = raw
        .replace(/fill="rgb\(\s*84\s*,\s*84\s*,\s*84\s*\)"/gi, 'fill="currentColor"')
        .replace(/fill="#545454"/gi, 'fill="currentColor"');
      const { svg, viewBox } = normalizeSvg(monochromeRaw, '0 0 256 256');
      contentShapesPack[id] = svg;
      manifest.push({
        id,
        source: 'contentshapes',
        category: 'Geometric',
        label: base,
        viewBox,
        packKey: 'contentshapes',
        monochrome: true,
      });
    }
  }

  // 4. SVGShapes (anup-a/svg.shapes vendored in Real_Assests/Shapes/svg-shapes)
  const svgShapesDir = path.join(REAL_SHAPES_DIR, 'svg-shapes');
  const svgJsonPath = path.join(svgShapesDir, 'svg.json');
  const presetsJsonPath = path.join(svgShapesDir, 'presets.json');
  if (fs.existsSync(svgJsonPath)) {
    const svgMap = JSON.parse(fs.readFileSync(svgJsonPath, 'utf8'));
    const rawPresets = fs.existsSync(presetsJsonPath)
      ? JSON.parse(fs.readFileSync(presetsJsonPath, 'utf8'))
      : [];
    const vibrantPresets = rawPresets.filter((stops) => {
      const colors = stops.map((s) => String(s.color || '').toLowerCase());
      return !colors.every((c) => ['#fff', '#ffffff', '#f9f9f9', '#fffccc', '#d5dee7', '#e9defa'].includes(c));
    });
    const palette = vibrantPresets.length > 0
      ? vibrantPresets
      : BLOB_GRADIENTS.map(([a, b]) => [
          { color: a, pos: 0 },
          { color: b, pos: 100 },
        ]);

    const keys = Object.keys(svgMap).sort(naturalFileSort);
    keys.forEach((key, index) => {
      const raw = svgMap[key];
      const base = key.replace(/\.svg$/i, '');
      const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const id = `svgshapes-${slug}`;
      const hasOriginalGradient = /<linearGradient|<radialGradient|fill="url\(#/i.test(raw);
      let tinted = raw;
      if (!hasOriginalGradient) {
        const gradId = `svgshapes_grad_${index}`;
        const stops = palette[index % palette.length];
        const stopsXml = stops
          .map((s) => `<stop offset="${s.pos ?? 0}%" stop-color="${s.color}"/>`)
          .join('');
        const defs = `<defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">${stopsXml}</linearGradient></defs>`;
        tinted = raw.replace(/fill="#(?:fff|ffffff|000|000000)"/gi, `fill="url(#${gradId})"`);
        if (!tinted.includes(`url(#${gradId})`)) {
          tinted = tinted.replace(
            /<(path|circle|rect|ellipse|polygon)\b([^>]*?)(\/?)>/gi,
            (full, tag, attrs, selfClose) =>
              /\bfill=/i.test(attrs) ? full : `<${tag}${attrs} fill="url(#${gradId})"${selfClose}>`
          );
        }
        tinted = tinted.replace(/<svg\b([^>]*)>/i, `<svg$1>${defs}`);
      }
      const { svg, viewBox } = normalizeSvg(tinted, '0 0 64 64');
      svgShapesPack[id] = svg;
      manifest.push({
        id,
        source: 'svgshapes',
        category: base.toLowerCase().startsWith('vector') ? 'Organic' : 'Abstract',
        label: base.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        viewBox,
        packKey: 'svgshapes',
      });
    });
  }

  // 5. Blobs (blobshape MIT procedural organic blobs)
  for (let i = 0; i < 24; i += 1) {
    const edges = 5 + (i % 5);
    const growth = 4 + (i % 4);
    const seed = 110 + i * 37;
    const { path: d } = blobshape({ size: 200, growth, edges, seed });
    const [c1, c2] = BLOB_GRADIENTS[i % BLOB_GRADIENTS.length];
    const id = `blobs-${i + 1}`;
    const gradId = `blob_grad_${i + 1}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none"><defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><path d="${d}" fill="url(#${gradId})"/></svg>`;
    blobsPack[id] = svg;
    manifest.push({
      id,
      source: 'blobs',
      category: 'Organic',
      label: `Blob ${i + 1}`,
      viewBox: '0 0 200 200',
      packKey: 'blobs',
    });
  }

  const packs = {
    'manifest.json': manifest,
    'pack-coolshapes.json': coolshapesPack,
    'pack-shaape-normal.json': shaapeNormalPack,
    'pack-shaape-gradient.json': shaapeGradientPack,
    'pack-shaape-grainy.json': shaapeGrainyPack,
    'pack-contentshapes.json': contentShapesPack,
    'pack-svgshapes.json': svgShapesPack,
    'pack-blobs.json': blobsPack,
  };

  for (const [filename, payload] of Object.entries(packs)) {
    fs.writeFileSync(path.join(OUT_DIR, filename), JSON.stringify(payload));
  }

  console.log(
    `[sync-shapes] Synced ${manifest.length} shapes -> public/shapes/ (${Object.keys(coolshapesPack).length} coolshapes, ${Object.keys(shaapeNormalPack).length} shaape x3, ${Object.keys(contentShapesPack).length} contentshapes, ${Object.keys(svgShapesPack).length} svgshapes, ${Object.keys(blobsPack).length} blobs)`
  );
}

main();
