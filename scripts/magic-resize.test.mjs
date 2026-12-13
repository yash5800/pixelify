// Task 19 (Canvix+Doory port, Wave 5): Magic Resize pure geometry.
// relayoutPages(pages, from, to): normalized layers are scale-free, so the
// port scales only absolute px fields (fontSize, letterSpacing, strokeWidth,
// borderRadius, depth, table metrics) by s = min(toW/fromW, toH/fromH) —
// per page, against that page's Task-10 resolved size — and re-centres
// fixed-size layers in normalized space (pixel size scales by s, relative
// centre preserved, upstream magic.ts rule). Full-bleed layers keep
// x/y/w/h untouched so backgrounds still cover. Targets validate against
// the studio caps (64–8192/side, ≤24 MP) and every output page carries the
// target as a per-page override (Task 10 model).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAGIC_RESIZE_PRESETS,
  isValidMagicResizeTarget,
  magicResizeScale,
  relayoutPages,
} from '../lib/magicResize.ts';
import { resolvePageSize, validatePageSize } from '../lib/studioPageSize.ts';

const EPS = 1e-9;
const near = (a, b) => Math.abs(a - b) < EPS;

function layer(overrides = {}) {
  return {
    id: 'l1',
    kind: 'text',
    name: 'Headline',
    x: 0.1,
    y: 0.1,
    w: 0.8,
    h: 0.2,
    color: '#111111',
    text: 'Hello',
    fontSize: 72,
    letterSpacing: 2,
    strokeColor: '#000000',
    strokeWidth: 3,
    borderRadius: 24,
    depth: 6,
    ...overrides,
  };
}

function page(overrides = {}) {
  return {
    id: 'p1',
    background: '#ffffff',
    layers: [layer()],
    ...overrides,
  };
}

function assertInBounds(layerOut, label) {
  assert.ok(layerOut.x >= -EPS, `${label}: x=${layerOut.x} >= 0`);
  assert.ok(layerOut.y >= -EPS, `${label}: y=${layerOut.y} >= 0`);
  assert.ok(layerOut.x + layerOut.w <= 1 + 1e-9, `${label}: right=${layerOut.x + layerOut.w} <= 1`);
  assert.ok(layerOut.y + layerOut.h <= 1 + 1e-9, `${label}: bottom=${layerOut.y + layerOut.h} <= 1`);
}

test('presets: exactly the 12 upstream channel presets', () => {
  assert.equal(MAGIC_RESIZE_PRESETS.length, 12);
  assert.deepEqual(MAGIC_RESIZE_PRESETS, [
    { name: 'Instagram Story', short: 'Story', width: 1080, height: 1920, group: 'story' },
    { name: 'YouTube Short', short: 'Short', width: 1080, height: 1920, group: 'story' },
    { name: 'TikTok', short: 'TikTok', width: 1080, height: 1920, group: 'story' },
    { name: 'Instagram Post', short: 'Post', width: 1080, height: 1080, group: 'post' },
    { name: 'Instagram Portrait', short: 'Portrait', width: 1080, height: 1350, group: 'post' },
    { name: 'Facebook Post', short: 'Facebook', width: 1200, height: 630, group: 'post' },
    { name: 'X / Twitter Post', short: 'X post', width: 1600, height: 900, group: 'post' },
    { name: 'Presentation 16:9', short: 'Deck', width: 1920, height: 1080, group: 'doc' },
    { name: 'A4 Document', short: 'A4', width: 1240, height: 1754, group: 'doc' },
    { name: 'Poster A3', short: 'Poster', width: 1587, height: 2245, group: 'print' },
    { name: 'Business Card', short: 'Card', width: 1050, height: 600, group: 'print' },
    { name: 'YouTube Thumbnail', short: 'Thumb', width: 1280, height: 720, group: 'post' },
  ]);
  for (const preset of MAGIC_RESIZE_PRESETS) {
    assert.equal(validatePageSize(preset), true, `${preset.name} passes studio caps`);
    assert.equal(isValidMagicResizeTarget(preset), true, `${preset.name} is a valid target`);
  }
});

