import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { buildThumbSvg } from '../components/icons/icon-utils.ts';
import {
  buildStudioShapeMarkup,
  extractSvgPaletteColors,
} from '../lib/studioShapes.ts';
import {
  composeHumaansCharacterSpec,
  composeOpenPeepsCharacterSpec,
  isOpenPeepsSittingPose,
} from '../lib/studioCharacterBuilder.ts';

const require = createRequire(import.meta.url);
const iconManifest = require('../data/icons/manifest.json');

test('illustrations manifest has 773 unique clean assets including Humaans single pieces and full IraDesign set', () => {
  const manifestPath = path.join(process.cwd(), 'public', 'illustrations', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.version, 1);
  assert.equal(manifest.total, 773);
  assert.equal(manifest.items.length, manifest.total);

  const packCounts = Object.fromEntries(manifest.packs.map((p) => [p.id, p.count]));
  assert.equal(packCounts.humaans, 79);
  assert.equal(packCounts.iradesign, 140);
  assert.equal(packCounts.openpeeps, 358);

  const humaansCats = new Set(manifest.items.filter((i) => i.pack === 'humaans').map((i) => i.category));
  for (const cat of ['Standing', 'Sitting', 'Head', 'Body', 'Bottom', 'Objects', 'Scene']) {
    assert.ok(humaansCats.has(cat), `Missing Humaans category ${cat}`);
  }

  const iraCats = new Set(manifest.items.filter((i) => i.pack === 'iradesign').map((i) => i.category));
  for (const cat of ['Scenes', 'Characters', 'Objects', 'Backgrounds', 'Outline Characters', 'Outline Objects']) {
    assert.ok(iraCats.has(cat), `Missing IraDesign category ${cat}`);
  }

  const seenPaths = new Set();
  for (const item of manifest.items) {
    assert.ok(!seenPaths.has(item.path), `Duplicate manifest path: ${item.path}`);
    seenPaths.add(item.path);
    assert.ok(!item.path.includes('__MACOSX') && !item.path.endsWith('.psd') && !item.path.endsWith('.fig'));
    assert.ok(item.width > 0 && item.height > 0);

    if (item.format === 'svg') {
      const svg = fs.readFileSync(path.join(process.cwd(), 'public', item.path), 'utf8');
      assert.equal(/&quot(?!;)/.test(svg), false, `Malformed &quot entity in ${item.path}`);
      assert.ok(/<svg\b/i.test(svg) && /<\/svg>/i.test(svg), `Invalid SVG root in ${item.path}`);
    }
  }
});

test('new SVG icon packs match manifest counts and Lukasz SVGs include xmlns:xlink', () => {
  const newPacks = [
    'audio',
    'feather',
    'ionicons',
    'phosphor-regular',
    'phosphor-bold',
    'phosphor-duotone',
    'phosphor-fill',
    'phosphor-light',
    'phosphor-thin',
    'remix',
    'lukasz',
  ];

  for (const category of newPacks) {
    const packPath = path.join(process.cwd(), 'public', 'icon-library', `${category}.json`);
    const list = JSON.parse(fs.readFileSync(packPath, 'utf8'));
    assert.equal(iconManifest[category], list.length, `Count mismatch for ${category}`);
    assert.ok(list.length > 0);
    assert.ok(list[0].body && list[0].width > 0 && list[0].height > 0);
  }
  assert.equal(iconManifest.audio, 8);

  const lukaszIcons = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'public', 'icon-library', 'lukasz.json'), 'utf8')
  );
  assert.equal(lukaszIcons.length, 242);
  for (const icon of lukaszIcons) {
    const thumb = buildThumbSvg(icon, 64, '#e4e4e7');
    if (thumb.includes('xlink:href')) {
      assert.ok(
        thumb.includes('xmlns:xlink="http://www.w3.org/1999/xlink"'),
        `Missing xmlns:xlink for ${icon.id}`
      );
    }
  }
});

