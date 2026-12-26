#!/usr/bin/env node
/**
 * Download CC0 1.0 open-source asset collections into separate staging folders
 * under Real_Assests/ (gitignored, intended for Hugging Face upload).
 *
 * Supported CC0 sources:
 *   - kitbitz.art  (CC0 1.0 Universal — SVG + PNG 1x + PNG 2x across 13 kits)
 *   - 3dicons.co   (CC0 1.0 Universal — 211 icons x 3 angles x 4 styles, 2400px PNG)
 *
 * Restricted sources intentionally NOT supported:
 *   - undraw.co         (explicitly bans scraping, bulk download, packs, app bundling, AI/ML)
 *   - ilu.graphics      (bans packaging as a competing vector library / stock pack)
 *   - svghub.vercel.app (CC BY-NC 4.0 + contradictory "no derivative work" clause)
 *
 * Usage:
 *   node scripts/download-open-assets.mjs --dry-run
 *   node scripts/download-open-assets.mjs --source kitbitz
 *   node scripts/download-open-assets.mjs --source 3dicons --3dicons-size 2400
 *   node scripts/download-open-assets.mjs --source all
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { findDangerousSvgConstructs } from './svg-safety.mjs';

const ROOT = process.cwd();
const REAL_ASSETS_DIR = path.join(ROOT, 'Real_Assests');

const KITBITZ_CATALOG_URL = 'https://kitbitz.art/catalog.v1.json';
const KITBITZ_OUT_DIR = path.join(REAL_ASSETS_DIR, 'kitbitz.art');

const THREEDICONS_CATALOG_URL = 'https://3dicons.co/api/icons';
const THREEDICONS_DOWNLOAD_BASE = 'https://3dicons.co/api/icon/download';
const THREEDICONS_OUT_DIR = path.join(REAL_ASSETS_DIR, '3dicons.co');

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CC0_TEXT = `CC0 1.0 Universal (Public Domain Dedication)
https://creativecommons.org/publicdomain/zero/1.0/

The artwork in this directory was published under CC0 1.0 Universal by its
original creators. You can copy, modify, distribute, and perform the work,
even for commercial purposes, all without asking permission.
`;

function parseArgs(argv) {
  const opts = {
    source: 'all',
    kitbitzFormats: new Set(['svg', 'png1x', 'png2x']),
    styles: new Set(['color', 'clay', 'gradient', 'premium']),
    angles: new Set(['front', 'iso', 'dynamic']),
    size: '2400',
    modelsOnly: false,
    concurrency: 8,
    apiConcurrency: 2,
    dryRun: false,
    force: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--3dicons-models') opts.modelsOnly = true;
    else if (arg === '--source' && argv[i + 1]) opts.source = argv[++i];
    else if (arg === '--kitbitz-formats' && argv[i + 1]) {
      opts.kitbitzFormats = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--3dicons-styles' && argv[i + 1]) {
      opts.styles = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--3dicons-angles' && argv[i + 1]) {
      opts.angles = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--3dicons-size' && argv[i + 1]) {
      opts.size = argv[++i].trim();
    } else if (arg === '--concurrency' && argv[i + 1]) {
      opts.concurrency = Math.max(1, Math.min(20, Number.parseInt(argv[++i], 10) || 8));
    } else if (arg === '--api-concurrency' && argv[i + 1]) {
      opts.apiConcurrency = Math.max(1, Math.min(6, Number.parseInt(argv[++i], 10) || 2));
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }
  if (!['all', 'kitbitz', '3dicons'].includes(opts.source)) {
    throw new Error(`Invalid --source "${opts.source}". Expected all, kitbitz, or 3dicons.`);
  }
  return opts;
}

function sanitizeSegment(seg) {
  const cleaned = String(seg || '')
    .replaceAll('\0', '')
    .replace(/[<>:"|?*]/g, '_')
    .replace(/[/\\]+/g, '_')
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new Error(`Unsafe path segment: ${JSON.stringify(seg)}`);
  }
  return cleaned;
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isValidPng(buf) {
  return buf.length >= 8 && buf.subarray(0, 8).equals(PNG_MAGIC);
}

function isValidSvg(buf) {
  const text = buf.toString('utf8');
  if (!/<svg[\s>]/i.test(text) || !/<\/svg\s*>/i.test(text)) {
    return { ok: false, reason: 'missing <svg>...</svg> root tags' };
  }
  const issues = findDangerousSvgConstructs(text);
  if (issues.length > 0) {
    return { ok: false, reason: `unsafe SVG constructs: ${issues.join(', ')}` };
  }
  return { ok: true };
}

function validateBuffer(filePath, buf) {
  if (buf.length === 0) return { ok: false, reason: 'empty file' };
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') {
    return isValidPng(buf) ? { ok: true } : { ok: false, reason: 'invalid PNG header' };
  }
  if (ext === '.svg') {
    return isValidSvg(buf);
  }
  return { ok: true };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, { retries = 4, timeoutMs = 45000 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'pixelify-cc0-asset-sync/1.0' },
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        clearTimeout(timer);
        return buf;
      }
      const retryable = res.status === 429 || (res.status >= 500 && res.status <= 599);
      lastErr = new Error(`HTTP ${res.status} for ${url}`);
      if (!retryable || attempt === retries) {
        clearTimeout(timer);
        throw lastErr;
      }
      const retryAfter = Number.parseInt(res.headers.get('retry-after') || '', 10);
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 30000)
        : 1000 * 2 ** attempt + Math.floor(Math.random() * 400);
      clearTimeout(timer);
      await sleep(waitMs);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt === retries) throw lastErr;
      await sleep(1000 * 2 ** attempt + Math.floor(Math.random() * 400));
    }
  }
  throw lastErr;
}

async function fetchJsonWithRetry(url, opts) {
  const buf = await fetchWithRetry(url, opts);
  return JSON.parse(buf.toString('utf8'));
}

function writeFileAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, content);
  fs.renameSync(tmpPath, filePath);
}

async function runPool(items, concurrency, worker) {
  let cursor = 0;
  const results = new Array(items.length);
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function deriveKitbitzFilename(asset, formatKey, urlStr) {
  // Prefer the actual basename from the CDN URL (preserves original casing & @2x suffix)
  const parsed = new URL(urlStr);
  const rawBase = decodeURIComponent(path.basename(parsed.pathname));
  if (rawBase && (rawBase.endsWith('.svg') || rawBase.endsWith('.png'))) {
    return sanitizeSegment(rawBase);
  }
  const safeName = sanitizeSegment(asset.name);
  if (formatKey === 'svg') return `${safeName}.svg`;
  if (formatKey === 'png2x') return `${safeName}@2x.png`;
  return `${safeName}.png`;
}

async function downloadKitbitz(opts) {
  console.log('\n=== Kitbitz (kitbitz.art) — CC0 1.0 ===');
  const catalog = await fetchJsonWithRetry(KITBITZ_CATALOG_URL, { timeoutMs: 60000 });
  const assets = catalog.assets || [];
  console.log(
    `Catalog v${catalog.schemaVersion} generated ${catalog.generatedAt}: ${assets.length} assets across ${catalog.totalKits} kits`,
  );

  const tasks = [];
  for (const asset of assets) {
    const kitDir = sanitizeSegment(asset.kit);
    for (const formatKey of ['svg', 'png1x', 'png2x']) {
      if (!opts.kitbitzFormats.has(formatKey)) continue;
      const url = asset.formats?.[formatKey];
      if (!url) continue;
      const fileName = deriveKitbitzFilename(asset, formatKey, url);
      const relPath = path.posix.join(kitDir, fileName);
      tasks.push({
        assetId: asset.assetId,
        name: asset.name,
        kit: asset.kit,
        category: asset.category || null,
        tags: asset.tags || [],
        format: formatKey,
        url,
        relPath,
        absPath: path.join(KITBITZ_OUT_DIR, relPath),
      });
    }
  }

  console.log(`Planned Kitbitz downloads: ${tasks.length} files (formats: ${[...opts.kitbitzFormats].join(', ')})`);
  if (opts.dryRun) {
    console.log('Dry run — sample tasks:', tasks.slice(0, 5).map((t) => `${t.relPath} <- ${t.url}`));
    return { source: 'kitbitz.art', planned: tasks.length, ok: 0, skipped: 0, failed: 0 };
  }

  fs.mkdirSync(KITBITZ_OUT_DIR, { recursive: true });
  writeFileAtomic(path.join(KITBITZ_OUT_DIR, 'catalog.v1.json'), JSON.stringify(catalog, null, 2));
  writeFileAtomic(path.join(KITBITZ_OUT_DIR, 'LICENSE'), `${CC0_TEXT}\nSource: https://kitbitz.art/docs/license\nNote: CC0 applies to the illustration artwork only, not website/plugin/MCP software code.\n`);

  let done = 0;
  let downloaded = 0;
  let reused = 0;
  let failed = 0;
  let totalBytes = 0;
  const failures = [];
  const manifestFiles = [];

  await runPool(tasks, opts.concurrency, async (task) => {
    try {
      if (!opts.force && fs.existsSync(task.absPath)) {
        const existing = fs.readFileSync(task.absPath);
        const check = validateBuffer(task.absPath, existing);
        if (check.ok) {
          reused += 1;
          totalBytes += existing.length;
          manifestFiles.push({
            assetId: task.assetId,
            name: task.name,
            kit: task.kit,
            category: task.category,
            format: task.format,
            path: task.relPath,
            sourceUrl: task.url,
            bytes: existing.length,
            sha256: sha256(existing),
          });
          done += 1;
          if (done % 500 === 0 || done === tasks.length) {
            console.log(`  [kitbitz] ${done}/${tasks.length} (new: ${downloaded}, reused: ${reused}, failed: ${failed}, ${formatBytes(totalBytes)})`);
          }
          return;
        }
      }

      const buf = await fetchWithRetry(task.url, { retries: 4, timeoutMs: 45000 });
      const check = validateBuffer(task.absPath, buf);
      if (!check.ok) {
        throw new Error(`validation failed: ${check.reason}`);
      }
      writeFileAtomic(task.absPath, buf);
      downloaded += 1;
      totalBytes += buf.length;
      manifestFiles.push({
        assetId: task.assetId,
        name: task.name,
        kit: task.kit,
        category: task.category,
        format: task.format,
        path: task.relPath,
        sourceUrl: task.url,
        bytes: buf.length,
        sha256: sha256(buf),
      });
    } catch (err) {
      failed += 1;
      failures.push({ relPath: task.relPath, url: task.url, error: String(err.message || err) });
    }
    done += 1;
    if (done % 250 === 0 || done === tasks.length) {
      console.log(`  [kitbitz] ${done}/${tasks.length} (new: ${downloaded}, reused: ${reused}, failed: ${failed}, ${formatBytes(totalBytes)})`);
    }
  });

  manifestFiles.sort((a, b) => a.path.localeCompare(b.path));
  const manifest = {
    source: 'kitbitz.art',
    license: catalog.license || {
      id: 'CC0-1.0',
      name: 'CC0 1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
    catalogUrl: KITBITZ_CATALOG_URL,
    catalogGeneratedAt: catalog.generatedAt,
    assetRepository: catalog.source?.assetRepository || null,
    assetRevision: catalog.source?.assetRevision || null,
    formatsRequested: [...opts.kitbitzFormats],
    downloadedAt: new Date().toISOString(),
    totalFiles: manifestFiles.length,
    totalBytes,
    failedCount: failures.length,
    failures,
    files: manifestFiles,
  };
  writeFileAtomic(path.join(KITBITZ_OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  const readme = `# Kitbitz Open Assets (kitbitz.art)

- **License:** CC0 1.0 Universal (artwork only — see \`LICENSE\`)
- **Catalog:** ${KITBITZ_CATALOG_URL} (generated \`${catalog.generatedAt}\`)
- **Upstream asset repository:** ${catalog.source?.assetRepository || 'N/A'} (\`${catalog.source?.assetRevision || 'N/A'}\`)
- **Formats included:** ${[...opts.kitbitzFormats].join(', ')}
- **Files:** ${manifestFiles.length} (${formatBytes(totalBytes)})
- **Failed:** ${failures.length}
- **Status:** Temporary gitignored staging folder for Hugging Face upload.
`;
  writeFileAtomic(path.join(KITBITZ_OUT_DIR, 'README.md'), readme);

  console.log(`Kitbitz complete: ${manifestFiles.length} files (${formatBytes(totalBytes)}), ${failed} failed.`);
  return { source: 'kitbitz.art', planned: tasks.length, ok: manifestFiles.length, reused, downloaded, failed, totalBytes };
}

function parse3dIconsPath(rawPath) {
  // Examples:
  //   3d005d-star/iso/color.png
  //   3d005d-star/iso/size/500/color.png
  const parts = String(rawPath || '').split('/').filter(Boolean);
  if (parts.length < 3) return null;
  const slug = parts[0];
  const angle = parts[1];
  const file = parts[parts.length - 1];
  if (!file.toLowerCase().endsWith('.png')) return null;
  const style = file.slice(0, -4);
  return { slug, angle, style, file };
}

async function download3dIcons(opts) {
  console.log('\n=== 3dicons (3dicons.co) — CC0 1.0 ===');
  const catalog = await fetchJsonWithRetry(THREEDICONS_CATALOG_URL, { timeoutMs: 60000 });
  const icons = catalog.catalog?.icons || [];
  console.log(`Catalog v${catalog.version}: ${icons.length} icons`);

  const expectedCount = icons.length * opts.styles.size * opts.angles.size;
  console.log(
    `Planned 3dicons downloads: up to ${expectedCount} PNG files (styles: ${[...opts.styles].join(', ')}; angles: ${[...opts.angles].join(', ')}; size: ${opts.size})`,
  );

  if (opts.dryRun) {
    console.log('Dry run — sample icons:', icons.slice(0, 5).map((i) => `${i.slug} (${i.icon_id})`));
    return { source: '3dicons.co', planned: expectedCount, ok: 0, skipped: 0, failed: 0 };
  }

  fs.mkdirSync(THREEDICONS_OUT_DIR, { recursive: true });
  writeFileAtomic(path.join(THREEDICONS_OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2));
  writeFileAtomic(path.join(THREEDICONS_OUT_DIR, 'LICENSE'), `${CC0_TEXT}\nSource: https://3dicons.co/about\nCreator: Vijay Verma / Overlayz Studio\n`);

  let iconsProcessed = 0;
  let downloaded = 0;
  let reused = 0;
  let failed = 0;
  let totalBytes = 0;
  const failures = [];
  const manifestFiles = [];

  await runPool(icons, opts.apiConcurrency, async (icon) => {
    const slug = sanitizeSegment(icon.slug);

    // Check if every requested style x angle already exists cleanly on disk
    const missingCombos = [];
    for (const style of opts.styles) {
      for (const angle of opts.angles) {
        const relPath = path.posix.join(sanitizeSegment(style), sanitizeSegment(angle), `${slug}.png`);
        const absPath = path.join(THREEDICONS_OUT_DIR, relPath);
        if (!opts.force && fs.existsSync(absPath)) {
          const existing = fs.readFileSync(absPath);
          if (isValidPng(existing)) {
            reused += 1;
            totalBytes += existing.length;
            manifestFiles.push({
              iconId: icon.icon_id,
              name: icon.name,
              slug,
              tags: icon.tags || [],
              style,
              angle,
              size: opts.size,
              path: relPath,
              bytes: existing.length,
              sha256: sha256(existing),
            });
            continue;
          }
        }
        missingCombos.push({ style, angle, relPath, absPath });
      }
    }

    if (missingCombos.length > 0) {
      const apiUrl = `${THREEDICONS_DOWNLOAD_BASE}/${encodeURIComponent(icon.icon_id)}?copy=false&type=all&size=${encodeURIComponent(opts.size)}`;
      let payload;
      try {
        payload = await fetchJsonWithRetry(apiUrl, { retries: 5, timeoutMs: 45000 });
      } catch (err) {
        for (const combo of missingCombos) {
          failed += 1;
          failures.push({ relPath: combo.relPath, url: apiUrl, error: `API error: ${err.message || err}` });
        }
        iconsProcessed += 1;
        console.log(`  [3dicons] ${iconsProcessed}/${icons.length} icons (FAIL API ${slug}: ${err.message || err})`);
        return;
      }

      const signedByKey = new Map();
      for (const entry of payload.data || []) {
        const info = parse3dIconsPath(entry?.src?.path);
        const url = entry?.src?.url;
        if (!info || !url) continue;
        signedByKey.set(`${info.style}:${info.angle}`, { url, srcPath: entry.src.path });
      }

      await runPool(missingCombos, Math.min(4, opts.concurrency), async (combo) => {
        const hit = signedByKey.get(`${combo.style}:${combo.angle}`);
        if (!hit) {
          failed += 1;
          failures.push({ relPath: combo.relPath, url: apiUrl, error: `missing variant ${combo.style}/${combo.angle} in API response` });
          return;
        }
        try {
          const buf = await fetchWithRetry(hit.url, { retries: 4, timeoutMs: 90000 });
          if (!isValidPng(buf)) {
            throw new Error('invalid PNG header');
          }
          writeFileAtomic(combo.absPath, buf);
          downloaded += 1;
          totalBytes += buf.length;
          manifestFiles.push({
            iconId: icon.icon_id,
            name: icon.name,
            slug,
            tags: icon.tags || [],
            style: combo.style,
            angle: combo.angle,
            size: opts.size,
            storagePath: hit.srcPath,
            path: combo.relPath,
            bytes: buf.length,
            sha256: sha256(buf),
          });
        } catch (err) {
          failed += 1;
          failures.push({ relPath: combo.relPath, url: hit.srcPath, error: String(err.message || err) });
        }
      });
    }

    iconsProcessed += 1;
    if (iconsProcessed % 10 === 0 || iconsProcessed === icons.length) {
      console.log(`  [3dicons] ${iconsProcessed}/${icons.length} icons (new: ${downloaded}, reused: ${reused}, failed: ${failed}, ${formatBytes(totalBytes)})`);
    }
  });

  manifestFiles.sort((a, b) => a.path.localeCompare(b.path));
  const manifest = {
    source: '3dicons.co',
    license: {
      id: 'CC0-1.0',
      name: 'CC0 1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
    catalogUrl: THREEDICONS_CATALOG_URL,
    downloadApiBase: THREEDICONS_DOWNLOAD_BASE,
    sizeRequested: opts.size,
    stylesRequested: [...opts.styles],
    anglesRequested: [...opts.angles],
    downloadedAt: new Date().toISOString(),
    totalIcons: icons.length,
    totalFiles: manifestFiles.length,
    totalBytes,
    failedCount: failures.length,
    failures,
    files: manifestFiles,
  };
  writeFileAtomic(path.join(THREEDICONS_OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  const readme = `# 3dicons Open Assets (3dicons.co)

- **License:** CC0 1.0 Universal (see \`LICENSE\`)
- **Creator:** Vijay Verma / Overlayz Studio (https://3dicons.co)
- **Catalog:** ${THREEDICONS_CATALOG_URL} (${icons.length} icons)
- **Styles:** ${[...opts.styles].join(', ')}
- **Angles:** ${[...opts.angles].join(', ')}
- **Size tier requested:** \`${opts.size}\` (PNG)
- **Files:** ${manifestFiles.length} (${formatBytes(totalBytes)})
- **Failed:** ${failures.length}
- **Status:** Temporary gitignored staging folder for Hugging Face upload.
`;
  writeFileAtomic(path.join(THREEDICONS_OUT_DIR, 'README.md'), readme);

  console.log(`3dicons complete: ${manifestFiles.length} files (${formatBytes(totalBytes)}), ${failed} failed.`);
  return { source: '3dicons.co', planned: expectedCount, ok: manifestFiles.length, reused, downloaded, failed, totalBytes };
}

function isValidFbx(buf) {
  if (buf.length < 32) return false;
  const head = buf.subarray(0, 64).toString('utf8');
  return head.startsWith('Kaydara FBX Binary') || /^\s*;\s*FBX/i.test(head);
}

async function download3dIconsModels(opts) {
  console.log('\n=== 3dicons FBX Models (3dicons.co) — CC0 1.0 ===');
  const catalog = await fetchJsonWithRetry(THREEDICONS_CATALOG_URL, { timeoutMs: 60000 });
  const icons = catalog.catalog?.icons || [];
  console.log(`Catalog v${catalog.version}: ${icons.length} icons`);
  if (opts.dryRun) {
    console.log('Dry run — sample models:', icons.slice(0, 5).map((i) => `models/${i.slug}.fbx`));
    return { source: '3dicons.co-models', planned: icons.length, ok: 0, failed: 0, totalBytes: 0 };
  }

  const modelsDir = path.join(THREEDICONS_OUT_DIR, 'models');
  fs.mkdirSync(modelsDir, { recursive: true });
  writeFileAtomic(path.join(THREEDICONS_OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2));

  let done = 0;
  let downloaded = 0;
  let reused = 0;
  let failed = 0;
  let totalBytes = 0;
  const failures = [];
  const manifestFiles = [];

  await runPool(icons, opts.apiConcurrency, async (icon) => {
    const slug = sanitizeSegment(icon.slug);
    const relPath = path.posix.join('models', `${slug}.fbx`);
    const absPath = path.join(THREEDICONS_OUT_DIR, relPath);

    try {
      if (!opts.force && fs.existsSync(absPath)) {
        const existing = fs.readFileSync(absPath);
        if (isValidFbx(existing)) {
          reused += 1;
          totalBytes += existing.length;
          manifestFiles.push({
            iconId: icon.icon_id,
            name: icon.name,
            slug,
            tags: icon.tags || [],
            format: 'fbx',
            path: relPath,
            bytes: existing.length,
            sha256: sha256(existing),
          });
          done += 1;
          return;
        }
      }

      const apiUrl = `${THREEDICONS_DOWNLOAD_BASE}/${encodeURIComponent(icon.icon_id)}?copy=false&type=fbx`;
      const payload = await fetchJsonWithRetry(apiUrl, { retries: 4, timeoutMs: 45000 });
      const signedUrl = payload.data?.[0]?.src?.url;
      if (!signedUrl) {
        throw new Error(payload.error || 'missing FBX download URL');
      }
      const buf = await fetchWithRetry(signedUrl, { retries: 4, timeoutMs: 90000 });
      if (!isValidFbx(buf)) {
        throw new Error('invalid FBX header');
      }
      writeFileAtomic(absPath, buf);
      downloaded += 1;
      totalBytes += buf.length;
      manifestFiles.push({
        iconId: icon.icon_id,
        name: icon.name,
        slug,
        tags: icon.tags || [],
        format: 'fbx',
        storagePath: payload.data[0].src.path || null,
        path: relPath,
        bytes: buf.length,
        sha256: sha256(buf),
      });
    } catch (err) {
      failed += 1;
      failures.push({ relPath, iconId: icon.icon_id, error: String(err.message || err) });
    }
    done += 1;
    if (done % 25 === 0 || done === icons.length) {
      console.log(`  [3dicons-fbx] ${done}/${icons.length} (new: ${downloaded}, reused: ${reused}, failed: ${failed}, ${formatBytes(totalBytes)})`);
    }
  });

  manifestFiles.sort((a, b) => a.path.localeCompare(b.path));
  const manifest = {
    source: '3dicons.co-models',
    license: {
      id: 'CC0-1.0',
      name: 'CC0 1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
    catalogUrl: THREEDICONS_CATALOG_URL,
    downloadedAt: new Date().toISOString(),
    totalIcons: icons.length,
    totalFiles: manifestFiles.length,
    totalBytes,
    failedCount: failures.length,
    failures,
    files: manifestFiles,
  };
  writeFileAtomic(path.join(THREEDICONS_OUT_DIR, 'models-manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`3dicons FBX complete: ${manifestFiles.length}/${icons.length} (${formatBytes(totalBytes)}), ${failed} failed.`);
  return { source: '3dicons.co-models', planned: icons.length, ok: manifestFiles.length, reused, downloaded, failed, totalBytes };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const summaries = [];
  if (opts.modelsOnly) {
    summaries.push(await download3dIconsModels(opts));
  } else {
    if (opts.source === 'all' || opts.source === 'kitbitz') {
      summaries.push(await downloadKitbitz(opts));
    }
    if (opts.source === 'all' || opts.source === '3dicons') {
      summaries.push(await download3dIcons(opts));
    }
  }
  console.log('\n=== Summary ===');
  for (const s of summaries) {
    console.log(`${s.source}: ok=${s.ok}/${s.planned}, failed=${s.failed}, size=${formatBytes(s.totalBytes || 0)}`);
  }
  if (summaries.some((s) => s.failed > 0)) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