test('brief Step 1: 1080×1080 → 1080×1920 keeps layers in bounds, font factor 1, full-bleed covers', () => {
  const from = { width: 1080, height: 1080 };
  const to = { width: 1080, height: 1920 };
  // s = min(1080/1080, 1920/1080) = 1, so typography keeps its exact size.
  assert.equal(magicResizeScale(from, to), 1);

  const input = [
    page({
      layers: [
        layer(),
        layer({ id: 'bg', kind: 'image', name: 'Background', x: 0, y: 0, w: 1, h: 1, fontSize: undefined }),
        layer({ id: 'footer', kind: 'text', x: 0.05, y: 0.85, w: 0.9, h: 0.1, fontSize: 28 }),
      ],
    }),
  ];
  const [out] = relayoutPages(input, from, to);

  for (const l of out.layers) assertInBounds(l, l.id);
  assert.equal(out.layers[0].fontSize, 72, 'headline scaled by expected factor 1');
  assert.equal(out.layers[2].fontSize, 28, 'footer scaled by expected factor 1');

  // Full-bleed background untouched: still covers the whole page.
  const bg = out.layers[1];
  assert.deepEqual({ x: bg.x, y: bg.y, w: bg.w, h: bg.h }, { x: 0, y: 0, w: 1, h: 1 });

  // Fixed-size headline: width factor 1, height absorbs the aspect change
  // (h × s/sy), relative centre preserved.
  const head = out.layers[0];
  assert.ok(near(head.w, 0.8), `w=${head.w}`);
  assert.ok(near(head.h, 0.2 * (1080 / 1920)), `h=${head.h}`);
  assert.ok(near(head.y + head.h / 2, 0.1 + 0.2 / 2), 'centre y preserved');
  assert.ok(near(head.x + head.w / 2, 0.1 + 0.8 / 2), 'centre x preserved');
});

test('absolute fields scale by s: 2× upscale and 0.5× downscale', () => {
  const up = relayoutPages([page()], { width: 1080, height: 1080 }, { width: 2160, height: 2160 })[0].layers[0];
  assert.equal(up.fontSize, 144);
  assert.equal(up.letterSpacing, 4);
  assert.equal(up.strokeWidth, 6);
  assert.equal(up.borderRadius, 48);
  assert.equal(up.depth, 12);

  // 1080×1080 → 540×1080: s = min(0.5, 1) = 0.5.
  const down = relayoutPages([page()], { width: 1080, height: 1080 }, { width: 540, height: 1080 })[0].layers[0];
  assert.equal(down.fontSize, 36);
  assert.equal(down.letterSpacing, 1);
  assert.equal(down.strokeWidth, 1.5);
  assert.equal(down.borderRadius, 12);
  assert.ok(near(down.w, 0.8), 'width axis is the limiting axis: w unchanged in normalized space');
  assert.ok(near(down.h, 0.1), `h=${down.h} halves`);
});

test('same-aspect resize is a plain normalized no-op for geometry', () => {
  const out = relayoutPages([page()], { width: 1080, height: 1080 }, { width: 540, height: 540 })[0].layers[0];
  assert.ok(near(out.x, 0.1) && near(out.y, 0.1) && near(out.w, 0.8) && near(out.h, 0.2), JSON.stringify({ x: out.x, y: out.y, w: out.w, h: out.h }));
  assert.equal(out.fontSize, 36, 'fonts still scale by 0.5');
});

test('bounds preservation for every preset from a square design', () => {
  const input = [
    page({
      layers: [
        layer({ id: 'a', x: 0, y: 0, w: 1, h: 1 }),
        layer({ id: 'b', x: 0.9, y: 0.9, w: 0.1, h: 0.1 }),
        layer({ id: 'c', x: 0.45, y: 0.45, w: 0.1, h: 0.1 }),
        layer({ id: 'd', x: 0, y: 0.8, w: 0.3, h: 0.2 }),
      ],
    }),
  ];
  for (const preset of MAGIC_RESIZE_PRESETS) {
    const [out] = relayoutPages(input, { width: 1080, height: 1080 }, preset);
    for (const l of out.layers) assertInBounds(l, `${preset.short}:${l.id}`);
    // Centre-preserved (upstream rule): the left-flush layer's centre
    // stays at its relative position even when its box shrinks.
    const flush = out.layers[3];
    assert.ok(near(flush.x + flush.w / 2, 0.15), `${preset.short}: centre x preserved`);
    assert.ok(near(flush.y + flush.h / 2, 0.9), `${preset.short}: centre y preserved`);
  }
});

test('bleed layers outside the page keep their intent (no forced clamp)', () => {
  const bleed = layer({ id: 'bleed', kind: 'circle', x: -0.1, y: -0.1, w: 0.4, h: 0.4, fontSize: undefined });
  const [out] = relayoutPages([page({ layers: [bleed] })], { width: 1080, height: 1080 }, { width: 1080, height: 1920 });
  const l = out.layers[0];
  assert.ok(l.x < 0, 'still bleeds off the top-left');
  assert.ok(near(l.x + l.w / 2, -0.1 + 0.4 / 2), 'centre preserved');
  assert.ok(near(l.h, 0.4 * (1080 / 1920)), `h=${l.h} scaled by s/sy`);
});

