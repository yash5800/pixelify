import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildStudioShapeMarkup,
  generateRandomBlobShape,
  placeStudioShapeMarkup,
  SHAPE_SOURCE_FILTERS,
} from '../lib/studioShapes.ts';

const SHAPES_DIR = path.join(process.cwd(), 'public', 'shapes');

test('public/shapes/manifest.json indexes all shape sources with valid packs and no __MACOSX artifacts', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(SHAPES_DIR, 'manifest.json'), 'utf8'));
  assert.ok(Array.isArray(manifest) && manifest.length >= 890, `Expected >=890 shapes, got ${manifest.length}`);

  const sources = new Set(manifest.map((item) => item.source));
  for (const expected of ['coolshapes', 'shaape', 'contentshapes', 'svgshapes', 'blobs']) {
    assert.ok(sources.has(expected), `Missing shape source: ${expected}`);
  }

  for (const item of manifest) {
    assert.ok(!item.id.includes('MACOSX') && !item.label.startsWith('._'), `Unexpected metadata artifact: ${item.id}`);
    assert.ok(item.viewBox && item.viewBox.split(/\s+/).length === 4, `Invalid viewBox for ${item.id}`);
  }

  const cool = SHAPE_SOURCE_FILTERS.find((s) => s.id === 'coolshapes');
  assert.equal(cool?.tagline, '100+ Abstract shapes with cool grainy gradient.');

  // Verify every pack file exists and contains all matching manifest items
  const packs = new Map();
  for (const item of manifest) {
    if (!packs.has(item.packKey)) {
      packs.set(
        item.packKey,
        JSON.parse(fs.readFileSync(path.join(SHAPES_DIR, `pack-${item.packKey}.json`), 'utf8'))
      );
    }
    const pack = packs.get(item.packKey);
    const svg = pack[item.id];
    assert.ok(typeof svg === 'string' && svg.includes('<svg'), `Missing SVG in ${item.packKey} for ${item.id}`);
    const tags = svg.match(/<[^>]+>/g) || [];
    for (const tag of tags) {
      const attrs = [...tag.matchAll(/\s([a-zA-Z_:-]+)=/g)].map((m) => m[1]);
      assert.equal(new Set(attrs).size, attrs.length, `Duplicate SVG attribute in ${item.id}: ${tag}`);
    }
  }
});

test('buildStudioShapeMarkup namespaces IDs, toggles Coolshapes noise, and recolors solid & gradient shapes', () => {
  const coolPack = JSON.parse(fs.readFileSync(path.join(SHAPES_DIR, 'pack-coolshapes.json'), 'utf8'));
  const coolSvg = coolPack['cool-star-0'];
  assert.ok(coolSvg, 'Expected cool-star-0 in pack-coolshapes.json');

  const specBase = {
    source: 'coolshapes',
    shapeId: 'cool-star-0',
    label: 'Star 1',
    category: 'Star',
    viewBox: '0 0 200 200',
    svgMarkup: coolSvg,
    colorMode: 'original',
    noise: true,
    coolshapeType: 'star',
    coolshapeIndex: 0,
  };

  const withNoise = buildStudioShapeMarkup(specBase, { color: '#0099ff' }, 'layerA');
  assert.ok(withNoise.includes('id="layerA-cs_mask_1_star-1"'), 'Expected namespaced mask id');
  assert.ok(withNoise.includes('url(#layerA-cs_mask_1_star-1)'), 'Expected namespaced url(#...) reference');
  assert.ok(withNoise.includes('cs_noise_1_star-1'), 'Expected noise filter when noise=true');

  const withoutNoise = buildStudioShapeMarkup({ ...specBase, noise: false }, { color: '#0099ff' }, 'layerB');
  assert.ok(!withoutNoise.includes('cs_noise_1_star-1'), 'Expected noise filter removed when noise=false');

  const solidRecolor = buildStudioShapeMarkup(
    { ...specBase, colorMode: 'solid' },
    { color: '#ff5577', strokeColor: '#ffffff', strokeWidth: 4, widthPx: 200 },
    'layerC'
  );
  assert.ok(solidRecolor.includes('id="layerC-cs_mask_1_star-1"'), 'Mask must remain intact on solid recolor');
  assert.ok(solidRecolor.includes('fill="#ff5577"'), 'Expected solid fill override inside masked group');
  assert.ok(solidRecolor.includes('stroke="#ffffff"'), 'Expected border stroke overlay on masked shape');

  const gradientRecolor = buildStudioShapeMarkup(
    { ...specBase, colorMode: 'gradient' },
    { color: '#0099ff', gradientFill: 'linear-gradient(135deg, #0099ff, #6a4cf5)' },
    'layerD'
  );
  assert.ok(gradientRecolor.includes('id="layerD-pf_shape_custom_grad"'), 'Expected namespaced custom linearGradient');
  assert.ok(gradientRecolor.includes('fill="url(#layerD-pf_shape_custom_grad)"'), 'Expected custom gradient fill reference');

  // Monochrome ContentShapes recoloring
  const contentPack = JSON.parse(fs.readFileSync(path.join(SHAPES_DIR, 'pack-contentshapes.json'), 'utf8'));
  const contentSvg = contentPack['contentshapes-1'];
  assert.ok(contentSvg, 'Expected contentshapes-1 in pack-contentshapes.json');
  const recoloredContent = buildStudioShapeMarkup(
    {
      source: 'contentshapes',
      shapeId: 'contentshapes-1',
      label: 'Shape 1',
      category: 'Geometric',
      viewBox: '0 0 256 256',
      svgMarkup: contentSvg,
      colorMode: 'solid',
    },
    { color: '#22c55e' },
    'layerE'
  );
  assert.ok(recoloredContent.includes('#22c55e') && !recoloredContent.includes('currentColor'));

  const placed = placeStudioShapeMarkup(recoloredContent, 10, 20, 120, 120);
  assert.ok(placed.includes('x="10" y="20" width="120" height="120"'));
});

test('generateRandomBlobShape returns valid editable SVG markup', () => {
  const blob = generateRandomBlobShape();
  assert.ok(blob.id.startsWith('blob-rand-'));
  assert.equal(blob.viewBox, '0 0 200 200');
  assert.ok(blob.svgMarkup.includes('<path d="M') && blob.svgMarkup.includes('<linearGradient'));
});
