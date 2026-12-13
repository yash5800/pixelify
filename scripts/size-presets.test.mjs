// Task 8 (Canvix+Doory port, Wave 2): curated size-preset taxonomy data.
// lib/sizePresetTaxonomy.ts is a rebuilt, sources-facts-only dataset (standard
// platform/paper/screen sizes) in Pixelify's StudioFormatPreset shape — no
// third-party JSON copied. Invariants per brief: unique ids disjoint from the
// existing 43 in lib/studioFormats.ts, per-preset canvas caps (64–8192 px/side,
// ≤24 MP), safeZone kinds limited to the existing StudioSafeZoneKind set, and
// the ratio string must match W×H within rounding. Count target ~300–500.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE_PRESET_GROUPS } from '../lib/sizePresetTaxonomy.ts';
import { STUDIO_FORMAT_PRESETS, MAX_STUDIO_PIXELS, MAX_STUDIO_SIDE } from '../lib/studioFormats.ts';

// Mirrors of the unions in lib/studioFormats.ts (runtime lists for the test;
// the taxonomy must stay within the existing unions — Task 8 adds no members).
const PLATFORMS = new Set([
  'instagram', 'youtube', 'facebook', 'whatsapp', 'x', 'pinterest', 'linkedin',
  'presentation', 'resume', 'docs', 'photo', 'print',
]);
const CATEGORIES = new Set(['social', 'presentation', 'docs-resume', 'photo', 'print']);
const SAFE_ZONE_KINDS = new Set([
  'youtube-banner', 'story-ui', 'circle-avatar', 'cover-avatar-left', 'facebook-cover',
]);

const EXPECTED_GROUP_SLUGS = [
  'presentations', 'paper', 'cards', 'flyers-posters', 'photo-passport', 'documents',
  'books', 'video-screens', 'ui', 'web-email', 'merch', 'logos', 'social-extended',
  'ads', 'stores', 'calls',
];

const allPresets = SIZE_PRESET_GROUPS.flatMap((g) => g.presets);
const byId = (id) => allPresets.find((p) => p.id === id);

function parseRatio(ratio) {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(ratio.trim());
  assert.ok(m, `ratio "${ratio}" must be numeric a:b`);
  return Number(m[1]) / Number(m[2]);
}

test('taxonomy: all 16 brief groups present, non-empty, slugs unique', () => {
  const slugs = SIZE_PRESET_GROUPS.map((g) => g.slug);
  assert.deepEqual([...slugs].sort(), [...EXPECTED_GROUP_SLUGS].sort());
  assert.equal(new Set(slugs).size, slugs.length, 'group slugs unique');
  for (const g of SIZE_PRESET_GROUPS) {
    assert.ok(g.label.trim(), `group ${g.slug} has a label`);
    assert.ok(g.presets.length > 0, `group ${g.slug} is non-empty`);
  }
});

test('taxonomy: curated count within 300–500', () => {
  assert.ok(allPresets.length >= 300, `expected >=300 presets, got ${allPresets.length}`);
  assert.ok(allPresets.length <= 500, `expected <=500 presets, got ${allPresets.length}`);
});

test('taxonomy: ids unique across taxonomy and disjoint from the existing 43', () => {
  assert.equal(STUDIO_FORMAT_PRESETS.length, 43, 'quick set stays at 43');
  const ids = allPresets.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'taxonomy ids unique');
  const quickIds = new Set(STUDIO_FORMAT_PRESETS.map((p) => p.id));
  for (const id of ids) assert.ok(!quickIds.has(id), `id "${id}" collides with the quick set`);
});

test('taxonomy: every preset within 64–8192 px/side and ≤24 MP (integer px)', () => {
  for (const p of allPresets) {
    assert.ok(Number.isInteger(p.width) && Number.isInteger(p.height), `${p.id} integer px`);
    assert.ok(p.width >= 64 && p.width <= MAX_STUDIO_SIDE, `${p.id} width ${p.width} in range`);
    assert.ok(p.height >= 64 && p.height <= MAX_STUDIO_SIDE, `${p.id} height ${p.height} in range`);
    assert.ok(p.width * p.height <= MAX_STUDIO_PIXELS, `${p.id} ≤24 MP (${p.width}×${p.height})`);
  }
});

test('taxonomy: ratio string matches W×H within rounding (2%)', () => {
  for (const p of allPresets) {
    const expected = p.width / p.height;
    const actual = parseRatio(p.ratio);
    const rel = Math.abs(actual - expected) / expected;
    assert.ok(rel <= 0.02, `${p.id} ratio ${p.ratio} vs ${p.width}×${p.height} (rel err ${(rel * 100).toFixed(2)}%)`);
  }
});

test('taxonomy: platform/category stay within existing unions; required display fields present', () => {
  for (const p of allPresets) {
    assert.ok(PLATFORMS.has(p.platform), `${p.id} platform "${p.platform}"`);
    assert.ok(CATEGORIES.has(p.category), `${p.id} category "${p.category}"`);
    assert.ok(p.title.trim() && p.description.trim() && p.badge.trim(), `${p.id} title/description/badge`);
    assert.equal(p.colors.length, 2, `${p.id} has two colors`);
    for (const c of p.colors) assert.match(c, /^#[0-9a-f]{6}$/i, `${p.id} color ${c}`);
  }
});

test('taxonomy: safeZone values limited to existing StudioSafeZoneKind set', () => {
  for (const p of allPresets) {
    if (p.safeZone !== undefined) {
      assert.ok(SAFE_ZONE_KINDS.has(p.safeZone), `${p.id} safeZone "${p.safeZone}"`);
    }
  }
  // Spot-check the semantically load-bearing ones.
  assert.equal(byId('tiktok-video-1080x1920')?.safeZone, 'story-ui');
  assert.equal(byId('facebook-page-cover-hd-1640x924')?.safeZone, 'facebook-cover');
  assert.equal(byId('bluesky-profile-1000')?.safeZone, 'circle-avatar');
});

test('instax mini preset is portrait 46×62mm (543×732px), not transposed', () => {
  // Regression pin: Instax Mini image area is portrait 46×62 mm; the preset
  // previously shipped landscape 732×543 with a (62×46 mm) title.
  const instax = byId('instant-instax-mini');
  assert.ok(instax, 'instant-instax-mini preset present (id carries no orientation, kept)');
  assert.equal(instax.width, 543);
  assert.equal(instax.height, 732);
  assert.match(instax.title, /\(46×62 mm\)/, `title "${instax.title}" names portrait dims`);
  assert.match(instax.description, /543 × 732 px/, 'factory description reflects transposed dims');
  assert.equal(instax.ratio, '0.74:1', 'factory ratio regenerates from portrait dims (reduced 181:244 exceeds the a/b<=100 fraction cap)');
  assert.ok(instax.height > instax.width, 'portrait orientation');
});

test('taxonomy: at most 10 featured across the taxonomy', () => {
  const featured = allPresets.filter((p) => p.featured);
  assert.ok(featured.length <= 10, `featured count ${featured.length} > 10`);
  assert.ok(featured.length >= 1, 'at least one featured preset');
});