test('tables: cell fonts and metrics scale, fraction tracks unchanged', () => {
  const tableLayer = layer({
    id: 'tbl',
    kind: 'table',
    fontSize: undefined,
    table: {
      rows: 2,
      cols: 2,
      colWidths: [0.25, 0.75],
      rowHeights: [0.4, 0.6],
      cells: {
        '0:0': { text: 'A', fontSize: 20 },
        '0:1': { text: 'B' },
      },
      borderColor: '#262626',
      borderWidth: 2,
      borderPreset: 'all',
      tableSpacing: 4,
      cellSpacing: 6,
      defaultBgColor: 'transparent',
    },
  });
  const out = relayoutPages([page({ layers: [tableLayer] })], { width: 1080, height: 1080 }, { width: 540, height: 540 })[0].layers[0];
  assert.equal(out.table.cells['0:0'].fontSize, 10, 'cell font scales by 0.5');
  assert.equal(out.table.cells['0:1'].fontSize, undefined, 'unset cell font stays unset');
  assert.equal(out.table.borderWidth, 1);
  assert.equal(out.table.cellSpacing, 3);
  assert.equal(out.table.tableSpacing, 2);
  assert.deepEqual(out.table.colWidths, [0.25, 0.75]);
  assert.deepEqual(out.table.rowHeights, [0.4, 0.6]);
  assert.notEqual(out.table, tableLayer.table, 'table copied, not shared');
  assert.notEqual(out.table.cells['0:0'], tableLayer.table.cells['0:0'], 'cells copied, not shared');
});

test('per-page sizes: each page scales from its own resolved size; outputs carry the target override', () => {
  const from = { width: 1080, height: 1080 };
  const to = { width: 1080, height: 1920 };
  const input = [
    page({ id: 'square', layers: [layer({ fontSize: 64 })] }),
    // Deck page at 1920×1080: s = min(1080/1920, 1920/1080) = 0.5625 → 64 → 36.
    page({ id: 'deck', width: 1920, height: 1080, unit: 'px', layers: [layer({ fontSize: 64 })] }),
  ];
  const out = relayoutPages(input, from, to);
  assert.equal(out[0].layers[0].fontSize, 64);
  assert.equal(out[1].layers[0].fontSize, 36);
  for (const p of out) {
    assert.equal(p.width, 1080);
    assert.equal(p.height, 1920);
    assert.equal(p.unit, 'px');
    // Task 10 model: the override wins over any project size.
    assert.deepEqual(resolvePageSize(p, { width: 1200, height: 900 }), { width: 1080, height: 1920 });
  }
});

test('invalid targets throw against the studio caps', () => {
  const input = [page()];
  const from = { width: 1080, height: 1080 };
  for (const to of [
    { width: 9000, height: 900 },
    { width: 6000, height: 5000 },
    { width: 63, height: 900 },
    { width: 1080.5, height: 1920 },
    { width: 0, height: 0 },
  ]) {
    assert.throws(() => relayoutPages(input, from, to), /Invalid Magic Resize target/, JSON.stringify(to));
  }
  assert.equal(isValidMagicResizeTarget({ width: 9000, height: 900 }), false);
  assert.equal(isValidMagicResizeTarget({ width: 8192, height: 2929 }), true);
});

test('pure: input pages/layers are never mutated, outputs are new objects', () => {
  const input = [page()];
  const snapshot = JSON.parse(JSON.stringify(input));
  const out = relayoutPages(input, { width: 1080, height: 1080 }, { width: 2160, height: 2160 });
  assert.deepEqual(JSON.parse(JSON.stringify(input)), snapshot);
  assert.notEqual(out[0], input[0]);
  assert.notEqual(out[0].layers[0], input[0].layers[0]);
});

test('unset absolute fields stay unset; zero stroke stays zero; tiny fonts clamp at 6', () => {
  const bare = layer({ id: 'bare', kind: 'rect', fontSize: undefined, letterSpacing: undefined, strokeWidth: undefined, borderRadius: undefined, depth: undefined });
  const [out] = relayoutPages([page({ layers: [bare] })], { width: 1080, height: 1080 }, { width: 2160, height: 2160 });
  assert.equal(out.layers[0].fontSize, undefined);
  assert.equal(out.layers[0].strokeWidth, undefined);
  assert.equal(out.layers[0].borderRadius, undefined);

  const noStroke = layer({ id: 'ns', strokeWidth: 0, fontSize: 4 });
  const [out2] = relayoutPages([page({ layers: [noStroke] })], { width: 1080, height: 1080 }, { width: 540, height: 540 });
  assert.equal(out2.layers[0].strokeWidth, 0);
  assert.equal(out2.layers[0].fontSize, 6, 'font clamp floor');
});

test('line layers keep a visible stroke floor while shapes may go to 0', () => {
  const line = layer({ id: 'ln', kind: 'line', fontSize: undefined, strokeWidth: 0.6 });
  const [out] = relayoutPages([page({ layers: [line] })], { width: 1080, height: 1080 }, { width: 270, height: 270 });
  assert.equal(out.layers[0].strokeWidth, 0.5);
});
