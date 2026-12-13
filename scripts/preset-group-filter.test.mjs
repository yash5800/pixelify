// Task 9 (Canvix+Doory port, Wave 2): grouped format-picker filtering.
// filterPresetGroups(query, groups) is pure: empty query returns the quick
// (existing 43) group first; a non-empty query matches group label, preset
// label/id/tags/description/dimensions. Taxonomy presets must NOT match on
// STUDIO_PLATFORM_LABELS (their platform is a lossy nearest-union mapping,
// e.g. Twitch -> youtube), while quick presets keep today's platform-label
// search. Also covers the manual-check code path: a taxonomy preset opened
// via buildStudioEditorUrlParams resolves back to its exact dims in the
// editor (resolveStudioDimensionsFromSearch valid-dims branch).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudioEditorUrlParams,
  filterPresetGroups,
  loadSizePresetGroups,
  resolveStudioDimensionsFromSearch,
  STUDIO_FORMAT_PRESETS,
} from '../lib/studioFormats.ts';
import { SIZE_PRESET_GROUPS } from '../lib/sizePresetTaxonomy.ts';

const allTaxonomy = SIZE_PRESET_GROUPS.flatMap((g) => g.presets);
const byId = (id) => allTaxonomy.find((p) => p.id === id);

test('filterPresetGroups: empty query returns quick group first with all 43', () => {
  const groups = filterPresetGroups('', SIZE_PRESET_GROUPS);
  assert.equal(groups[0].slug, 'quick');
  assert.deepEqual(
    groups[0].presets.map((p) => p.id),
    STUDIO_FORMAT_PRESETS.map((p) => p.id),
  );
  assert.equal(groups.length, 1 + SIZE_PRESET_GROUPS.length);
  // Whitespace-only behaves as empty.
  assert.equal(filterPresetGroups('   ', SIZE_PRESET_GROUPS)[0].slug, 'quick');
  // Works with no taxonomy loaded yet (lazy picker state).
  const quickOnly = filterPresetGroups('');
  assert.equal(quickOnly.length, 1);
  assert.equal(quickOnly[0].presets.length, 43);
});

test('filterPresetGroups: query matches label, id, and tags (case-insensitive)', () => {
  const passport = filterPresetGroups('PASSPORT', SIZE_PRESET_GROUPS);
  assert.ok(
    passport.some((g) => g.slug === 'photo-passport' && g.presets.some((p) => p.id === 'passport-35x45mm')),
    'label/title match finds passport group',
  );

  const bySlugId = filterPresetGroups('passport-35x45mm', SIZE_PRESET_GROUPS);
  assert.deepEqual(
    bySlugId.flatMap((g) => g.presets.map((p) => p.id)),
    ['passport-35x45mm'],
    'id match is exact and returns only that preset',
  );

  const merch = filterPresetGroups('merchandise', SIZE_PRESET_GROUPS);
  assert.ok(
    merch.some((g) => g.slug === 'merch' && g.presets.length > 0),
    'group-label match surfaces the whole merch group',
  );

  const fake = [
    {
      slug: 'fake',
      label: 'Fake Group',
      presets: [
        {
          id: 'fake-one',
          title: 'Plain Card',
          platform: 'print',
          category: 'print',
          width: 800,
          height: 600,
          ratio: '4:3',
          description: '800 × 600 px · Plain Card',
          colors: ['#111111', '#222222'],
          badge: 'CARD',
          tags: ['zebra-tag'],
        },
      ],
    },
  ];
  const tagged = filterPresetGroups('zebra-tag', fake);
  assert.ok(tagged.some((g) => g.slug === 'fake'), 'tags match');
});

test('filterPresetGroups: quick presets keep platform-label search; taxonomy does not use mapped platform', () => {
  // Existing-43 behavior: platform label is searchable.
  const ig = filterPresetGroups('instagram', SIZE_PRESET_GROUPS);
  assert.ok(ig[0].slug === 'quick' && ig[0].presets.some((p) => p.platform === 'instagram'));

  // Lossy mapping guard: Twitch presets map platform->youtube, but searching
  // "youtube" must not surface them as YouTube results.
  const yt = filterPresetGroups('youtube', SIZE_PRESET_GROUPS);
  const ytTaxonomyIds = yt.filter((g) => g.slug !== 'quick').flatMap((g) => g.presets.map((p) => p.id));
  assert.ok(!ytTaxonomyIds.includes('twitch-banner-1200x480'), 'twitch taxonomy preset not matched via mapped youtube platform');
  assert.ok(!ytTaxonomyIds.includes('twitch-profile-800'), 'twitch profile not matched via mapped youtube platform');

  // ...while their real titles still match.
  const twitch = filterPresetGroups('twitch', SIZE_PRESET_GROUPS);
  assert.ok(twitch.some((g) => g.slug === 'social-extended' && g.presets.some((p) => p.id.startsWith('twitch-'))));
});

test('filterPresetGroups: no matches returns [] and empty groups are dropped', () => {
  assert.deepEqual(filterPresetGroups('no-such-preset-xyzzy', SIZE_PRESET_GROUPS), []);
});

test('taxonomy spot checks: passport + merch dims, Twitch banner is 1200x480', () => {
  const passport = byId('passport-35x45mm');
  assert.equal(passport.width, 413);
  assert.equal(passport.height, 531);
  const merch = byId('merch-tee-front-print-12x16');
  assert.equal(merch.width, 3600);
  assert.equal(merch.height, 4800);
  // Task 8 review watch item: Twitch's standard profile-banner spec is
  // 1200x480 (5:2), not 1920x480.
  const twitch = byId('twitch-banner-1200x480');
  assert.ok(twitch, 'twitch banner preset exists at 1200x480 id');
  assert.equal(twitch.width, 1200);
  assert.equal(twitch.height, 480);
  assert.equal(byId('twitch-banner-1920x480'), undefined);
});

test('manual-check code path: taxonomy preset URL params resolve to exact editor dims', () => {
  for (const id of ['passport-35x45mm', 'merch-tee-front-print-12x16']) {
    const preset = byId(id);
    assert.ok(preset, `taxonomy preset ${id}`);
    const params = buildStudioEditorUrlParams({
      width: preset.width,
      height: preset.height,
      formatId: preset.id,
      docMode: preset.docMode || null,
    });
    const resolved = resolveStudioDimensionsFromSearch(params);
    assert.equal(resolved.width, preset.width, `${id} width round-trips`);
    assert.equal(resolved.height, preset.height, `${id} height round-trips`);
    assert.equal(resolved.formatId, id, `${id} format id preserved`);
    assert.equal(resolved.docMode, preset.docMode || null, `${id} docMode preserved`);
  }
});

test('loadSizePresetGroups: lazy loader resolves the taxonomy module', async () => {
  const groups = await loadSizePresetGroups();
  assert.equal(groups.length, 16);
  assert.equal(groups.flatMap((g) => g.presets).length, allTaxonomy.length);
});
