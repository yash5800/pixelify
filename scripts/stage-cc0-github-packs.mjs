#!/usr/bin/env node
/**
 * Extract, validate, and manifest verified MIT / CC0-1.0 GitHub asset repos
 * from /tmp/pixelify-cc0-src/ into gitignored staging folders under Real_Assests/:
 *   - Real_Assests/fluentui-emoji/     (MIT — Microsoft Fluent UI Emoji: 3D PNG + Color/Flat/High Contrast SVG)
 *   - Real_Assests/free-gophers-pack/  (CC0-1.0 — MariaLetta Free Gophers Pack: SVG + PNG)
 *   - Real_Assests/open-doodles/       (CC0-1.0 artwork / MIT wrapper — 33 Open Doodles SVGs)
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { findDangerousSvgConstructs } from './svg-safety.mjs';

const ROOT = process.cwd();
const SRC_ROOT = '/tmp/pixelify-cc0-src';
const REAL_ASSETS = path.join(ROOT, 'Real_Assests');
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function validateSvgText(txt) {
  if (!/<svg[\s>]/i.test(txt) || !/<\/svg\s*>/i.test(txt)) {
    return { ok: false, reason: 'missing <svg>...</svg> root tags' };
  }
  const issues = findDangerousSvgConstructs(txt);
  if (issues.length > 0) {
    return { ok: false, reason: `unsafe SVG constructs: ${issues.join(', ')}` };
  }
  return { ok: true };
}

function writeBufferValidated(outRoot, relPath, buf, manifestFiles, quarantined, meta = {}) {
  const ext = path.extname(relPath).toLowerCase();
  if (buf.length === 0) {
    quarantined.push({ path: relPath, reason: 'empty file' });
    return 0;
  }
  if (ext === '.png') {
    if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
      quarantined.push({ path: relPath, reason: 'invalid PNG header' });
      return 0;
    }
  } else if (ext === '.svg') {
    const check = validateSvgText(buf.toString('utf8'));
    if (!check.ok) {
      quarantined.push({ path: relPath, reason: check.reason });
      return 0;
    }
  }
  const abs = path.join(outRoot, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
  manifestFiles.push({
    ...meta,
    path: relPath,
    format: ext.slice(1),
    bytes: buf.length,
    sha256: sha256(buf),
  });
  return buf.length;
}

function slugify(name) {
  return name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function stageOpenDoodles() {
  const srcDir = path.join(SRC_ROOT, 'react-open-doodles');
  const compDir = path.join(srcDir, 'src/components');
  const outRoot = path.join(REAL_ASSETS, 'open-doodles');
  if (!fs.existsSync(compDir)) {
    console.log('Skipping open-doodles (source not cloned)');
    return null;
  }
  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(outRoot, { recursive: true });

  const attrMap = {
    fillRule: 'fill-rule',
    clipRule: 'clip-rule',
    clipPath: 'clip-path',
    strokeWidth: 'stroke-width',
    strokeLinecap: 'stroke-linecap',
    strokeLinejoin: 'stroke-linejoin',
    strokeMiterlimit: 'stroke-miterlimit',
    strokeDasharray: 'stroke-dasharray',
    strokeDashoffset: 'stroke-dashoffset',
    strokeOpacity: 'stroke-opacity',
    fillOpacity: 'fill-opacity',
    stopColor: 'stop-color',
    stopOpacity: 'stop-opacity',
    colorInterpolationFilters: 'color-interpolation-filters',
    xmlnsXlink: 'xmlns:xlink',
    xlinkHref: 'xlink:href',
    className: 'class',
  };

  const manifestFiles = [];
  const quarantined = [];
  let totalBytes = 0;

  for (const file of fs.readdirSync(compDir).filter((f) => f.endsWith('.tsx')).sort()) {
    const raw = fs.readFileSync(path.join(compDir, file), 'utf8');
    const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) {
      quarantined.push({ path: file, reason: 'could not extract <svg>...</svg>' });
      continue;
    }
    let svg = match[0];
    svg = svg.replace(/\{ink\}/g, '"#000000"').replace(/\{accent\}/g, '"#FF5678"');
    for (const [jsxAttr, svgAttr] of Object.entries(attrMap)) {
      svg = svg.replace(new RegExp(`\\b${jsxAttr}=`, 'g'), `${svgAttr}=`);
    }
    // Remove bare JSX numeric props like strokeWidth={2} -> stroke-width="2"
    svg = svg.replace(/=\{\s*"([^"]*)"\s*\}/g, '="$1"');
    svg = svg.replace(/=\{\s*([0-9.]+)\s*\}/g, '="$1"');
    if (!/\bxmlns=/.test(svg)) {
      svg = svg.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const baseName = file.replace(/Doodle\.tsx$/i, '').replace(/\.tsx$/i, '');
    const kebab = baseName.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    const relPath = `svg/${kebab}.svg`;
    totalBytes += writeBufferValidated(outRoot, relPath, Buffer.from(svg, 'utf8'), manifestFiles, quarantined, {
      name: baseName,
    });
  }

  fs.copyFileSync(path.join(srcDir, 'LICENSE'), path.join(outRoot, 'LICENSE'));
  const manifest = {
    source: 'open-doodles',
    upstreamRepo: 'https://github.com/lunahq/react-open-doodles',
    artworkOrigin: 'https://www.opendoodles.com (Pablo Stanley)',
    license: { id: 'CC0-1.0', wrapper: 'MIT' },
    totalFiles: manifestFiles.length,
    totalBytes,
    quarantinedCount: quarantined.length,
    quarantined,
    files: manifestFiles,
  };
  fs.writeFileSync(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(
    path.join(outRoot, 'README.md'),
    `# Open Doodles (CC0 1.0)\n\n- **Artwork:** Pablo Stanley — https://www.opendoodles.com (CC0 1.0 Universal)\n- **Extracted from:** https://github.com/lunahq/react-open-doodles (MIT wrapper)\n- **Files:** ${manifestFiles.length} standalone SVGs (${formatBytes(totalBytes)})\n- **Quarantined:** ${quarantined.length}\n- **Status:** Temporary gitignored staging folder for Hugging Face upload.\n`,
  );
  console.log(`open-doodles: ${manifestFiles.length} SVGs (${formatBytes(totalBytes)}), ${quarantined.length} quarantined`);
  return manifest;
}

function stageFreeGophers() {
  const srcDir = path.join(SRC_ROOT, 'free-gophers-pack');
  const outRoot = path.join(REAL_ASSETS, 'free-gophers-pack');
  if (!fs.existsSync(srcDir)) {
    console.log('Skipping free-gophers-pack (source not cloned)');
    return null;
  }
  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(outRoot, { recursive: true });

  const manifestFiles = [];
  const quarantined = [];
  let totalBytes = 0;

  for (const section of ['characters', 'illustrations', 'goroutines']) {
    const secDir = path.join(srcDir, section);
    for (const full of walkFiles(secDir).sort()) {
      const ext = path.extname(full).toLowerCase();
      if (ext !== '.svg' && ext !== '.png') continue;
      const relFromSec = path.relative(secDir, full).split(path.sep).join('/');
      const relPath = `${section}/${relFromSec}`;
      const buf = fs.readFileSync(full);
      totalBytes += writeBufferValidated(outRoot, relPath, buf, manifestFiles, quarantined, {
        section,
        name: path.basename(full, ext),
      });
    }
  }

  fs.copyFileSync(path.join(srcDir, 'LICENSE'), path.join(outRoot, 'LICENSE'));
  const manifest = {
    source: 'free-gophers-pack',
    upstreamRepo: 'https://github.com/MariaLetta/free-gophers-pack',
    license: { id: 'CC0-1.0', name: 'CC0 1.0 Universal', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    totalFiles: manifestFiles.length,
    totalBytes,
    quarantinedCount: quarantined.length,
    quarantined,
    files: manifestFiles,
  };
  fs.writeFileSync(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(
    path.join(outRoot, 'README.md'),
    `# Free Gophers Pack (CC0 1.0)\n\n- **Source:** https://github.com/MariaLetta/free-gophers-pack\n- **License:** CC0 1.0 Universal (see \`LICENSE\`)\n- **Files:** ${manifestFiles.length} SVG/PNG assets (${formatBytes(totalBytes)})\n- **Quarantined:** ${quarantined.length}\n- **Status:** Temporary gitignored staging folder for Hugging Face upload.\n`,
  );
  console.log(`free-gophers-pack: ${manifestFiles.length} files (${formatBytes(totalBytes)}), ${quarantined.length} quarantined`);
  return manifest;
}

function stageFluentEmoji() {
  const srcDir = path.join(SRC_ROOT, 'fluentui-emoji');
  const assetsDir = path.join(srcDir, 'assets');
  const outRoot = path.join(REAL_ASSETS, 'fluentui-emoji');
  if (!fs.existsSync(assetsDir)) {
    console.log('Skipping fluentui-emoji (source not cloned)');
    return null;
  }
  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(outRoot, { recursive: true });

  const manifestFiles = [];
  const quarantined = [];
  let totalBytes = 0;

  const emojiDirs = fs
    .readdirSync(assetsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const emojiName of emojiDirs) {
    const eDir = path.join(assetsDir, emojiName);
    const slug = slugify(emojiName);
    let metadata = null;
    const metaPath = path.join(eDir, 'metadata.json');
    if (fs.existsSync(metaPath)) {
      try {
        metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      } catch {
        metadata = null;
      }
    }

    for (const full of walkFiles(eDir).sort()) {
      const ext = path.extname(full).toLowerCase();
      if (ext !== '.svg' && ext !== '.png') continue;
      const rel = path.relative(eDir, full).split(path.sep);
      // Either <Style>/<file> or <SkinTone>/<Style>/<file>
      let skinTone = 'default';
      let style = '';
      if (rel.length === 2) {
        style = slugify(rel[0]);
      } else if (rel.length === 3) {
        skinTone = slugify(rel[0]);
        style = slugify(rel[1]);
      } else {
        continue;
      }
      const outName = skinTone === 'default' ? `${slug}${ext}` : `${slug}--${skinTone}${ext}`;
      const relPath = path.posix.join(style, outName);
      const buf = fs.readFileSync(full);
      totalBytes += writeBufferValidated(outRoot, relPath, buf, manifestFiles, quarantined, {
        name: emojiName,
        slug,
        style,
        skinTone,
        group: metadata?.group || null,
        unicode: metadata?.unicode || null,
      });
    }
  }

  fs.copyFileSync(path.join(srcDir, 'LICENSE'), path.join(outRoot, 'LICENSE'));
  const byStyle = {};
  for (const f of manifestFiles) byStyle[f.style] = (byStyle[f.style] || 0) + 1;
  const manifest = {
    source: 'fluentui-emoji',
    upstreamRepo: 'https://github.com/microsoft/fluentui-emoji',
    license: { id: 'MIT', holder: 'Copyright (c) Microsoft Corporation', url: 'https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE' },
    totalEmojis: emojiDirs.length,
    totalFiles: manifestFiles.length,
    byStyle,
    totalBytes,
    quarantinedCount: quarantined.length,
    quarantined,
    files: manifestFiles,
  };
  fs.writeFileSync(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(
    path.join(outRoot, 'README.md'),
    `# Microsoft Fluent UI Emoji (MIT)\n\n- **Source:** https://github.com/microsoft/fluentui-emoji\n- **License:** MIT License (Copyright (c) Microsoft Corporation — see \`LICENSE\`)\n- **Emoji entries:** ${emojiDirs.length}\n- **Files:** ${manifestFiles.length} (${formatBytes(totalBytes)})\n- **By style:** ${Object.entries(byStyle).map(([k, v]) => `\`${k}\`: ${v}`).join(', ')}\n- **Quarantined:** ${quarantined.length}\n- **Status:** Temporary gitignored staging folder for Hugging Face upload.\n`,
  );
  console.log(`fluentui-emoji: ${manifestFiles.length} files (${formatBytes(totalBytes)}), byStyle=${JSON.stringify(byStyle)}, ${quarantined.length} quarantined`);
  return manifest;
}

stageOpenDoodles();
stageFreeGophers();
stageFluentEmoji();
