import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultAnimatedIconSpec,
  customizeMeteoconSvg,
  filterAnimatedIcons,
  getAnimatedIconColorCapabilities,
  getCachedKineticonDef,
  getCachedKubaiIconData,
  loadAnimatedIconCatalog,
  loadKineticonDef,
  loadKubaiIconData,
  normalizeAnimatedIconName,
  resolveAnimatedIconSvgMarkup,
} from '../lib/animatedIcons.ts';
import {
  filterPixabotsIds,
  getPixabotsAssetUrl,
} from '../lib/pixabotsAssets.ts';
import {
  computeLayerMotionTransform,
  encodeFramesToGifBlob,
} from '../lib/studioAnimationMath.ts';

test('loadAnimatedIconCatalog returns deduplicated icons across all 5 MIT packages', async () => {
  const catalog = await loadAnimatedIconCatalog();
  assert.ok(catalog.length > 3000, `Expected >3000 unique icons, got ${catalog.length}`);

  const sources = new Set(catalog.map((c) => c.source));
  assert.ok(sources.has('kineticons'), 'Missing kineticons source');
  assert.ok(sources.has('kubai'), 'Missing kubai source');
  assert.ok(sources.has('meteocons'), 'Missing meteocons source');
  assert.ok(sources.has('useanimations'), 'Missing useanimations source');
  assert.ok(sources.has('animateicons-lucide'), 'Missing animateicons-lucide source');
  assert.ok(sources.has('animateicons-huge'), 'Missing animateicons-huge source');
  assert.ok(catalog.length > 6000, `Expected >6000 deduplicated icons with meteocons, got ${catalog.length}`);

  // Verify strict cross-package deduplication by normalized icon name
  const normalizedNames = new Set();
  for (const item of catalog) {
    const key = normalizeAnimatedIconName(item.packageKey);
    assert.ok(key.length > 0, `Empty normalized name for ${item.id}`);
    assert.ok(!normalizedNames.has(key), `Duplicate normalized icon name detected: ${key} (${item.id})`);
    normalizedNames.add(key);
  }
  assert.equal(normalizedNames.size, catalog.length);
});

test('filterAnimatedIcons filters by source, category, and query', async () => {
  const catalog = await loadAnimatedIconCatalog();
  const kiBell = filterAnimatedIcons(catalog, { source: 'kineticons', query: 'bell' });
  assert.ok(kiBell.length > 0, 'Expected kineticons bell matches');
  assert.ok(kiBell.every((i) => i.source === 'kineticons'));

  const animateMatches = filterAnimatedIcons(catalog, { source: 'animateicons' });
  assert.ok(animateMatches.length > 100);
  assert.ok(
    animateMatches.every(
      (i) => i.source === 'animateicons-lucide' || i.source === 'animateicons-huge'
    )
  );
});

test('resolveAnimatedIconSvgMarkup generates customized SVG for kineticons and useanimations', async () => {
  const catalog = await loadAnimatedIconCatalog();

  const kiItem = catalog.find((c) => c.source === 'kineticons' && c.packageKey === 'bell');
  assert.ok(kiItem, 'Expected bell icon in kineticons');
  const kiSpec = {
    ...createDefaultAnimatedIconSpec(kiItem),
    variant: 'duotone',
    strokeWidth: 2.5,
    trigger: 'loop',
    secondaryColor: '#ff5577',
  };
  const kiSvg = await resolveAnimatedIconSvgMarkup(kiSpec, '#0099ff', 128, true);
  assert.ok(kiSvg && kiSvg.includes('<svg'));
  assert.ok(kiSvg.includes('stroke-width="2.5"'));
  assert.ok(kiSvg.includes('#0099ff'));
  assert.ok(kiSvg.includes('#ff5577'));
  assert.ok(kiSvg.includes('<style>'));

  const ruaItem = catalog.find((c) => c.source === 'useanimations');
  assert.ok(ruaItem, 'Expected at least one unique useanimations icon');
  const ruaSpec = createDefaultAnimatedIconSpec(ruaItem);
  const ruaSvg = await resolveAnimatedIconSvgMarkup(ruaSpec, '#22c55e', 96, false);
  assert.ok(ruaSvg && ruaSvg.includes('<svg'));
  assert.ok(ruaSvg.includes('width="96"'));

  const kubaiItem = catalog.find((c) => c.source === 'kubai');
  assert.ok(kubaiItem, 'Expected unique kubai icons');
  const kubaiSpec = createDefaultAnimatedIconSpec(kubaiItem);
  const kubaiSvg = await resolveAnimatedIconSvgMarkup(kubaiSpec, '#a855f7', 64, false);
  assert.ok(kubaiSvg && kubaiSvg.includes('<svg'));
  assert.ok(kubaiSvg.includes('#a855f7'));

  const meteoItem = catalog.find((c) => c.source === 'meteocons' && c.packageKey === 'clear-day');
  assert.ok(meteoItem, 'Expected clear-day in meteocons');
  const meteoFillSvg = await resolveAnimatedIconSvgMarkup(
    createDefaultAnimatedIconSpec(meteoItem),
    '#f59e0b',
    96,
    true
  );
  assert.ok(meteoFillSvg && meteoFillSvg.includes('<svg') && meteoFillSvg.includes('animateTransform'));

  const meteoMonoStillSvg = await resolveAnimatedIconSvgMarkup(
    { ...createDefaultAnimatedIconSpec(meteoItem), variant: 'outline', trigger: 'none' },
    '#ff5577',
    96,
    false
  );
  assert.ok(meteoMonoStillSvg && meteoMonoStillSvg.includes('#ff5577'));
  assert.ok(!meteoMonoStillSvg.includes('<animate'));
});

