// Task 4 (Canvix+Doory port, Wave 1): pure Aurora/Ink variant generator.
//   Aurora — hue-rotate colourway (near-monochrome stays put)
//   Ink    — same-category font swap via a caller-supplied map
// Inputs are never mutated (tests deep-freeze them).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAuroraVariant,
  applyInkVariant,
  withTemplateVariants,
  DEFAULT_INK_FONT_MAP,
} from '../lib/templateVariants.ts';
import { FONT_FAMILIES } from '../components/bgremove/DesignAssets.ts';

const hueOf = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let hDeg;
  if (max === r) hDeg = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) hDeg = ((b - r) / d + 2) * 60;
  else hDeg = ((r - g) / d + 4) * 60;
  return hDeg;
};

const layer = (extra = {}) => ({
  id: 'l1', kind: 'text', name: 'Layer', x: 0, y: 0, w: 0.5, h: 0.2,
  color: '#FF0000', text: 'SALE', fontFamily: 'Inter', ...extra,
});

const deepFreeze = (value) => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
};

test('Aurora hue-rotates a pure red text color (150° upstream step)', () => {
  const [out] = applyAuroraVariant([layer({ color: '#FF0000' })]);
  assert.notEqual(out.color.toLowerCase(), '#ff0000');
  const hue = hueOf(out.color);
  assert.ok(Math.abs(hue - 150) <= 3, `expected hue ~150, got ${hue} (${out.color})`);
});

test('Aurora leaves near-white / near-black / transparent unchanged', () => {
  const layers = [
    layer({ id: 'a', color: '#FFFFFF' }),
    layer({ id: 'b', color: '#FAFAFA' }),
    layer({ id: 'c', color: '#000000' }),
    layer({ id: 'd', color: '#0A0A0A' }),
    layer({ id: 'e', color: 'transparent' }),
    layer({ id: 'f', color: '#808080' }), // pure grey: saturation 0
  ];
  const out = applyAuroraVariant(layers);
  assert.deepEqual(out.map((l) => l.color), layers.map((l) => l.color));
});

test('Aurora leaves non-hex / named colors untouched', () => {
  const [out] = applyAuroraVariant([
    layer({ color: 'white', gradientFill: 'none', strokeColor: 'currentColor' }),
  ]);
  assert.equal(out.color, 'white');
  assert.equal(out.gradientFill, 'none');
  assert.equal(out.strokeColor, 'currentColor');
});