test('per-color SVG palette controls extract and replace single colors without flattening whole character', () => {
  const sampleSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="20" r="12" fill="#B28B67"/><rect x="30" y="35" width="40" height="40" fill="#2563EB"/><rect x="35" y="75" width="12" height="20" fill="#1F2937"/></svg>';
  const palette = extractSvgPaletteColors(sampleSvg);
  assert.deepEqual(palette, ['#b28b67', '#2563eb', '#1f2937']);

  const updated = buildStudioShapeMarkup(
    {
      source: 'illustration',
      shapeId: 'test-char',
      label: 'Test Character',
      category: 'Standing',
      viewBox: '0 0 100 100',
      svgMarkup: sampleSvg,
      colorMode: 'original',
      colorReplacements: { '#2563eb': '#ef4444' },
    },
    { color: '#ffffff' },
    'test'
  );

  assert.ok(updated.includes('#B28B67') || updated.includes('#b28b67'), 'Skin fill should stay intact');
  assert.ok(updated.includes('#ef4444'), 'Shirt color should change to red');
  assert.equal(updated.toLowerCase().includes('#2563eb'), false, 'Old shirt color should be replaced');
});

test('composeHumaansCharacterSpec & composeOpenPeepsCharacterSpec assemble real SVG folder parts cleanly', () => {
  const head = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/humaans/head/front-Airy.svg'), 'utf8');
  const body = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/humaans/body/Hoodie.svg'), 'utf8');
  const btm = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/humaans/bottom/sitting-Sweat-Pants.svg'), 'utf8');
  const obj = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/humaans/objects/seat-Cube.svg'), 'utf8');

  const humSpec = composeHumaansCharacterSpec({
    mode: 'sitting',
    headSvg: head,
    bodySvg: body,
    bottomSvg: btm,
    objectSvg: obj,
  });
  assert.equal(humSpec.source, 'illustration');
  assert.equal(humSpec.colorMode, 'original');
  assert.ok(humSpec.svgMarkup.includes('<svg') && humSpec.svgMarkup.includes('</svg>'));
  assert.equal(humSpec.svgMarkup.includes('Objects/Seat/Ball'), false, 'Embedded ball seat should be replaced cleanly by chosen Cube seat');

  const opBody = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/openpeeps/body/Blazer-Black-Tee.svg'), 'utf8');
  const opHead = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/openpeeps/head/Afro.svg'), 'utf8');
  const opFace = fs.readFileSync(path.join(process.cwd(), 'public/illustrations/openpeeps/face/Calm.svg'), 'utf8');
  const opSpec = composeOpenPeepsCharacterSpec({
    mode: 'bust',
    bodyOrPoseSvg: opBody,
    headSvg: opHead,
    faceSvg: opFace,
  });
  assert.equal(opSpec.viewBox, '0 0 1132 1463');
  assert.ok(opSpec.svgMarkup.includes('translate(147, 639)') && opSpec.svgMarkup.includes('translate(531, 366)'));
  assert.equal(isOpenPeepsSittingPose({
    id: 'test-bike',
    pack: 'openpeeps',
    category: 'Pose',
    label: 'Bike',
    path: 'illustrations/openpeeps/pose/bike.svg',
    format: 'svg',
    width: 1534,
    height: 1856,
  }), true);
});

test('removed vector stickers (gfx-*) and audio presets from DesignAssets / ElementShelves while keeping mockups', () => {
  const designAssetsSrc = fs.readFileSync(path.join(process.cwd(), 'components/bgremove/DesignAssets.ts'), 'utf8');
  const shelvesSrc = fs.readFileSync(path.join(process.cwd(), 'components/bgremove/ElementShelves.ts'), 'utf8');

  assert.equal(/key:\s*'gfx-/.test(designAssetsSrc), false, 'Expected gfx-* vector stickers removed');
  assert.equal(/key:\s*'audio-/.test(shelvesSrc), false, 'Expected audio-* presets removed from ElementShelves');
  assert.ok(/section:\s*'mockups'/.test(shelvesSrc), 'Expected mockup presets preserved');
});