test('pixabots assets resolve all 2,000 GIF and HD PNG entries cleanly', () => {
  const all = filterPixabotsIds('');
  assert.equal(all.length, 2000);
  const sample = all[0];
  const gifUrl = getPixabotsAssetUrl(sample, 'gif');
  const pngUrl = getPixabotsAssetUrl(sample, 'png');
  assert.equal(
    gifUrl,
    `https://huggingface.co/datasets/Pixelify/assets/resolve/main/pixabots-pack/gif/480/${sample}.gif`
  );
  assert.equal(
    pngUrl,
    `https://huggingface.co/datasets/Pixelify/assets/resolve/main/pixabots-pack/png/1920/${sample}.png`
  );
  const filtered = filterPixabotsIds(`#${sample}`);
  assert.ok(filtered.includes(sample));
});

test('computeLayerMotionTransform computes spin, pulse, and fade curves', () => {
  const spinHalf = computeLayerMotionTransform('spin', 3000, 1);
  assert.equal(Math.round(spinHalf.rotateDeg), 180);

  const fadeStart = computeLayerMotionTransform('fade', 0, 1);
  assert.equal(fadeStart.alphaMul, 0);
  const fadeEnd = computeLayerMotionTransform('fade', 700, 1);
  assert.equal(fadeEnd.alphaMul, 1);

  const pulsePeak = computeLayerMotionTransform('pulse', 900, 1);
  assert.ok(Math.abs(pulsePeak.scaleMul - 1.12) < 1e-4);
});

test('encodeFramesToGifBlob outputs a valid GIF89a animated image', async () => {
  const w = 16;
  const h = 16;
  const makeRgba = (r, g, b) => {
    const buf = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      buf[i * 4] = r;
      buf[i * 4 + 1] = g;
      buf[i * 4 + 2] = b;
      buf[i * 4 + 3] = 255;
    }
    return buf;
  };
  const blob = encodeFramesToGifBlob(
    [
      { rgba: makeRgba(0, 153, 255), delayMs: 80 },
      { rgba: makeRgba(255, 85, 119), delayMs: 80 },
    ],
    w,
    h,
    false
  );
  assert.equal(blob.type, 'image/gif');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const header = new TextDecoder().decode(bytes.slice(0, 6));
  assert.equal(header, 'GIF89a');
  assert.ok(bytes.length > 80);
});

test('sharded kineticons, dynamic kubai loader, and full Meteocons ID scoping behave consistently', async () => {
  const kiDef = await loadKineticonDef('dictionary');
  assert.ok(kiDef && kiDef.name === 'dictionary');
  assert.equal(getCachedKineticonDef('dictionary')?.name, 'dictionary');

  const kbData = await loadKubaiIconData('abacus');
  assert.ok(kbData && kbData.name === 'abacus');
  assert.equal(getCachedKubaiIconData('abacus')?.name, 'abacus');

  const sampleSvg =
    '<svg viewBox="0 0 24 24"><defs><clipPath id="clip0_1843_8435"><rect width="24" height="24"/></clipPath><mask id="mask0_1950_1111"><rect/></mask><linearGradient id="paint0_a"><stop/></linearGradient></defs><g clip-path="url(#clip0_1843_8435)" mask="url(#mask0_1950_1111)"><path fill="url(#paint0_a)" stroke="black"/></g></svg>';
  const scoped = customizeMeteoconSvg(sampleSvg, {
    sizeCss: '100%',
    color: '#0099ff',
    style: 'monochrome',
    animated: true,
    speed: 2,
    uniqueScope: 'tileA',
  });
  assert.ok(scoped.includes('id="clip0_1843_8435_tileA"'));
  assert.ok(scoped.includes('url(#clip0_1843_8435_tileA)'));
  assert.ok(scoped.includes('id="mask0_1950_1111_tileA"'));
  assert.ok(scoped.includes('url(#mask0_1950_1111_tileA)'));
  assert.ok(scoped.includes('id="paint0_a_tileA"'));
  assert.ok(scoped.includes('stroke="#0099ff"'));
  assert.ok(scoped.startsWith('<svg width="100%" height="100%"'));
  assert.ok(scoped.includes('<rect width="24" height="24"/>'));
});