test('Aurora walks every layer color field', () => {
  const input = layer({
    color: '#FF0000',
    gradientFill: 'linear-gradient(180deg, #FF0000, #0000FF)',
    strokeColor: '#FF0000',
    strokeWidth: 2,
    bgPill: '#FF0000',
    textShadow: '2px 2px 4px #FF0000',
    depthColor: '#FF0000',
    table: {
      rows: 1, cols: 1, colWidths: [1], rowHeights: [1],
      borderColor: '#FF0000', borderWidth: 1, borderPreset: 'all',
      tableSpacing: 0, cellSpacing: 4, defaultBgColor: '#FF0000',
      cells: { '0:0': { text: 'X', bgColor: '#FF0000', textColor: '#00FF00', fontFamily: 'Inter' } },
    },
    shapeSpec: {
      source: 'basic', shapeId: 'star', label: 'Star', category: 'basic',
      viewBox: '0 0 24 24', svgMarkup: '<svg/>', colorMode: 'solid',
      colorReplacements: { '#111111': '#FF0000' },
    },
    chart: { kind: 'bar', values: [1], labels: ['Q1'], palette: ['#FF0000'] },
    animatedIcon: { iconId: 'i1', source: 'kineticons', packageKey: 'p', label: 'I', variant: 'outline', trigger: 'hover', strokeWidth: 2, speed: 1, secondaryColor: '#FF0000' },
    studioIcon: {
      icon: { name: 'x' }, scale: 1,
      options: {
        size: 24, fg: '#FF0000', gradient: true, gradientFrom: '#FF0000', gradientTo: '#0000FF',
        strokeWidth: 2, rotation: 0, opacity: 100, background: 'circle', backgroundColor: '#FF0000',
        padding: 4, brightness: 100, contrast: 100, saturation: 100, grayscale: 0, hue: 0,
        shadow: true, shadowColor: '#FF0000', shadowBlur: 4,
      },
    },
  });
  const [out] = applyAuroraVariant([input]);
  const changed = (v) => typeof v === 'string' && v.toLowerCase() !== '#ff0000';
  assert.ok(changed(out.color), 'color');
  assert.match(out.gradientFill, /^linear-gradient\(180deg, #[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
  assert.ok(!out.gradientFill.includes('#FF0000') && !out.gradientFill.includes('#0000FF'), 'gradient stops recolored');
  assert.ok(changed(out.strokeColor), 'strokeColor');
  assert.ok(changed(out.bgPill), 'bgPill');
  assert.ok(changed(out.depthColor), 'depthColor');
  assert.match(out.textShadow, /#[0-9a-f]{6}$/);
  assert.ok(!out.textShadow.includes('#FF0000'), 'textShadow hex recolored');
  assert.ok(changed(out.table.borderColor), 'table.borderColor');
  assert.ok(changed(out.table.defaultBgColor), 'table.defaultBgColor');
  assert.ok(changed(out.table.cells['0:0'].bgColor), 'cell bgColor');
  assert.notEqual(out.table.cells['0:0'].textColor.toLowerCase(), '#00ff00', 'cell textColor');
  // colorReplacements: values recolored, keys (source palette) untouched
  assert.deepEqual(Object.keys(out.shapeSpec.colorReplacements), ['#111111']);
  assert.ok(changed(out.shapeSpec.colorReplacements['#111111']), 'shapeSpec replacement value');
  assert.ok(changed(out.chart.palette[0]), 'chart.palette');
  assert.ok(changed(out.animatedIcon.secondaryColor), 'animatedIcon.secondaryColor');
  for (const f of ['fg', 'gradientFrom', 'gradientTo', 'backgroundColor', 'shadowColor']) {
    assert.ok(changed(out.studioIcon.options[f]), `studioIcon.options.${f}`);
  }
  // non-color spec fields untouched
  assert.equal(out.table.cells['0:0'].text, 'X');
  assert.equal(out.shapeSpec.shapeId, 'star');
});

test('Ink swaps only mapped font families; colors untouched', () => {
  const layers = [
    layer({ id: 'a', fontFamily: 'Inter' }),
    layer({ id: 'b', fontFamily: 'Poppins' }),
    layer({ id: 'c', fontFamily: undefined }),
    layer({
      id: 'd', kind: 'table', fontFamily: undefined,
      table: {
        rows: 1, cols: 2, colWidths: [0.5, 0.5], rowHeights: [1],
        borderColor: '#111111', borderWidth: 1, borderPreset: 'all', tableSpacing: 0, cellSpacing: 0, defaultBgColor: 'transparent',
        cells: {
          '0:0': { text: 'A', fontFamily: 'Inter' },
          '0:1': { text: 'B', fontFamily: 'Poppins' },
        },
      },
    }),
  ];
  const out = applyInkVariant(layers, { Inter: 'Manrope' });
  assert.equal(out[0].fontFamily, 'Manrope');
  assert.equal(out[1].fontFamily, 'Poppins'); // unmapped stays
  assert.equal(out[2].fontFamily, undefined);
  assert.equal(out[3].table.cells['0:0'].fontFamily, 'Manrope');
  assert.equal(out[3].table.cells['0:1'].fontFamily, 'Poppins');
  for (const l of out) assert.equal(l.color, '#FF0000', 'Ink never touches colors');
});

test('pure: deep-frozen inputs are never mutated (identity + contents)', () => {
  const layers = [
    layer({
      gradientFill: 'linear-gradient(90deg, #FF0000, #0000FF)',
      table: {
        rows: 1, cols: 1, colWidths: [1], rowHeights: [1],
        borderColor: '#FF0000', borderWidth: 1, borderPreset: 'all', tableSpacing: 0, cellSpacing: 0, defaultBgColor: '#FF0000',
        cells: { '0:0': { text: 'X', bgColor: '#FF0000', fontFamily: 'Inter' } },
      },
    }),
  ];
  const snapshot = JSON.stringify(layers);
  const frozen = deepFreeze(layers);
  const aurora = applyAuroraVariant(frozen);
  const ink = applyInkVariant(frozen, { Inter: 'Manrope' });
  assert.equal(JSON.stringify(frozen), snapshot);
  assert.equal(frozen[0], layers[0], 'input array still holds the original objects');
  assert.notEqual(aurora, frozen);
  assert.notEqual(aurora[0], frozen[0]);
  assert.notEqual(ink[0], frozen[0]); // fontFamily swapped -> new layer object
  assert.notEqual(aurora[0].table, frozen[0].table);
  assert.notEqual(ink[0].table.cells['0:0'], frozen[0].table.cells['0:0']);
});

test('empty input stays empty; deterministic across runs', () => {
  assert.deepEqual(applyAuroraVariant([]), []);
  assert.deepEqual(applyInkVariant([], { Inter: 'Manrope' }), []);
  const layers = [layer()];
  assert.deepEqual(applyAuroraVariant(layers), applyAuroraVariant(layers));
});

test('withTemplateVariants: 2 clones per base with suffixed ids (R1)', () => {
  const base = {
    id: 'canvix-demo',
    title: 'Demo',
    bg: '#FF0000',
    accent: '#FF0000',
    ink: '#111111',
    palette: ['#FF0000', '#FFFFFF'],
    headlineFont: 'Inter',
    fontDependencies: ['Inter', 'Poppins'],
    layers: [layer({ id: undefined })],
    additionalPages: [{ background: '#FF0000', layers: [layer({ id: undefined, color: '#00FF00' })] }],
  };
  delete base.layers[0].id;
  delete base.additionalPages[0].layers[0].id;
  const snapshot = JSON.stringify(base);
  const frozen = deepFreeze(structuredClone(base));
  const variants = withTemplateVariants([frozen]);
  assert.equal(JSON.stringify(frozen), snapshot, 'base template not mutated');
  assert.equal(variants.length, 2);
  const [aurora, ink] = variants;
  assert.equal(aurora.id, 'canvix-demo-aurora');
  assert.equal(ink.id, 'canvix-demo-ink');

  // Aurora: template-level colors + page backgrounds rotate, fonts stay
  assert.ok(Math.abs(hueOf(aurora.bg) - 150) <= 3, `aurora bg hue ${aurora.bg}`);
  assert.ok(Math.abs(hueOf(aurora.accent) - 150) <= 3, 'aurora accent');
  assert.equal(aurora.ink, '#111111'); // near-black neutral stays
  assert.ok(Math.abs(hueOf(aurora.palette[0]) - 150) <= 3, 'aurora palette[0]');
  assert.equal(aurora.palette[1], '#FFFFFF');
  assert.ok(Math.abs(hueOf(aurora.additionalPages[0].background) - 150) <= 3, 'aurora page-2 bg');
  assert.equal(aurora.headlineFont, 'Inter');
  assert.deepEqual(aurora.fontDependencies, ['Inter', 'Poppins']);
  assert.equal(aurora.layers[0].fontFamily, 'Inter');
  assert.equal(aurora.title, 'Demo · Aurora');

  // Ink: fonts swap (default map), colors stay
  assert.equal(ink.bg, '#FF0000');
  assert.equal(ink.accent, '#FF0000');
  assert.equal(ink.additionalPages[0].background, '#FF0000');
  assert.equal(ink.headlineFont, 'Manrope'); // DEFAULT_INK_FONT_MAP Inter -> Manrope
  assert.deepEqual(ink.fontDependencies, ['Manrope', 'Montserrat']); // Inter→Manrope, Poppins→Montserrat (default map)
  assert.equal(ink.layers[0].fontFamily, 'Manrope');
  assert.equal(ink.layers[0].color, '#FF0000');
  assert.equal(ink.title, 'Demo · Ink');

  // Template layers carry no id to begin with; clones preserve that.
  assert.equal('id' in aurora.layers[0], false);

  // Multiple bases fan out 2-each, order aurora-then-ink per base.
  const two = withTemplateVariants([base, { ...base, id: 'canvix-other' }]);
  assert.deepEqual(two.map((t) => t.id), [
    'canvix-demo-aurora', 'canvix-demo-ink', 'canvix-other-aurora', 'canvix-other-ink',
  ]);
});

test('withTemplateVariants tolerates minimal templates (id + layers only)', () => {
  const [aurora, ink] = withTemplateVariants([{ id: 'mini', layers: [layer()] }]);
  assert.equal(aurora.id, 'mini-aurora');
  assert.equal(ink.id, 'mini-ink');
  assert.equal(aurora.title, undefined);
  assert.equal(ink.title, undefined);
});

test('outputs are independent deep copies: mutating variant nested data never touches base or sibling', () => {
  const richLayer = () => {
    const l = layer({
      grid: { title: 'G', columns: ['A'], rows: [['cell']], variant: 'plain' },
      form: { title: 'F', fields: [{ kind: 'text', label: 'Name' }], variant: 'card' },
      sheet: { title: 'S', columns: ['A'], rows: [['1']] },
      stroke: { brush: 'pen', points: [{ x: 1, y: 2 }] },
      filters: { brightness: 100, contrast: 100, saturate: 100, blur: 0 },
      lineSpec: { variant: 'straight', dash: 'solid' },
      chart: { kind: 'bar', values: [1, 2], labels: ['Q1', 'Q2'], palette: ['#FF0000'] },
      table: {
        rows: 1, cols: 1, colWidths: [0.5], rowHeights: [1],
        borderColor: '#111111', borderWidth: 1, borderPreset: 'all', tableSpacing: 0, cellSpacing: 0, defaultBgColor: '#FFFFFF',
        cells: { '0:0': { text: 'X', bgColor: '#FF0000', fontFamily: 'Poppins' } },
      },
      // no colorReplacements: the finding's shared-shapeSpec case
      shapeSpec: {
        source: 'basic', shapeId: 'star', label: 'Star', category: 'basic',
        viewBox: '0 0 24 24', svgMarkup: '<svg/>', colorMode: 'solid',
      },
      studioIcon: {
        icon: { name: 'star' }, scale: 1,
        options: {
          size: 24, fg: '#FF0000', gradient: false, gradientFrom: '#FF0000', gradientTo: '#0000FF',
          strokeWidth: 2, rotation: 0, opacity: 100, background: 'none', backgroundColor: '#FF0000',
          padding: 4, brightness: 100, contrast: 100, saturation: 100, grayscale: 0, hue: 0,
          shadow: false, shadowColor: '#FF0000', shadowBlur: 4,
        },
      },
    });
    delete l.id;
    return l;
  };
  const base = {
    id: 'canvix-rich', title: 'Rich', bg: '#FF0000', accent: '#FF0000', ink: '#111111',
    palette: ['#FF0000'], headlineFont: 'Inter', fontDependencies: ['Inter', 'Poppins'],
    tags: ['sale'], platforms: ['instagram'],
    assetSources: [{ path: '/x.svg', creator: 'C', source: 'S', license: 'MIT', licenseUrl: '' }],
    layers: [richLayer()],
    additionalPages: [{ background: '#FF0000', layers: [richLayer()] }],
  };
  const [aurora, ink] = withTemplateVariants([base]);
  const baseSnap = JSON.stringify(base);
  const inkSnap = JSON.stringify(ink);

  // Reference independence up front (incl. Ink's unswapped-for-this-layer palette)
  assert.notEqual(aurora.layers[0], base.layers[0]);
  assert.notEqual(aurora.layers[0].grid, base.layers[0].grid);
  assert.notEqual(aurora.layers[0].shapeSpec, base.layers[0].shapeSpec);
  assert.notEqual(aurora.tags, base.tags);
  assert.notEqual(ink.palette, base.palette);
  assert.notEqual(ink.layers[0].table.cells['0:0'], base.layers[0].table.cells['0:0']);

  // Mutate aurora's nested plain data everywhere
  const L = aurora.layers[0];
  L.grid.rows[0][0] = 'MUT';
  L.form.fields[0].label = 'MUT';
  L.sheet.rows[0][0] = 'MUT';
  L.stroke.points[0].x = 999;
  L.filters.brightness = 1;
  L.lineSpec.dash = 'dotted';
  L.chart.values[0] = 999;
  L.chart.labels[0] = 'MUT';
  L.table.colWidths[0] = 9;
  L.table.rowHeights[0] = 9;
  L.table.cells['0:0'].text = 'MUT';
  L.shapeSpec.svgMarkup = 'MUT';
  L.studioIcon.icon.name = 'MUT';
  aurora.tags[0] = 'MUT';
  aurora.platforms[0] = 'MUT';
  aurora.assetSources[0].path = 'MUT';
  aurora.fontDependencies[0] = 'MUT';
  aurora.palette[0] = 'MUT';
  aurora.additionalPages[0].layers[0].grid.rows[0][0] = 'MUT';
  assert.equal(JSON.stringify(base), baseSnap, 'base unchanged after aurora mutation');
  assert.equal(JSON.stringify(ink), inkSnap, 'ink sibling unchanged after aurora mutation');

  // Mutate ink's nested plain data; base and (mutated) aurora stay put
  const auroraSnap = JSON.stringify(aurora);
  const I = ink.layers[0];
  I.grid.rows[0][0] = 'MUT2';
  I.table.colWidths[0] = 7;
  I.chart.values[0] = 7;
  I.shapeSpec.label = 'MUT2';
  ink.tags[0] = 'MUT2';
  ink.palette[0] = 'MUT2';
  ink.assetSources[0].creator = 'MUT2';
  assert.equal(JSON.stringify(base), baseSnap, 'base unchanged after ink mutation');
  assert.equal(JSON.stringify(aurora), auroraSnap, 'aurora unchanged after ink mutation');
});

test('Ink unswapped layers/cells are copies, not input references; Blob passes by reference', () => {
  const blob = new Blob(['x']);
  const input = [layer({
    fontFamily: 'Poppins', // unmapped in the map below
    blob,
    table: {
      rows: 1, cols: 1, colWidths: [1], rowHeights: [1],
      borderColor: '#111111', borderWidth: 1, borderPreset: 'all', tableSpacing: 0, cellSpacing: 0, defaultBgColor: 'transparent',
      cells: { '0:0': { text: 'A', fontFamily: 'Poppins' } },
    },
  })];
  const [out] = applyInkVariant(input, { Inter: 'Manrope' });
  assert.notEqual(out, input[0]);
  assert.notEqual(out.table, input[0].table);
  assert.notEqual(out.table.cells['0:0'], input[0].table.cells['0:0']);
  assert.equal(out.fontFamily, 'Poppins');
  assert.equal(out.blob, blob, 'Blob is uncloneable plain-data-external: passes by reference');
  out.table.cells['0:0'].text = 'MUT';
  assert.equal(input[0].table.cells['0:0'].text, 'A');

  const [aOut] = applyAuroraVariant(input);
  assert.notEqual(aOut, input[0]);
  assert.equal(aOut.blob, blob);
});

test('default Ink map only targets fonts present in the Pixelify catalog', () => {
  const catalog = new Set(FONT_FAMILIES.map((f) => f.id));
  for (const [from, to] of Object.entries(DEFAULT_INK_FONT_MAP)) {
    assert.ok(catalog.has(to), `${from} -> ${to}: target must be a bundled family`);
    assert.notEqual(from, to);
  }
});
