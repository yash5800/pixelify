import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  buildDepthCssShadows,
  computeDepthSteps,
  depthVector,
  lerpHexColor,
  MAX_DEPTH_LAYERS,
  needsStackedDomDepth,
} from '../lib/depthText.ts';
import {
  DEPTH_TEXT_CATEGORIES,
  STUDIO_DEPTH_TEXT_PRESETS,
} from '../lib/depthTextCatalog.ts';
import { DEPTH_SHOWCASE_TEMPLATES } from '../Real_Assests/templates/depthShowcaseTemplates.ts';

test('computeDepthSteps preserves legacy (0.35, 1) offset when depthAngle is omitted', () => {
  const steps = computeDepthSteps({ depth: 12, depthColor: '#3f3f46' });
  assert.equal(steps.length, 12);
  // First step is farthest back (i = 12), last step is closest to front (i = 1)
  assert.ok(Math.abs(steps[0].dx - 12 * 0.35) < 1e-6);
  assert.ok(Math.abs(steps[0].dy - 12) < 1e-6);
  assert.ok(Math.abs(steps[11].dx - 0.35) < 1e-6);
  assert.ok(Math.abs(steps[11].dy - 1) < 1e-6);
  assert.equal(steps[0].color, '#3f3f46');
  assert.equal(steps[0].outlineOnly, false);
});

test('computeDepthSteps clamps layer count to MAX_DEPTH_LAYERS', () => {
  const steps = computeDepthSteps({ depth: 99, depthLayers: 120, depthColor: '#ff0000' });
  assert.equal(steps.length, MAX_DEPTH_LAYERS);
  assert.equal(computeDepthSteps({ depth: 0 }).length, 0);
});

test('computeDepthSteps handles fade, gradient ramps, stepped, outline, and rainbow modes', () => {
  const fadeSteps = computeDepthSteps({
    depth: 10,
    depthColor: '#00ff00',
    depthFade: true,
    depthStyle: 'fade',
  });
  assert.ok(fadeSteps[0].alpha < fadeSteps[fadeSteps.length - 1].alpha);
  assert.ok(fadeSteps[0].alpha >= 0.14);

  const rampSteps = computeDepthSteps({
    depth: 10,
    depthColor: '#000000',
    depthEndColor: '#ffffff',
  });
  assert.equal(rampSteps[0].color, '#ffffff'); // farthest back
  assert.equal(rampSteps[rampSteps.length - 1].color, '#000000'); // near front

  const stepped = computeDepthSteps({ depth: 18, depthStyle: 'stepped', depthLayers: 4 });
  assert.equal(stepped.length, 4);

  const outline = computeDepthSteps({ depth: 16, depthStyle: 'outline', depthLayers: 5 });
  assert.equal(outline.length, 5);
  assert.ok(outline.every((s) => s.outlineOnly && (s.strokeWidth ?? 0) > 0));

  const rainbow = computeDepthSteps({
    depth: 12,
    depthStyle: 'rainbow',
    depthLayerColors: ['#ff0000', '#00ff00', '#0000ff'],
  });
  const uniqueColors = new Set(rainbow.map((s) => s.color));
  assert.equal(uniqueColors.size, 3);
});

test('depthVector returns accurate unit offsets for cardinal angles', () => {
  const right = depthVector(0);
  assert.ok(Math.abs(right.x - 1) < 1e-6 && Math.abs(right.y) < 1e-6);
  const down = depthVector(90);
  assert.ok(Math.abs(down.x) < 1e-6 && Math.abs(down.y - 1) < 1e-6);
  const left = depthVector(180);
  assert.ok(Math.abs(left.x + 1) < 1e-6 && Math.abs(left.y) < 1e-6);
  const up = depthVector(270);
  assert.ok(Math.abs(up.x) < 1e-6 && Math.abs(up.y + 1) < 1e-6);
});

test('lerpHexColor interpolates endpoints and midpoint safely', () => {
  assert.equal(lerpHexColor('#000000', '#ffffff', 0), '#000000');
  assert.equal(lerpHexColor('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(lerpHexColor('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(lerpHexColor('invalid', '#ffffff', 0.2), 'invalid');
});

test('buildDepthCssShadows orders shadows front-to-back for CSS paint order', () => {
  const shadows = buildDepthCssShadows({ depth: 4, depthColor: '#111111' });
  assert.equal(shadows.length, 4);
  assert.ok(shadows[0].startsWith('0.35px 1.00px 0'));
  assert.ok(shadows[3].startsWith('1.40px 4.00px 0'));
});

test('needsStackedDomDepth flags hollowFace and outline depth styles only', () => {
  assert.equal(needsStackedDomDepth({ depth: 10, depthStyle: 'solid' }), false);
  assert.equal(needsStackedDomDepth({ depth: 10, depthStyle: 'fade' }), false);
  assert.equal(needsStackedDomDepth({ depth: 10, depthStyle: 'outline' }), true);
  assert.equal(needsStackedDomDepth({ depth: 10, hollowFace: true }), true);
  assert.equal(needsStackedDomDepth({ depth: 0, hollowFace: true }), false);
});

test('STUDIO_DEPTH_TEXT_PRESETS catalog has 528+ unique presets using registered fonts', () => {
  assert.ok(STUDIO_DEPTH_TEXT_PRESETS.length >= 528);
  const ids = STUDIO_DEPTH_TEXT_PRESETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'Preset IDs must be unique');

  // Legacy preset IDs must remain intact
  for (const legacyId of [
    'extrude-white',
    'extrude-neon',
    'extrude-sticker',
    'extrude-retro',
    'extrude-chrome',
    'extrude-pill',
  ]) {
    assert.ok(ids.includes(legacyId), `Missing legacy preset ${legacyId}`);
  }

  // Every category used must exist in DEPTH_TEXT_CATEGORIES
  const validCategories = new Set(DEPTH_TEXT_CATEGORIES.map((c) => c.id));
  for (const preset of STUDIO_DEPTH_TEXT_PRESETS) {
    assert.ok(validCategories.has(preset.category), `Invalid category ${preset.category}`);
    assert.ok(preset.depth > 0 && preset.depth <= 40, `Out-of-range depth on ${preset.id}`);
  }

  // Verify every fontFamily exists in DesignAssets.ts FONT_FAMILIES
  const designAssetsSource = readFileSync(
    new URL('../components/bgremove/DesignAssets.ts', import.meta.url),
    'utf8'
  );
  for (const preset of STUDIO_DEPTH_TEXT_PRESETS) {
    assert.ok(
      designAssetsSource.includes(`id: '${preset.fontFamily}'`),
      `Unregistered fontFamily "${preset.fontFamily}" in preset "${preset.id}"`
    );
  }
});

test('DEPTH_SHOWCASE_TEMPLATES has 108 unique templates each featuring depth text', () => {
  assert.equal(DEPTH_SHOWCASE_TEMPLATES.length, 108);
  const ids = DEPTH_SHOWCASE_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const template of DEPTH_SHOWCASE_TEMPLATES) {
    const hasDepthLayer = template.layers.some(
      (layer) => layer.kind === 'text' && typeof layer.depth === 'number' && layer.depth > 0
    );
    assert.ok(hasDepthLayer, `Template ${template.id} must include at least one depth text layer`);
  }
});