test('meteocons clipPath/mask rect dimensions survive root SVG sizing and canvas colorization', async () => {
  const catalog = await loadAnimatedIconCatalog();
  for (const key of ['partly-cloudy-day', 'fog-day', 'dust', 'smoke']) {
    const item = catalog.find((c) => c.source === 'meteocons' && c.packageKey === key);
    assert.ok(item, `Expected ${key} in meteocons catalog`);
    const spec = createDefaultAnimatedIconSpec(item);
    const canvasSvg = await resolveAnimatedIconSvgMarkup(spec, '#f59e0b', 96, true);
    assert.ok(canvasSvg && canvasSvg.startsWith('<svg width="96" height="96"') && canvasSvg.includes('xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(!/<rect\b(?![^>]*\bwidth=)[^>]*>/i.test(canvasSvg), `${key} <rect> lost width attribute`);
    assert.ok(!/<rect\b(?![^>]*\bheight=)[^>]*>/i.test(canvasSvg), `${key} <rect> lost height attribute`);
    assert.ok(!/<mask\b(?![^>]*\bwidth=)[^>]*>/i.test(canvasSvg), `${key} <mask> lost width attribute`);
  }
});

test('getAnimatedIconColorCapabilities gates primary Mono switch and secondary color per icon', async () => {
  const catalog = await loadAnimatedIconCatalog();

  const meteo = catalog.find((c) => c.source === 'meteocons' && c.packageKey === 'clear-day');
  assert.ok(meteo);
  const meteoDefault = createDefaultAnimatedIconSpec(meteo);
  assert.deepEqual(getAnimatedIconColorCapabilities(meteoDefault), {
    primaryEditable: false,
    requiresMonoSwitch: true,
    secondaryLabel: null,
  });
  assert.deepEqual(getAnimatedIconColorCapabilities({ ...meteoDefault, variant: 'outline' }), {
    primaryEditable: true,
    requiresMonoSwitch: false,
    secondaryLabel: null,
  });

  await Promise.all([
    loadKineticonDef('dictionary'),
    loadKineticonDef('speak'),
    loadKubaiIconData('abacus'),
    loadKubaiIconData('action-camera-bolt'),
  ]);

  const kiTone = catalog.find((c) => c.source === 'kineticons' && c.packageKey === 'dictionary');
  const kiPlain = catalog.find((c) => c.source === 'kineticons' && c.packageKey === 'speak');
  assert.ok(kiTone && kiPlain);
  assert.equal(getAnimatedIconColorCapabilities(createDefaultAnimatedIconSpec(kiTone)).secondaryLabel, 'Duotone Accent Fill');
  assert.equal(getAnimatedIconColorCapabilities({ ...createDefaultAnimatedIconSpec(kiTone), variant: 'outline' }).secondaryLabel, null);
  assert.equal(getAnimatedIconColorCapabilities(createDefaultAnimatedIconSpec(kiPlain)).secondaryLabel, null);

  const kbPlain = catalog.find((c) => c.source === 'kubai' && c.packageKey === 'abacus');
  const kbBadge = catalog.find((c) => c.source === 'kubai' && c.packageKey === 'action-camera-bolt');
  assert.ok(kbPlain && kbBadge);
  assert.equal(getAnimatedIconColorCapabilities(createDefaultAnimatedIconSpec(kbPlain)).secondaryLabel, null);
  assert.equal(getAnimatedIconColorCapabilities(createDefaultAnimatedIconSpec(kbBadge)).secondaryLabel, 'Badge / Accent Ink');

  const kubaiExportSvg = await resolveAnimatedIconSvgMarkup(
    { ...createDefaultAnimatedIconSpec(kbBadge), secondaryColor: '#ff5577' },
    '#0099ff',
    64,
    false
  );
  assert.ok(kubaiExportSvg && kubaiExportSvg.includes('#ff5577'));

  assert.equal(
    getAnimatedIconColorCapabilities({
      iconId: 'u-thumb',
      source: 'useanimations',
      packageKey: 'thumbUp',
      label: 'Thumb Up',
      variant: 'outline',
      trigger: 'loop',
      strokeWidth: 1.75,
      speed: 1,
    }).secondaryLabel,
    'Secondary Fill'
  );
  assert.equal(
    getAnimatedIconColorCapabilities({
      iconId: 'u-act',
      source: 'useanimations',
      packageKey: 'activity',
      label: 'Activity',
      variant: 'outline',
      trigger: 'loop',
      strokeWidth: 1.75,
      speed: 1,
    }).secondaryLabel,
    null
  );
});
