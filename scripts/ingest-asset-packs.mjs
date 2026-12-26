#!/usr/bin/env node
/**
 * Ingest Canvix (MIT / ISC / CC0) and Doory CC0 asset packs into
 * Real_Assests/packs/ (Task 18). Committed and rerunnable:
 *
 *   node --import ./scripts/ts-resolve-hooks.mjs scripts/ingest-asset-packs.mjs
 *
 * Sources (read-only, overridable):
 *   CANVIX_SRC (default /tmp/opencode/research/canvix)
 *   DOORY_SRC  (default /tmp/opencode/research/doory)
 *
 * Licence boundaries (hard):
 * - Canvix code/data is MIT (© 2026 Ashiq Hussain Mir); its lucide icon
 *   pack is ISC (Lucide); its 16 synthesized SFX are CC0.
 * - Doory *outputs* only: generated shape/graphic SVGs and audio are
 *   CC0-1.0 per the source manifests (backend/data/audio_library.json,
 *   backend/data/element_packs.json, THIRD_PARTY.md asset table).
 *   Doory generator *code* is executed in place to produce those CC0
 *   outputs and is never copied into this repository. Doory AAL code,
 *   templates, thumbnails and brand/logo assets are excluded.
 * - No stock connector content, no brand logos, no Freesound.
 * - Canvix public/photos have no per-file licence manifest in source,
 *   so they are skipped (recorded in manifest.skipped).
 *
 * Outputs (fully regenerated each run; Real_Assests/packs/ and
 * public/packs/ are owned by this script):
 * - Real_Assests/packs/<packId>/...   canonical pack files + manifest.json
 * - Real_Assests/packs/drawerData.ts  drawer data modules (generated)
 * - public/packs/audio|photos/...     served copies for drawer preview
 * - Real_Assests/asset-manifest.json  gains domain:"Packs" entries
 *
 * Dedupe: sha256 of every existing Real_Assests media file (outside
 * packs/) and of every already-ingested item; exact duplicates are
 * skipped and recorded.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertSafeSvg } from './svg-safety.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const CANVIX_SRC = process.env.CANVIX_SRC || '/tmp/opencode/research/canvix';
const DOORY_SRC = process.env.DOORY_SRC || '/tmp/opencode/research/doory';
const packsDir = path.join(ROOT, 'Real_Assests/packs');
const publicPacksDir = path.join(ROOT, 'public/packs');
const realAssetsDir = path.join(ROOT, 'Real_Assests');

function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}
function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (entry.isFile()) out.push(p);
  }
  return out;
}
function gitHead(repo) {
  try {
    return execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch { return null; }
}

// --- Fail closed on missing sources / licence surprises --------------------
for (const [name, dir] of [['CANVIX_SRC', CANVIX_SRC], ['DOORY_SRC', DOORY_SRC]]) {
  if (!existsSync(dir)) throw new Error(`${name} not found at ${dir} (set env var to the read-only clone)`);
}

// --- Dedupe against Pixelify's existing corpora ----------------------------
const existingHashes = new Set();
for (const file of walk(realAssetsDir)) {
  const rel = path.relative(realAssetsDir, file);
  if (rel.startsWith(`packs${path.sep}`) || rel.includes('__MACOSX') || path.basename(file).startsWith('._')) continue;
  if (!/\.(svg|wav|webp|png|jpg|jpeg)$/i.test(file)) continue;
  const buf = readFileSync(file);
  existingHashes.add(sha256(buf));
  if (file.endsWith('.svg')) existingHashes.add(sha256(buf.toString('utf8').trim()));
}
const ingestedHashes = new Set();
const skipped = [];
function skip(packId, count, reason) {
  skipped.push({ pack: packId, count, reason });
}
function isDuplicate(hash, packId, label) {
  if (existingHashes.has(hash)) { skip(packId, 1, `duplicate of existing Real_Assests corpus: ${label}`); return true; }
  if (ingestedHashes.has(hash)) { skip(packId, 1, `duplicate within ingested packs: ${label}`); return true; }
  return false;
}

// --- Audio helpers ----------------------------------------------------------
function wavPeaksDuration(buf, buckets = 64) {
  // Minimal RIFF/WAVE PCM reader (16-bit or float32, any channels).
  let fmt = null; let data = null;
  for (let off = 12; off + 8 <= buf.length;) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), sampleRate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (id === 'data') data = buf.subarray(off + 8, off + 8 + size);
    off += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('unparseable WAV');
  const frameBytes = fmt.channels * (fmt.bits / 8);
  const frames = Math.floor(data.length / frameBytes);
  const durationMs = Math.round((frames / fmt.sampleRate) * 1000);
  const peaks = [];
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor((b * frames) / buckets);
    const end = Math.floor(((b + 1) * frames) / buckets);
    let max = 0;
    for (let f = start; f < end; f++) {
      for (let ch = 0; ch < fmt.channels; ch++) {
        const pos = f * frameBytes + ch * (fmt.bits / 8);
        let v = 0;
        if (fmt.bits === 16) v = Math.abs(data.readInt16LE(pos)) / 32768;
        else if (fmt.bits === 32 && fmt.format === 3) v = Math.abs(data.readFloatLE(pos));
        else if (fmt.bits === 32) v = Math.abs(data.readInt32LE(pos)) / 2147483648;
        if (v > max) max = v;
      }
    }
    peaks.push(Math.min(100, Math.round(max * 100)));
  }
  return { durationMs, peaks };
}
function ffmpegPeaksDuration(file, buckets = 72, sampleRate = 22050) {
  try {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-ac', '1', '-ar', String(sampleRate), '-'], { maxBuffer: 64 * 1024 * 1024 });
    const frames = Math.floor(raw.length / 2);
    if (!frames) return null;
    const peaks = [];
    for (let b = 0; b < buckets; b++) {
      const start = Math.floor((b * frames) / buckets);
      const end = Math.floor(((b + 1) * frames) / buckets);
      let max = 0;
      for (let f = start; f < end; f++) max = Math.max(max, Math.abs(raw.readInt16LE(f * 2)) / 32768);
      peaks.push(Math.min(100, Math.round(max * 100)));
    }
    return { durationMs: Math.round((frames / sampleRate) * 1000), peaks };
  } catch { return null; }
}
function webpDimensions(buf) {
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8X' && buf.length >= 30) {
    return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
  }
  if (kind === 'VP8 ' && buf.length >= 30) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (kind === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

// --- Clean owned output dirs -------------------------------------------------
rmSync(packsDir, { recursive: true, force: true });
rmSync(publicPacksDir, { recursive: true, force: true });
mkdirSync(packsDir, { recursive: true });

const packs = [];
const svgItems = [];    // drawerData PACK_SVG_ITEMS
const audioItems = [];  // drawerData PACK_AUDIO_ITEMS
const photoItems = [];  // drawerData PACK_PHOTO_ITEMS

function viewBoxOf(svg) {
  const m = svg.match(/viewBox="([^"]+)"/);
  return m ? m[1] : '0 0 100 100';
}
function titleOf(svg, fallback) {
  const m = svg.match(/<title>([^<]+)<\/title>/);
  return m ? m[1].trim() : fallback;
}
function addSvgFile(packFiles, packId, item) {
  const content = item.svg.trim();
  const rel = `${packId}/${packId === 'canvix-stickers' || packId === 'canvix-illustrations' ? `${item.categorySlug}/` : ''}${item.id}.svg`;
  // Fail closed (Item 2 gate): script elements, on* handlers, javascript:
  // hrefs and foreignObject never enter the vendored corpus.
  assertSafeSvg(content, rel);
  const hash = sha256(content);
  if (isDuplicate(hash, packId, item.id)) return;
  const abs = path.join(packsDir, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, `${content}\n`);
  const stat = statSync(abs);
  const entry = { id: item.id, label: item.label, file: rel, bytes: stat.size, sha256: sha256(readFileSync(abs)), category: item.category };
  if (item.tags) entry.tags = item.tags;
  packFiles.push(entry);
  ingestedHashes.add(hash);
  svgItems.push({
    id: `${packId}:${item.id}`, pack: packId, label: item.label, category: item.category,
    viewBox: viewBoxOf(content), svgMarkup: content, colorMode: item.colorMode || 'original',
  });
}
function addBinaryFile(packFiles, packId, { id, label, rel, srcAbs, extra = {}, publicRel = null }) {
  const buf = readFileSync(srcAbs);
  const hash = sha256(buf);
  if (isDuplicate(hash, packId, id)) return null;
  const abs = path.join(packsDir, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, buf);
  const stat = statSync(abs);
  packFiles.push({ id, label, file: rel, bytes: stat.size, sha256: hash, ...extra });
  ingestedHashes.add(hash);
  if (publicRel) {
    const pubAbs = path.join(publicPacksDir, publicRel);
    mkdirSync(path.dirname(pubAbs), { recursive: true });
    writeFileSync(pubAbs, buf);
  }
  return { hash, bytes: stat.size };
}

// === Canvix packs (MIT / ISC / CC0) =========================================
const canvixCommit = gitHead(CANVIX_SRC);
const stickersMod = await import(pathToFileURL(path.join(CANVIX_SRC, 'src/lib/stickers/index.ts')).href);
const illustrationsMod = await import(pathToFileURL(path.join(CANVIX_SRC, 'src/lib/assets/illustrations.ts')).href);
const iconPackMod = await import(pathToFileURL(path.join(CANVIX_SRC, 'src/lib/assets/icon-pack.ts')).href);
const sfxMod = await import(pathToFileURL(path.join(CANVIX_SRC, 'src/lib/assets/sfx-pack.ts')).href);

{
  const files = [];
  for (const pack of stickersMod.STICKER_PACKS) {
    for (const s of pack.stickers) {
      addSvgFile(files, 'canvix-stickers', { id: s.id, label: s.name, category: pack.name, categorySlug: pack.id, tags: s.keywords, svg: s.svg });
    }
  }
  packs.push({
    id: 'canvix-stickers', name: 'Canvix Stickers', kind: 'sticker',
    license: { spdx: 'MIT', holder: '© 2026 Ashiq Hussain Mir', url: 'https://github.com/mir-ashiq/canvix/blob/main/LICENSE' },
    source: { project: 'Canvix', repo: 'https://github.com/mir-ashiq/canvix', commit: canvixCommit, path: 'src/lib/stickers/*.ts' },
    files,
  });
}
{
  const files = [];
  for (const ill of illustrationsMod.ILLUSTRATIONS) {
    addSvgFile(files, 'canvix-illustrations', { id: ill.id, label: ill.name, category: ill.pack, categorySlug: ill.pack, tags: ill.tags, svg: ill.svg });
  }
  packs.push({
    id: 'canvix-illustrations', name: 'Canvix Illustrations', kind: 'illustration',
    license: { spdx: 'MIT', holder: '© 2026 Ashiq Hussain Mir', url: 'https://github.com/mir-ashiq/canvix/blob/main/LICENSE' },
    source: { project: 'Canvix', repo: 'https://github.com/mir-ashiq/canvix', commit: canvixCommit, path: 'src/lib/assets/illustrations.ts' },
    files,
  });
}
{
  // Lucide subset: Pixelify's icon sync (scripts/sync-icon-packs.mjs +
  // data/icons ICON_PACKS) ships tabler/noto/flags/flat-color/devicon/
  // simple-icons/logos/iconmind — no lucide pack — so the Canvix
  // 562-icon lucide set is missing here and is ingested whole.
  const files = [];
  for (const icon of iconPackMod.ICONS) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="8.33" stroke-linecap="round" stroke-linejoin="round"><path d="${icon.d}"/></svg>`;
    addSvgFile(files, 'canvix-lucide-icons', { id: icon.id, label: icon.name, category: 'Lucide', tags: icon.tags, svg, colorMode: 'solid' });
  }
  packs.push({
    id: 'canvix-lucide-icons', name: 'Canvix Lucide Icons (562)', kind: 'icon',
    license: { spdx: 'ISC', holder: 'Lucide Icons and Contributors', url: 'https://lucide.dev/license' },
    source: { project: 'Canvix (lucide sets)', repo: 'https://github.com/mir-ashiq/canvix', commit: canvixCommit, path: 'src/lib/assets/icon-pack.ts', note: 'Stroke icons flattened to the Canvix 100x100 path box by the source.' },
    files,
  });
}
{
  const files = [];
  for (const sfx of sfxMod.SFX_PACK) {
    const srcAbs = path.join(CANVIX_SRC, 'public/sfx', `${sfx.id}.wav`);
    if (!existsSync(srcAbs)) { skip('canvix-sfx', 1, `source file missing: public/sfx/${sfx.id}.wav`); continue; }
    const { durationMs, peaks } = wavPeaksDuration(readFileSync(srcAbs));
    const added = addBinaryFile(files, 'canvix-sfx', {
      id: sfx.id, label: sfx.label, rel: `canvix-sfx/${sfx.id}.wav`, srcAbs,
      extra: { durationMs: durationMs || Math.round(sfx.seconds * 1000), peaks, category: sfx.category, hint: sfx.hint },
      publicRel: `audio/canvix-sfx/${sfx.id}.wav`,
    });
    if (added) audioItems.push({ id: `canvix-sfx:${sfx.id}`, pack: 'canvix-sfx', label: sfx.label, kind: 'sfx', category: sfx.category, url: `https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/canvix-sfx/${sfx.id}.wav`, durationMs: durationMs || Math.round(sfx.seconds * 1000), peaks });
  }
  packs.push({
    id: 'canvix-sfx', name: 'Canvix SFX (CC0)', kind: 'audio',
    license: { spdx: 'CC0-1.0', holder: 'Canvix project', url: 'https://creativecommons.org/publicdomain/zero/1.0/', note: 'Original synthesized effects; see source docs/SOUND.md licence manifest.' },
    source: { project: 'Canvix', repo: 'https://github.com/mir-ashiq/canvix', commit: canvixCommit, path: 'public/sfx/*.wav + src/lib/assets/sfx-pack.ts' },
    files,
  });
}

// === Doory CC0 outputs (generator code never copied) ========================
const dooryCommit = gitHead(DOORY_SRC);
const genRoot = mkdtempSync(path.join(tmpdir(), 'doory-cc0-gen-'));
const genShapesDir = path.join(genRoot, 'shapes');
const genGraphicsDir = path.join(genRoot, 'graphics');
execFileSync('python3', [path.join(DOORY_SRC, 'backend/data/generate_shapes.py'), genShapesDir], { stdio: 'inherit' });
execFileSync('python3', [path.join(DOORY_SRC, 'backend/data/generate_graphics.py'), genGraphicsDir], { stdio: 'inherit' });

{
  const files = [];
  const SHAPE_PACK_LABELS = { 'basic-shapes': 'Basic Shapes', 'lines-dividers': 'Lines & Dividers', 'frames-masks': 'Frames & Masks', 'arrows-callouts': 'Arrows & Callouts' };
  for (const abs of walk(genShapesDir).sort()) {
    const relFromGen = path.relative(genShapesDir, abs);
    const [setId, ...rest] = relFromGen.split(path.sep);
    const name = path.basename(abs, '.svg');
    const svg = readFileSync(abs, 'utf8');
    addSvgFile(files, 'doory-shapes', {
      id: slugify(`${setId}-${rest.join('-').replace(/\.svg$/, '')}`),
      label: titleOf(svg, name.replace(/-/g, ' ')),
      category: SHAPE_PACK_LABELS[setId] || setId,
      svg,
    });
  }
  packs.push({
    id: 'doory-shapes', name: 'Doory Shapes (CC0 generated)', kind: 'shape',
    license: { spdx: 'CC0-1.0', holder: 'Doory contributors', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    source: { project: 'Doory', repo: 'https://github.com/shaongitbd/doory', commit: dooryCommit, path: 'backend/data/generate_shapes.py (outputs only; generator code not copied)' },
    files,
  });
}
{
  const files = [];
  const elementPacks = JSON.parse(readFileSync(path.join(DOORY_SRC, 'backend/data/element_packs.json'), 'utf8'));
  const generatedSets = new Map(
    elementPacks.packs.filter((p) => p.source?.type === 'generated').map((p) => [p.source.set, p]),
  );
  for (const abs of walk(genGraphicsDir).sort()) {
    const relFromGen = path.relative(genGraphicsDir, abs);
    const [setId, ...rest] = relFromGen.split(path.sep);
    const name = path.basename(abs, '.svg');
    const svg = readFileSync(abs, 'utf8');
    const packMeta = generatedSets.get(setId);
    if (!packMeta || packMeta.license?.spdx !== 'CC0-1.0') {
      skip('doory-graphics', 1, `no CC0 pack provenance for set ${setId}: ${name} (skipped, ambiguous provenance)`);
      continue;
    }
    addSvgFile(files, 'doory-graphics', {
      id: slugify(`${setId}-${rest.join('-').replace(/\.svg$/, '')}`),
      label: titleOf(svg, name.replace(/-/g, ' ')),
      category: packMeta.name || setId,
      svg,
    });
  }
  packs.push({
    id: 'doory-graphics', name: 'Doory Graphics (CC0 generated)', kind: 'graphic',
    license: { spdx: 'CC0-1.0', holder: 'Doory contributors', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    source: { project: 'Doory', repo: 'https://github.com/shaongitbd/doory', commit: dooryCommit, path: 'backend/data/generate_graphics.py + backend/data/element_packs.json (outputs only; generator code not copied)' },
    files,
  });
}
{
  const library = JSON.parse(readFileSync(path.join(DOORY_SRC, 'backend/data/audio_library.json'), 'utf8'));
  if (library.license?.spdx !== 'CC0-1.0') throw new Error(`Doory audio_library licence is ${library.license?.spdx}, expected CC0-1.0 — refusing to ingest`);
  const files = [];
  for (const track of library.tracks) {
    const srcAbs = path.join(DOORY_SRC, 'backend/data/audio', track.file);
    if (!existsSync(srcAbs)) { skip('doory-audio-library', 1, `source file missing: ${track.file}`); continue; }
    const buf = readFileSync(srcAbs);
    if (sha256(buf) !== track.sha256 || buf.length !== track.bytes) {
      skip('doory-audio-library', 1, `sha256/bytes mismatch vs audio_library.json: ${track.file} (skipped)`);
      continue;
    }
    const computed = ffmpegPeaksDuration(srcAbs);
    const durationMs = computed?.durationMs || track.durationMs;
    const peaks = computed?.peaks || track.peaks;
    const rel = `doory-audio-library/${track.file}`;
    const added = addBinaryFile(files, 'doory-audio-library', {
      id: track.id, label: track.title, rel, srcAbs,
      extra: {
        durationMs, peaks, category: track.kind, trackKind: track.kind,
        ...(track.bpm ? { bpm: track.bpm } : {}), ...(track.mood ? { mood: track.mood } : {}),
        ...(track.genre ? { genre: track.genre } : {}), ...(track.loop ? { loop: true } : {}),
        ...(track.tags ? { tags: track.tags } : {}), peaksSource: computed ? 'ffmpeg-decode' : 'source-manifest (sha256-verified)',
      },
      publicRel: `audio/doory-audio-library/${track.file}`,
    });
    if (added) audioItems.push({
      id: `doory-audio-library:${track.id}`, pack: 'doory-audio-library', label: track.title,
      kind: track.kind, category: track.mood || track.kind, url: `https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-audio-library/${track.file}`,
      durationMs, peaks, ...(track.bpm ? { bpm: track.bpm } : {}),
    });
  }
  packs.push({
    id: 'doory-audio-library', name: 'Doory Audio Library (CC0)', kind: 'audio',
    license: { spdx: 'CC0-1.0', holder: 'Doory contributors', url: 'https://creativecommons.org/publicdomain/zero/1.0/', note: 'Original works generated by backend/tools/audio; dedicated to the public domain (source audio_library.json).' },
    source: { project: 'Doory', repo: 'https://github.com/shaongitbd/doory', commit: dooryCommit, path: 'backend/data/audio_library.json + backend/data/audio/{music,sfx}/*.ogg' },
    files,
  });
}
{
  // StockSnap CC0 photos. Photographer credit is recorded per file from
  // Doory THIRD_PARTY.md ("Starter template photos"); a file with no
  // recorded provenance is skipped rather than guessed.
  const PHOTO_CREDITS = {
    'sale-bags.webp': { title: 'People Girl — sale bags', credit: 'Porapak Apichodilok' },
    'rooftop-friends.webp': { title: 'Group Friends — rooftop', credit: 'Helena Lopes' },
    'deck-architecture.webp': { title: 'Architecture White — deck', credit: 'Fuse Brussels' },
    'resume-portrait.webp': { title: 'Business Woman — resume portrait', credit: 'Direct Media' },
    'youtube-face.webp': { title: 'Smiling Man — YouTube face', credit: 'Matt Moloney' },
  };
  const files = [];
  const photosDir = path.join(DOORY_SRC, 'backend/data/templates/photos');
  for (const name of Object.keys(PHOTO_CREDITS).sort()) {
    const srcAbs = path.join(photosDir, name);
    const meta = PHOTO_CREDITS[name];
    if (!existsSync(srcAbs)) { skip('doory-photos', 1, `source file missing: ${name}`); continue; }
    const dims = webpDimensions(readFileSync(srcAbs));
    if (!dims?.width || !dims?.height) { skip('doory-photos', 1, `could not parse WebP dimensions: ${name}`); continue; }
    const id = path.basename(name, '.webp');
    const added = addBinaryFile(files, 'doory-photos', {
      id, label: meta.title, rel: `doory-photos/${name}`, srcAbs,
      extra: { width: dims.width, height: dims.height, credit: meta.credit, category: 'StockSnap (CC0)' },
      publicRel: `photos/${name}`,
    });
    if (added) photoItems.push({ id: `doory-photos:${id}`, pack: 'doory-photos', label: meta.title, url: `https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-photos/${name}`, width: dims.width, height: dims.height, credit: meta.credit });
  }
  packs.push({
    id: 'doory-photos', name: 'Doory Starter Photos (StockSnap CC0)', kind: 'photo',
    license: { spdx: 'CC0-1.0', holder: 'StockSnap photographers (per-file credit in manifest)', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    source: { project: 'Doory / StockSnap', repo: 'https://github.com/shaongitbd/doory', commit: dooryCommit, path: 'backend/data/templates/photos/*.webp (per-file provenance in Doory THIRD_PARTY.md)' },
    files,
  });
}

// === Recorded exclusions (not ingested, with reasons) =======================
{
  const canvixPhotos = path.join(CANVIX_SRC, 'public/photos');
  if (existsSync(canvixPhotos)) {
    skip('canvix-photos', readdirSync(canvixPhotos).filter((f) => f.endsWith('.jpg')).length,
      'Canvix bundled photos: no per-file licence manifest in source (spec: treat cautiously) — excluded');
  }
  const ssoDir = path.join(DOORY_SRC, 'frontend/src/assets/sso-icons');
  if (existsSync(ssoDir)) {
    skip('doory-sso-icons', readdirSync(ssoDir).filter((f) => f.endsWith('.svg')).length,
      'SSO button brand logos — excluded (no brand logos)');
  }
  const thumbsDir = path.join(DOORY_SRC, 'backend/data/templates/thumbs');
  if (existsSync(thumbsDir)) {
    skip('doory-templates', readdirSync(thumbsDir).length,
      'Doory starter templates + thumbnails are AAL-licensed — excluded');
  }
  skip('canvix-emoji-stickers', stickersMod.EMOJI_STICKERS?.length || 40,
    'Emoji glyph stickers render with the system emoji font; no files to ingest');
  skip('doory-open-doodles-peeps', 32 + 93,
    'Open Doodles / Open Peeps element packs are URL indexes; SVG files are not present in the source repo — excluded');
  skip('canvix-brand-assets', 3, 'Canvix logo/brand/og assets — excluded (trademark assets)');
}

// --- Manifest + drawer data + asset-manifest extension -----------------------
const totalBytes = packs.reduce((n, p) => n + p.files.reduce((m, f) => m + f.bytes, 0), 0);
const totalFiles = packs.reduce((n, p) => n + p.files.length, 0);
const manifest = {
  schema: 1,
  generated_by: 'scripts/ingest-asset-packs.mjs',
  note: 'Canonical pack files live beside this manifest; public/packs/ holds served copies of audio/photos for drawer preview. Generator code for Doory CC0 outputs was executed in the source clone only and is not copied here.',
  sources: { canvix: { repo: 'https://github.com/mir-ashiq/canvix', commit: canvixCommit }, doory: { repo: 'https://github.com/shaongitbd/doory', commit: dooryCommit } },
  totalFiles,
  totalBytes,
  packs,
  skipped,
};
writeFileSync(path.join(packsDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

const drawerDataTypes = `export interface PackSvgItem { id: string; pack: string; label: string; category: string; viewBox: string; svgMarkup: string; colorMode: 'original' | 'solid' }
export interface PackAudioItem { id: string; pack: string; label: string; kind: string; category: string; url: string; durationMs: number; peaks: number[]; bpm?: number }
export interface PackPhotoItem { id: string; pack: string; label: string; url: string; width: number; height: number; credit: string }
`;
const drawerData = `// Generated by scripts/ingest-asset-packs.mjs — do not edit by hand.
// Canonical files + licences: Real_Assests/packs/manifest.json.
${drawerDataTypes}export const PACK_SVG_ITEMS: PackSvgItem[] = ${JSON.stringify(svgItems)};
export const PACK_AUDIO_ITEMS: PackAudioItem[] = ${JSON.stringify(audioItems)};
export const PACK_PHOTO_ITEMS: PackPhotoItem[] = ${JSON.stringify(photoItems)};
`;
writeFileSync(path.join(packsDir, 'drawerData.ts'), drawerData);

{
  const assetManifestPath = path.join(realAssetsDir, 'asset-manifest.json');
  const assetManifest = JSON.parse(readFileSync(assetManifestPath, 'utf8'));
  const kept = (assetManifest.assets || []).filter((a) => a.domain !== 'Packs');
  const added = [];
  for (const pack of packs) {
    for (const file of pack.files) {
      added.push({
        domain: 'Packs', category: pack.id, name: file.label, path: `packs/${file.file}`,
        format: path.extname(file.file).slice(1), packId: pack.id, fileId: file.id,
        bytes: file.bytes, sha256: file.sha256,
        license: { spdx: pack.license.spdx, holder: pack.license.holder },
      });
    }
  }
  assetManifest.assets = [...kept, ...added];
  assetManifest.total_assets = assetManifest.assets.length;
  writeFileSync(assetManifestPath, `${JSON.stringify(assetManifest, null, 2)}\n`);
}

rmSync(genRoot, { recursive: true, force: true });

// eslint-disable-next-line no-console
console.log(`ingested ${totalFiles} files (${totalBytes} bytes) in ${packs.length} packs`);
for (const p of packs) {
  // eslint-disable-next-line no-console
  console.log(`  ${p.id} [${p.license.spdx}]: ${p.files.length} files, ${p.files.reduce((n, f) => n + f.bytes, 0)} bytes`);
}
for (const s of skipped) {
  // eslint-disable-next-line no-console
  console.log(`  skipped ${s.count} (${s.pack}): ${s.reason}`);
}
