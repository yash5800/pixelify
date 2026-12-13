import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getImageMaskPolygonPoints,
  getImageMaskCssClipPath,
  IMAGE_MASK_OPTIONS,
} from '../lib/studioMasks.ts';

// Task 21 (Wave 5, audit-gated): editor-depth candidates proven missing by
// docs/audits/canvix-doory-port-wave0.md — (a) mask presets beyond
// circle/rounded/hexagon, (b) filter presets + extended filter fields,
// (c) negative curved text parity, (e) OFL font catalog expansion.

test('masks: polygon presets beyond the original three exist and stay in bounds', () => {
  const values = IMAGE_MASK_OPTIONS.map((option) => option.value);
  for (const expected of ['triangle', 'diamond', 'star', 'heart', 'blob', 'arch']) {
    assert.ok(values.includes(expected), `missing mask preset ${expected}`);
    const points = getImageMaskPolygonPoints(expected);
    assert.ok(points && points.length >= 3, `${expected} must be a polygon with >= 3 points`);
    for (const [x, y] of points) {
      assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${expected} point out of bounds: ${x},${y}`);
    }
  }
});

test('masks: star alternates outer/inner radius (10 points, 5 tips)', () => {
  const points = getImageMaskPolygonPoints('star');
  assert.equal(points.length, 10);
  const radii = points.map(([x, y]) => Math.hypot(x - 0.5, y - 0.5));
  const even = radii.filter((_, i) => i % 2 === 0);
  const odd = radii.filter((_, i) => i % 2 === 1);
  assert.ok(Math.max(...odd) < Math.min(...even), 'inner points must sit inside outer tips');
});

test('masks: arch top reaches y=0 with flat bottom corners', () => {
  const points = getImageMaskPolygonPoints('arch');
  assert.ok(Math.min(...points.map(([, y]) => y)) < 0.01);
  assert.ok(points.some(([x, y]) => x > 0.99 && y > 0.99), 'arch needs bottom-right corner');
  assert.ok(points.some(([x, y]) => x < 0.01 && y > 0.99), 'arch needs bottom-left corner');
});

test('masks: non-polygon masks return null points; css clip covers circle + polygons', () => {
  assert.equal(getImageMaskPolygonPoints('none'), null);
  assert.equal(getImageMaskPolygonPoints('circle'), null);
  assert.equal(getImageMaskPolygonPoints('rounded'), null);
  assert.equal(getImageMaskPolygonPoints(undefined), null);
  assert.equal(getImageMaskCssClipPath('circle'), 'circle(50% at 50% 50%)');
  assert.equal(getImageMaskCssClipPath('rounded'), undefined);
  assert.equal(getImageMaskCssClipPath('none'), undefined);
  assert.match(getImageMaskCssClipPath('diamond'), /^polygon\(/);
  assert.match(getImageMaskCssClipPath('hexagon'), /^polygon\(25% 0%/);
});

test('slot frame shape: new polygon masks derive a polygon frame (Task 21a)', async () => {
  const { getSlotFrameShape } = await import('../lib/studioTypes.ts');
  const shape = getSlotFrameShape({ imageMask: 'triangle', borderRadius: 0 }, 400, 0);
  assert.equal(shape.kind, 'polygon');
  assert.equal(shape.points.length, 3);
});

// --- (b) filter gallery -------------------------------------------------

test('filters: preset gallery covers grayscale/warm/cool/vintage/blur/sharpen/vignette', async () => {
  const { IMAGE_FILTER_PRESETS } = await import('../lib/studioTypes.ts');
  const ids = IMAGE_FILTER_PRESETS.map((preset) => preset.id);
  for (const expected of ['original', 'grayscale', 'warm', 'cool', 'vintage', 'blur', 'sharpen', 'vignette']) {
    assert.ok(ids.includes(expected), `missing filter preset ${expected}`);
  }
});

test('filters: css builder emits extended fields and scales blur', async () => {
  const { buildImageFilterCss } = await import('../lib/studioTypes.ts');
  assert.equal(
    buildImageFilterCss({ brightness: 100, contrast: 100, saturate: 100, blur: 0 }),
    ''
  );
  const css = buildImageFilterCss(
    { brightness: 110, contrast: 100, saturate: 100, blur: 4, grayscale: 60, sepia: 30, hueRotate: -15 },
    2
  );
  assert.match(css, /brightness\(110%\)/);
  assert.match(css, /grayscale\(60%\)/);
  assert.match(css, /sepia\(30%\)/);
  assert.match(css, /hue-rotate\(-15deg\)/);
  assert.match(css, /blur\(8px\)/);
  // Legacy stored filters without the new fields stay neutral.
  assert.equal(buildImageFilterCss({ brightness: 100, contrast: 100, saturate: 100, blur: 0 }), '');
});

test('filters: applying a preset blends from neutral by intensity', async () => {
  const { applyImageFilterPreset, getVignetteIntensity, DEFAULT_IMAGE_FILTERS } =
    await import('../lib/studioTypes.ts');
  const full = applyImageFilterPreset('grayscale', 100);
  assert.equal(full.grayscale, 100);
  assert.equal(full.brightness, 100);
  assert.equal(full.preset, 'grayscale');
  assert.equal(full.intensity, 100);

  const half = applyImageFilterPreset('grayscale', 50);
  assert.equal(half.grayscale, 50);

  const warm = applyImageFilterPreset('warm', 100);
  assert.ok((warm.sepia || 0) > 0, 'warm preset needs sepia');

  const vintage = applyImageFilterPreset('vintage', 100);
  assert.ok(getVignetteIntensity(vintage) > 0, 'vintage preset needs vignette');

  const original = applyImageFilterPreset('original', 80);
  assert.deepEqual(
    { brightness: original.brightness, contrast: original.contrast, saturate: original.saturate, blur: original.blur },
    { brightness: 100, contrast: 100, saturate: 100, blur: 0 }
  );
  assert.equal(original.preset, undefined);
  assert.ok(DEFAULT_IMAGE_FILTERS.brightness === 100);
});

// --- (c) curved text ----------------------------------------------------

test('curve: signed radius for positive and negative arcs (Task 21c)', async () => {
  const { getTextCurveRadius } = await import('../lib/studioTypes.ts');
  assert.ok(Math.abs(getTextCurveRadius(120, 600, 20) - 600 / ((120 * Math.PI) / 180)) < 1e-9);
  assert.ok(Math.abs(getTextCurveRadius(-120, 600, 20) + 600 / ((120 * Math.PI) / 180)) < 1e-9);
  // Minimum-radius clamp preserves the sign.
  assert.equal(getTextCurveRadius(180, 100, 48), 48);
  assert.equal(getTextCurveRadius(-180, 100, 48), -48);
  assert.equal(getTextCurveRadius(0, 600, 20), null);
});

test('filters: non-neutral detection uses the shared neutral table (incl. vignette)', async () => {
  const { hasNonNeutralImageFilters, pagesHaveNonNeutralImageFilters, applyImageFilterPreset } =
    await import('../lib/studioTypes.ts');
  assert.equal(hasNonNeutralImageFilters(undefined), false);
  assert.equal(hasNonNeutralImageFilters({ brightness: 100, contrast: 100, saturate: 100, blur: 0 }), false);
  assert.equal(hasNonNeutralImageFilters({ brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0, hueRotate: 0, vignette: 0 }), false);
  assert.equal(hasNonNeutralImageFilters(applyImageFilterPreset('grayscale', 100)), true);
  assert.equal(hasNonNeutralImageFilters(applyImageFilterPreset('vintage', 100)), true);
  assert.equal(hasNonNeutralImageFilters({ brightness: 100, contrast: 100, saturate: 100, blur: 0, vignette: 45 }), true, 'vignette alone counts (SVG drops it)');
  assert.equal(hasNonNeutralImageFilters({ brightness: 101, contrast: 100, saturate: 100, blur: 0 }), true);
  const page = (layers, extra = {}) => ({ id: 'p', background: '#fff', layers, ...extra });
  const layer = (filters, extra = {}) => ({ id: 'l', kind: 'image', name: 'x', x: 0, y: 0, w: 1, h: 1, color: '#fff', filters, ...extra });
  assert.equal(pagesHaveNonNeutralImageFilters([page([layer({ brightness: 100, contrast: 100, saturate: 100, blur: 0 })])]), false);
  assert.equal(pagesHaveNonNeutralImageFilters([page([layer({ brightness: 100, contrast: 100, saturate: 100, blur: 0, sepia: 20 })])]), true);
  assert.equal(pagesHaveNonNeutralImageFilters([page([layer({ brightness: 100, contrast: 100, saturate: 100, blur: 0, sepia: 20 }, { visible: false })])]), false, 'hidden layer ignored');
  assert.equal(pagesHaveNonNeutralImageFilters([page([layer({ brightness: 100, contrast: 100, saturate: 100, blur: 0, sepia: 20 })], { hidden: true })]), false, 'hidden page ignored');
  assert.equal(pagesHaveNonNeutralImageFilters([]), false);
});

test('filters: unknown preset falls back to defaults; vignette clamps', async () => {
  const { applyImageFilterPreset, getVignetteIntensity } = await import('../lib/studioTypes.ts');
  const fallback = applyImageFilterPreset('not-a-preset', 100);
  assert.equal(fallback.brightness, 100);
  assert.equal(fallback.preset, undefined);
  assert.equal(getVignetteIntensity({ vignette: 140 }), 100);
  assert.equal(getVignetteIntensity({}), 0);
  assert.equal(getVignetteIntensity({ vignette: -5 }), 0);
});

// --- (e) font catalog ---------------------------------------------------

test('fonts: OFL expansion families present with license recorded', async () => {
  const { FONT_FAMILIES } = await import('../components/bgremove/DesignAssets.ts');
  const byId = new Map(FONT_FAMILIES.map((font) => [font.id, font]));
  const expanded = [
    'DM Mono', 'Archivo', 'Archivo Black', 'Figtree', 'Quicksand',
    'Fraunces', 'Bodoni Moda', 'Prata', 'EB Garamond', 'Abril Fatface',
    'Great Vibes', 'Kalam', 'Amatic SC', 'Sacramento', 'Indie Flower',
    'Luckiest Guy', 'Monoton', 'Titan One',
  ];
  for (const id of expanded) {
    assert.ok(byId.has(id), `missing expanded font family ${id}`);
    assert.match(byId.get(id).license || '', /OFL/, `${id} must record its OFL license`);
  }
  assert.ok(FONT_FAMILIES.length >= 51, `catalog should hold >= 51 families, got ${FONT_FAMILIES.length}`);
  const ids = FONT_FAMILIES.map((font) => font.id);
  assert.equal(new Set(ids).size, ids.length, 'font ids must be unique');
});

test('fonts: converter passes expanded families through verbatim', async () => {
  const { resolveFontFamily } = await import('./convert-canvix-templates.mjs');
  assert.equal(resolveFontFamily('DM Mono'), 'DM Mono');
  assert.equal(resolveFontFamily('Fraunces'), 'Fraunces');
  assert.equal(resolveFontFamily('Archivo Black'), 'Archivo Black');
});
