// Task 18 — asset pack manifest validation.
// Run: node --test scripts/asset-packs.test.mjs
// Pins: every pack has an SPDX licence, every referenced file exists with
// matching bytes/sha256, audio tracks carry duration + peaks, and the
// main asset manifest gains an entry per pack file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packsDir = resolve(root, 'Real_Assests/packs');
const manifestPath = resolve(packsDir, 'manifest.json');

const ALLOWED_SPDX = new Set(['MIT', 'ISC', 'CC0-1.0']);

function loadManifest() {
  assert.ok(existsSync(manifestPath), 'Real_Assests/packs/manifest.json must exist (run scripts/ingest-asset-packs.mjs)');
  return JSON.parse(readFileSync(manifestPath, 'utf8'));
}

test('pack manifest exists with packs, licences and sources', () => {
  const manifest = loadManifest();
  assert.ok(Array.isArray(manifest.packs) && manifest.packs.length > 0, 'packs[] present');
  const ids = new Set();
  for (const pack of manifest.packs) {
    assert.ok(pack.id && !ids.has(pack.id), `unique pack id (${pack.id})`);
    ids.add(pack.id);
    assert.ok(pack.name, `${pack.id}: name`);
    assert.ok(pack.kind, `${pack.id}: kind`);
    assert.ok(pack.license?.spdx, `${pack.id}: license.spdx present`);
    assert.ok(ALLOWED_SPDX.has(pack.license.spdx), `${pack.id}: SPDX ${pack.license.spdx} is MIT/ISC/CC0`);
    assert.ok(pack.source, `${pack.id}: source present`);
    assert.ok(Array.isArray(pack.files) && pack.files.length > 0, `${pack.id}: files non-empty`);
  }
});

test('expected packs are present (Canvix MIT/ISC/CC0 + Doory CC0)', () => {
  const manifest = loadManifest();
  const byId = new Map(manifest.packs.map((p) => [p.id, p]));
  for (const id of ['canvix-stickers', 'canvix-illustrations', 'canvix-lucide-icons', 'canvix-sfx', 'doory-shapes', 'doory-graphics', 'doory-audio-library', 'doory-photos']) {
    assert.ok(byId.has(id), `pack ${id} present`);
  }
  assert.equal(byId.get('canvix-stickers').license.spdx, 'MIT');
  assert.match(byId.get('canvix-stickers').license.holder || '', /Ashiq Hussain Mir/);
  assert.equal(byId.get('canvix-lucide-icons').license.spdx, 'ISC');
  assert.equal(byId.get('canvix-sfx').license.spdx, 'CC0-1.0');
  assert.equal(byId.get('doory-audio-library').license.spdx, 'CC0-1.0');
  assert.equal(byId.get('doory-shapes').license.spdx, 'CC0-1.0');
  assert.equal(byId.get('doory-graphics').license.spdx, 'CC0-1.0');
});

test('every referenced file exists with matching bytes and sha256; total bytes reported', () => {
  const manifest = loadManifest();
  let total = 0;
  let count = 0;
  for (const pack of manifest.packs) {
    const fileIds = new Set();
    for (const file of pack.files) {
      assert.ok(file.id && !fileIds.has(file.id), `${pack.id}: unique file id (${file.id})`);
      fileIds.add(file.id);
      const abs = resolve(packsDir, file.file);
      assert.ok(existsSync(abs), `${pack.id}/${file.id}: file exists (${file.file})`);
      const bytes = statSync(abs).size;
      assert.equal(bytes, file.bytes, `${pack.id}/${file.id}: byte size matches manifest`);
      if (file.sha256) {
        const hash = createHash('sha256').update(readFileSync(abs)).digest('hex');
        assert.equal(hash, file.sha256, `${pack.id}/${file.id}: sha256 matches`);
      }
      total += bytes;
      count += 1;
    }
  }
  assert.equal(manifest.totalBytes, total, 'manifest.totalBytes equals sum of pack file bytes');
  assert.equal(manifest.totalFiles, count, 'manifest.totalFiles equals pack file count');
  // eslint-disable-next-line no-console
  console.log(`asset-packs: ${count} files, ${total} bytes`);
});

test('audio pack files carry duration and peaks', () => {
  const manifest = loadManifest();
  for (const pack of manifest.packs.filter((p) => p.kind === 'audio')) {
    for (const file of pack.files) {
      assert.ok(Number.isFinite(file.durationMs) && file.durationMs > 0, `${pack.id}/${file.id}: durationMs > 0`);
      assert.ok(Array.isArray(file.peaks) && file.peaks.length > 0, `${pack.id}/${file.id}: peaks present`);
      assert.ok(file.peaks.every((v) => Number.isFinite(v) && v >= 0 && v <= 100), `${pack.id}/${file.id}: peaks in 0..100`);
    }
  }
});

test('asset-manifest.json gains one entry per pack file', () => {
  const manifest = loadManifest();
  const assetManifest = JSON.parse(readFileSync(resolve(root, 'Real_Assests/asset-manifest.json'), 'utf8'));
  assert.equal(assetManifest.total_assets, assetManifest.assets.length, 'total_assets matches assets length');
  const packPaths = new Set(assetManifest.assets.filter((a) => a.domain === 'Packs').map((a) => a.path));
  for (const pack of manifest.packs) {
    for (const file of pack.files) {
      assert.ok(packPaths.has(`packs/${file.file}`), `asset-manifest has packs/${file.file}`);
    }
  }
});

test('drawer data module and third-party notices exist', () => {
  const drawerData = resolve(packsDir, 'drawerData.ts');
  assert.ok(existsSync(drawerData), 'Real_Assests/packs/drawerData.ts exists');
  const src = readFileSync(drawerData, 'utf8');
  for (const name of ['PACK_SVG_ITEMS', 'PACK_AUDIO_ITEMS', 'PACK_PHOTO_ITEMS']) {
    assert.ok(src.includes(name), `drawerData exports ${name}`);
  }
  const thirdParty = readFileSync(resolve(root, 'THIRD_PARTY.md'), 'utf8');
  assert.match(thirdParty, /Ashiq Hussain Mir/, 'THIRD_PARTY keeps Canvix MIT notice');
  assert.match(thirdParty, /ISC/, 'THIRD_PARTY records lucide ISC');
  assert.match(thirdParty, /CC0/, 'THIRD_PARTY records CC0 dedications');
});
