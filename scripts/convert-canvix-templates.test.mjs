// Wave 0 converter spike tests: Canvix TemplateDef/PageData -> Pixelify
// StudioLayer / StudioTemplateDefinition.
// Fixtures in scripts/fixtures/canvix-spike/ are data copies of real Canvix
// templates (mega-sale text subset, prompt-playground, podcast-quote-card +
// one injected image) plus synthetic group/table pages (no shipped Canvix
// template uses group/table elements — see docs/audits/canvix-doory-port-wave0.md §7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  convertCanvixPage,
  convertCanvixTemplate,
  convertCanvixTemplateDetailed,
  loadCanvixBaseTemplates,
  renderConvertedCanvixTemplates,
  CANVIX_COLLECTION_FILES,
  PIXELIFY_FONT_FAMILIES,
  resolveFontFamily,
} from './convert-canvix-templates.mjs';
import { FONT_FAMILIES } from '../components/bgremove/DesignAssets.ts';
import { CONVERTED_CANVIX_TEMPLATES } from '../Real_Assests/templates/convertedCanvixTemplates.ts';

const FIXTURES = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures/canvix-spike');
const load = (name) => JSON.parse(readFileSync(resolve(FIXTURES, `${name}.json`), 'utf8'));

const textOnly = load('text-only'); // mega-sale, text elements only
const shapesGradient = load('shapes-gradient'); // prompt-playground
const imageEmoji = load('image-emoji'); // podcast-quote-card + injected image
const groupFixture = load('group'); // synthetic
const tableFixture = load('table'); // synthetic

const fixtureTextPage = textOnly.pages[0];
const fixtureTablePage = tableFixture.pages[0];

const BASE = {
  rotation: 0, opacity: 1, locked: false, visible: true,
  shadow: { enabled: false, color: '#000000', blur: 12, offsetX: 0, offsetY: 6 },
};
const textEl = (extra) => ({
  ...BASE, id: extra.id || 't1', type: 'text', x: 100, y: 100, width: 400, height: 80,
  text: 'SALE', fontSize: 64, fontFamily: 'Inter', bold: false, italic: false,
  underline: false, strike: false, uppercase: false, fill: '#111111',
  align: 'left', lineHeight: 1.25, letterSpacing: 0, ...extra,
});
const pageOf = (elements, extraPage = {}) => ({
  id: 'p1', width: 1080, height: 1080,
  background: { type: 'solid', color: '#FFFFFF' }, elements, ...extraPage,
});

test('text element maps to normalized text layer', () => {
  const { layers } = convertCanvixPage(fixtureTextPage, { width: 1080, height: 1080 });
  const t = layers.find((l) => l.kind === 'text');
  assert.equal(t.text, 'MEGA');
  assert.ok(Math.abs(t.x - 90 / 1080) < 1e-6);
  assert.ok(Math.abs(t.w - 900 / 1080) < 1e-6);
  assert.equal(t.fontSize, 200);
  assert.equal(t.fontFamily, 'Anton'); // in Pixelify catalog: kept verbatim
  assert.equal(t.color, '#FFFFFF');
  assert.equal(t.align, 'center');
});

test('brief example: SALE at x=100 on a 1080 canvas', () => {
  const { layers } = convertCanvixPage(pageOf([textEl({})]), { width: 1080, height: 1080 });
  const t = layers.find((l) => l.kind === 'text');
  assert.equal(t.text, 'SALE');
  assert.ok(Math.abs(t.x - 100 / 1080) < 1e-6);
});

test('font sizes scale by outputWidth/sourceWidth, coords stay source-normalized', () => {
  const page = { ...fixtureTextPage, width: 1080, height: 1080 };
  const { layers } = convertCanvixPage(page, { width: 540, height: 540 });
  const t = layers.find((l) => l.text === 'SALE');
  assert.equal(t.fontSize, 100); // 200 * 540/1080
  assert.ok(Math.abs(t.x - 90 / 1080) < 1e-6);
});

test('shapes: linear gradient passes through, radial falls back to solid from-color', () => {
  const { layers, degraded } = convertCanvixPage(shapesGradient.pages[0], { width: 1080, height: 1080 });
  assert.deepEqual(degraded, []);
  const gradRect = layers.find((l) => l.gradientFill);
  assert.equal(gradRect.kind, 'rect');
  // Canvix angle 90 (down) -> CSS 180 (to bottom)
  assert.equal(gradRect.gradientFill, 'linear-gradient(180deg, #8B3DFF, #C3A6FF)');
  const ellipse = layers.find((l) => l.name === 'Ellipse');
  assert.equal(ellipse.kind, 'circle');
  assert.equal(ellipse.gradientFill, undefined);
  assert.equal(ellipse.color, '#9E9EFF'); // radial.from — Pixelify gradients are linear-only
  assert.ok(Math.abs(ellipse.y - -140 / 1080) < 1e-6); // off-canvas bleed preserved
});

test('image + emoji sticker: image layer and emoji text layer', () => {
  const { layers, degraded } = convertCanvixPage(imageEmoji.pages[0], { width: 1080, height: 1080 });
  assert.deepEqual(degraded, []);
  const img = layers.find((l) => l.kind === 'image');
  assert.ok(img.src.startsWith('data:image/svg+xml'));
  assert.equal(img.naturalWidth, 400);
  assert.equal(img.objectFit, 'cover');
  assert.ok(Math.abs(img.x - 700 / 1080) < 1e-6);
  const emoji = layers.find((l) => l.kind === 'text' && l.text === '🎙️');
  assert.ok(emoji, 'emoji sticker becomes a text layer');
  assert.equal(emoji.fontSize, 130);
  const byline = layers.find((l) => l.kind === 'text' && l.text.startsWith('MARA CHEN'));
  assert.equal(byline.fontFamily, 'DM Mono'); // catalog since Task 21e expansion
  const line = layers.find((l) => l.kind === 'line');
  assert.equal(line.color, '#334155');
  assert.ok(Math.abs(line.w - 90 / 1080) < 1e-6);
  assert.ok(line.h > 0);
});

test('group: children keep page coords and share groupId; ungrouped layers do not', () => {
  const { layers, degraded } = convertCanvixPage(groupFixture.pages[0], { width: 1080, height: 1080 });
  assert.deepEqual(degraded, []);
  assert.equal(layers.length, 4); // heading + 3 children; the group itself emits no layer
  const grouped = layers.filter((l) => l.groupId);
  assert.equal(grouped.length, 3);
  assert.ok(grouped.every((l) => l.groupId === 'group-001'));
  const rect = grouped.find((l) => l.kind === 'rect');
  assert.ok(Math.abs(rect.x - 120 / 1080) < 1e-6);
  assert.ok(Math.abs(rect.y - 180 / 1080) < 1e-6);
  const headline = grouped.find((l) => l.text === 'Grouped headline');
  assert.equal(headline.fontFamily, 'Archivo Black'); // catalog since Task 21e
  const heading = layers.find((l) => l.text === 'GROUP SPIKE');
  assert.equal(heading.groupId, undefined);
});

test('table degrades to flagged placeholder, never throws', () => {
  const { layers, degraded } = convertCanvixPage(fixtureTablePage, { width: 1080, height: 1080 });
  assert.ok(layers.length >= 1);
  assert.deepEqual(degraded, ['table']);
  const placeholder = layers.find((l) => l.name.includes('Table'));
  assert.ok(placeholder, 'placeholder rect is present');
  assert.ok(placeholder.name.includes('placeholder'));
  const label = layers.find((l) => l.kind === 'text' && l.text === 'Table');
  assert.ok(label, 'placeholder carries a visible text label');
});

test('degraded elements inside a group keep the groupId', () => {
  const page = pageOf([{
    ...BASE, id: 'group-9', type: 'group', x: 0, y: 0, width: 400, height: 300,
    children: [{
      ...BASE, id: 'table-9', type: 'table', x: 10, y: 10, width: 300, height: 200,
      rows: 1, cols: 1, cells: [{ text: 'X' }], colWidths: [300], rowHeight: 200,
      borderColor: '#000000', borderWidth: 1, headerFill: '#000000', fill: 'transparent',
      textColor: '#000000', fontSize: 16, fontFamily: 'Inter',
    }],
  }]);
  const { layers, degraded } = convertCanvixPage(page, { width: 1080, height: 1080 });
  assert.deepEqual(degraded, ['table']);
  assert.ok(layers.length >= 1);
  assert.ok(layers.every((l) => l.groupId === 'group-9'));
});

test('frame/chart/embed/audio/video/plugin degrade by type, never throw', () => {
  const mk = (id, type, extra) => ({ ...BASE, id, type, x: 10, y: 10, width: 200, height: 120, ...extra });
  const page = pageOf([
    mk('f1', 'frame', { frameShape: 'ellipse', src: '', naturalWidth: 0, naturalHeight: 0, fill: '#8B5CF6', radius: 0 }),
    mk('c1', 'chart', { kind: 'bar', labels: ['Q1'], series: [{ name: 'R', color: '#000000', values: [1] }], barMode: 'group', hole: 0.6, smooth: true, showGrid: true, showValues: false, showLegend: true, fill: '#FFFFFF', textColor: '#111111', fontFamily: 'Inter', fontSize: 13 }),
    mk('e1', 'embed', { url: 'https://example.com', kind: 'link', title: 'Example', tint: '#7630D7' }),
    mk('a1', 'audio', { src: '/api/media/x', name: 'Track', duration: 30, volume: 0.8, loop: false, autoplay: false }),
    mk('v1', 'video', { src: '/api/media/y', poster: '', duration: 5, volume: 0.8, muted: false, loop: false, autoplay: false, trimStart: 0, trimEnd: 5 }),
    mk('p1x', 'plugin', { pluginId: 'com.example.x', kind: 'wordcloud', pluginVersion: '1.0.0', data: {} }),
    mk('u1', 'sparkles', {}),
  ]);
  const { layers, degraded } = convertCanvixPage(page, { width: 1080, height: 1080 });
  assert.deepEqual(degraded, ['frame', 'chart', 'embed', 'audio', 'video', 'plugin', 'sparkles']);
  assert.equal(layers.length, 14); // rect + label per degraded element
});

test('triangle/star/polygon/path map to 24x24 path elements', () => {
  const shape = (id, type, extra) => ({
    ...BASE, id, type, x: 0, y: 0, width: 240, height: 240,
    fill: '#FF0000', stroke: 'transparent', strokeWidth: 0, cornerRadius: 0, ...extra,
  });
  const page = pageOf([
    shape('s1', 'triangle', {}),
    shape('s2', 'star', { numPoints: 5, innerRatio: 0.55 }),
    shape('s3', 'polygon', { sides: 6 }),
    shape('s4', 'path', { pathData: 'M50 88 C22 66 4 48 4 28 C4 12 17 2 31 2 Z' }),
  ]);
  const { layers, degraded } = convertCanvixPage(page, { width: 1080, height: 1080 });
  assert.deepEqual(degraded, []);
  const paths = layers.filter((l) => l.kind === 'element' && l.elementKind === 'path');
  assert.equal(paths.length, 4);
  assert.equal(paths[0].path, 'M0 24L12 0L24 24Z'); // triangle fills the box like Canvix
  assert.ok(paths[1].path.startsWith('M12 0.48'), `star first vertex at top, got ${paths[1].path}`);
  assert.ok(paths[2].path.startsWith('M12 0.48'), `polygon first vertex at top, got ${paths[2].path}`);
  // 100-box path scaled x0.24 into the 24-box: 50->12, 88->21.12
  assert.ok(paths[3].path.startsWith('M12 21.12'), `path scaled, got ${paths[3].path}`);
});

test('malformed path data never hangs: stray numbers after Z are dropped, empty paths degrade', () => {
  const shape = (id, pathData) => ({
    ...BASE, id, type: 'path', x: 0, y: 0, width: 240, height: 240,
    fill: '#FF0000', stroke: 'transparent', strokeWidth: 0, cornerRadius: 0, pathData,
  });
  const page = pageOf([
    // Valid prefix + stray numbers after Z (arity 0): must complete, stray dropped.
    shape('bad1', 'M50 88 C22 66 4 48 4 28 Z 99 99'),
    // Only stray numbers after Z: nothing drawable -> degraded placeholder.
    shape('bad2', 'Z 10 20 30'),
    // Incomplete param group (M needs 2 numbers): nothing drawable -> degraded.
    shape('bad3', 'M50'),
  ]);
  const { layers, degraded } = convertCanvixPage(page, { width: 1080, height: 1080 });
  const good = layers.find((l) => l.kind === 'element' && l.elementKind === 'path');
  assert.ok(good, 'valid prefix still converts to a path layer');
  assert.equal(good.path, 'M12 21.12C5.28 15.84 0.96 11.52 0.96 6.72Z');
  assert.deepEqual(degraded, ['path']);
  const placeholders = layers.filter((l) => l.name.includes('Path (simplified placeholder)'));
  assert.equal(placeholders.length, 2);
});

test('rotation pivots: top-left-pivot types compensate, center-pivot types do not', () => {
  const rect = {
    ...BASE, id: 'r1', type: 'rect', x: 100, y: 100, width: 200, height: 100,
    fill: '#000000', stroke: 'transparent', strokeWidth: 0, cornerRadius: 0, rotation: 90,
  };
  const ellipse = { ...rect, id: 'e1', type: 'ellipse', rotation: 90 };
  const { layers } = convertCanvixPage(pageOf([rect, ellipse]), { width: 1080, height: 1080 });
  const r = layers.find((l) => l.name === 'Rectangle');
  // Canvix rotates rects around (x,y); Pixelify around the box center.
  // Center must land at (100,100) + R90(100,50) = (50,200) -> x=-50, y=150 (source px).
  assert.ok(Math.abs(r.x - -50 / 1080) < 1e-6, `rect x ${r.x}`);
  assert.ok(Math.abs(r.y - 150 / 1080) < 1e-6, `rect y ${r.y}`);
  assert.equal(r.rotation, 90);
  const e = layers.find((l) => l.name === 'Ellipse');
  assert.ok(Math.abs(e.x - 100 / 1080) < 1e-6); // ellipse pivots at center in both renderers
  assert.ok(Math.abs(e.y - 100 / 1080) < 1e-6);
});

test('font substitution: catalog kept, known families mapped, unknown falls back by class', () => {
  assert.equal(resolveFontFamily('Inter'), 'Inter');
  // Task 21e: the former substitution set joined the catalog, so these
  // families now pass through verbatim (see FONT_SUBSTITUTIONS).
  assert.equal(resolveFontFamily('DM Mono'), 'DM Mono');
  assert.equal(resolveFontFamily('Archivo Black'), 'Archivo Black');
  assert.equal(resolveFontFamily('EB Garamond'), 'EB Garamond');
  assert.equal(resolveFontFamily('Figtree'), 'Figtree');
  assert.equal(resolveFontFamily('Some Unknown Mono'), 'JetBrains Mono');
  assert.equal(resolveFontFamily('Unknown Script Font'), 'Caveat');
  assert.equal(resolveFontFamily(undefined), 'Inter');
});

test('convertCanvixTemplate: metadata, gradient bg, template layers without ids', () => {
  const tpl = convertCanvixTemplate(textOnly);
  assert.equal(tpl.id, 'canvix-mega-sale'); // StarterTemplateId-compatible prefixed id
  assert.equal(tpl.title, 'Mega Sale Post');
  // Canvix bg angle 135 (down-left) -> CSS 225deg
  assert.equal(tpl.bg, 'linear-gradient(225deg, #FF5C8A, #FFB84C)');
  assert.equal(tpl.accent, '#FF5C8A');
  assert.equal(tpl.headline, 'MEGA');
  assert.equal(tpl.headlineFont, 'Anton'); // mega-sale headline uses catalog Anton verbatim
  assert.equal(tpl.ratio, '1:1');
  assert.ok(tpl.fontDependencies.includes('Anton'));
  assert.ok(tpl.fontDependencies.includes('Poppins'));
  for (const layer of tpl.layers) {
    assert.equal(layer.id, undefined);
    if (layer.kind === 'text') {
      assert.ok(Math.abs(layer.fontSizeScale - layer.fontSize / 1080) < 1e-9, 'fontSizeScale = fontSize/def.width');
    }
  }
  const shapes = convertCanvixTemplate(shapesGradient);
  assert.equal(shapes.bg, '#0F1015');
  assert.ok(shapes.fontDependencies.includes('Figtree')); // catalog since Task 21e
  assert.equal(shapes.ratio, '1:1');
});

test('stroke element maps to full-canvas stroke element layer', () => {
  const stroke = {
    ...BASE, id: 'k1', type: 'stroke', x: 100, y: 200, width: 0, height: 0,
    points: [0, 0, 50, 25, 100, 50], stroke: '#123456', strokeWidth: 5,
  };
  const { layers, degraded } = convertCanvixPage(pageOf([stroke]), { width: 1080, height: 1080 });
  assert.deepEqual(degraded, []);
  assert.equal(layers.length, 1);
  const l = layers[0];
  assert.equal(l.kind, 'element');
  assert.equal(l.elementKind, 'stroke');
  assert.equal(l.x, 0); assert.equal(l.y, 0); assert.equal(l.w, 1); assert.equal(l.h, 1);
  assert.equal(l.color, '#123456');
  assert.equal(l.strokeWidth, 5);
  assert.equal(l.stroke.points.length, 3);
  assert.ok(Math.abs(l.stroke.points[0].x - (100 / 1080) * 100) < 1e-9);
  assert.ok(Math.abs(l.stroke.points[0].y - (200 / 1080) * 100) < 1e-9);
  assert.ok(Math.abs(l.stroke.points[2].x - (200 / 1080) * 100) < 1e-9);
  assert.ok(Math.abs(l.stroke.points[2].y - (250 / 1080) * 100) < 1e-9);
});

test('svg sticker maps to element image data URI layer', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L22 22H2Z"/></svg>';
  const sticker = { ...BASE, id: 'st1', type: 'sticker', x: 0, y: 0, width: 120, height: 120, svg };
  const { layers, degraded } = convertCanvixPage(pageOf([sticker]), { width: 1080, height: 1080 });
  assert.deepEqual(degraded, []);
  assert.equal(layers.length, 1);
  assert.equal(layers[0].kind, 'element');
  assert.equal(layers[0].elementKind, 'image');
  assert.ok(layers[0].imageDataUrl.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(decodeURIComponent(layers[0].imageDataUrl.split(',')[1]).includes('M12 2L22 22H2Z'));
  assert.ok(Math.abs(layers[0].w - 120 / 1080) < 1e-9);
});

test('multi-page: layers = page 1, additionalPages = remaining pages, fonts/degraded span all pages', () => {
  const emoji = {
    ...BASE, id: 'em1', type: 'sticker', x: 0, y: 0, width: 100, height: 100,
    char: '🎙️', fontSize: 80,
  };
  const table = {
    ...BASE, id: 'tb1', type: 'table', x: 10, y: 10, width: 300, height: 120,
    rows: 1, cols: 1, cells: [{ text: 'X' }], colWidths: [300], rowHeight: 120,
    borderColor: '#000000', borderWidth: 1, headerFill: '#000000', fill: 'transparent',
    textColor: '#000000', fontSize: 16, fontFamily: 'Inter',
  };
  const def = {
    slug: 'multi-test', name: 'Multi Test', category: 'social',
    width: 1080, height: 1080, accent: '#111111',
    pages: [
      pageOf([textEl({ id: 'a1', text: 'PAGE ONE' })]),
      pageOf(
        [textEl({ id: 'a2', text: 'PAGE TWO', fontFamily: 'Poppins' }), emoji, table],
        { background: { type: 'solid', color: '#123456' } },
      ),
    ],
  };
  const { template, degraded } = convertCanvixTemplateDetailed(def);
  assert.deepEqual(degraded, ['table']);
  assert.equal(template.layers.length, 1);
  assert.equal(template.layers[0].text, 'PAGE ONE');
  assert.ok(Array.isArray(template.additionalPages));
  assert.equal(template.additionalPages.length, 1);
  // R10: each additional page carries its source background (CSS string,
  // same encoding as template `bg`); page 1's bg is the template `bg`.
  assert.equal(template.additionalPages[0].background, '#123456');
  const page2 = template.additionalPages[0].layers;
  const p2Text = page2.find((l) => l.text === 'PAGE TWO');
  assert.ok(p2Text, 'page-2 text layer present in additionalPages');
  assert.ok(Math.abs(p2Text.fontSizeScale - p2Text.fontSize / 1080) < 1e-9);
  const emojiLayer = page2.find((l) => l.text === '🎙️');
  assert.equal(emojiLayer.fontFamily, 'Noto Color Emoji');
  assert.ok(template.fontDependencies.includes('Inter'));
  assert.ok(template.fontDependencies.includes('Poppins'));
  assert.ok(!template.fontDependencies.includes('Noto Color Emoji'), 'emoji font excluded from fontDependencies');
  // Single-page templates carry no additionalPages.
  assert.equal(convertCanvixTemplate(textOnly).additionalPages, undefined);
});

test('known-font list is generated from the Pixelify FONT_FAMILIES catalog', () => {
  assert.deepEqual(
    [...PIXELIFY_FONT_FAMILIES].sort(),
    FONT_FAMILIES.map((f) => f.id).sort(),
  );
});

test('corpus: 122 vendored templates convert, unique ids, normalized coords, manifest enumerated', () => {
  assert.equal(CANVIX_COLLECTION_FILES.length, 8);
  const defs = loadCanvixBaseTemplates();
  assert.equal(defs.length, 122);
  assert.equal(new Set(defs.map((d) => d.slug)).size, 122);

  const detailed = defs.map((d) => convertCanvixTemplateDetailed(d));
  const templates = detailed.map((r) => r.template);
  assert.equal(templates.length, 122);
  assert.equal(new Set(templates.map((t) => t.id)).size, 122);
  for (const t of templates) assert.ok(t.id.startsWith('canvix-'), t.id);
  assert.ok(!templates.some((t) => t.fontDependencies.includes('Noto Color Emoji')));

  const assertNormalized = (layers) => {
    for (const l of layers) {
      assert.ok(Number.isFinite(l.x) && Number.isFinite(l.y) && Number.isFinite(l.w) && Number.isFinite(l.h), `${l.kind} finite coords`);
      assert.ok(l.w >= 0 && l.h >= 0, `${l.kind} non-negative size`);
      // Envelope derived from the measured corpus (all 1699 layers):
      // min x -0.248, min y -0.556, max x 0.947, max y 0.993, max x+w 1.213,
      // max y+h 1.364. Bounds below add a small margin over that envelope
      // while staying tight enough to catch axis-swap / scale leaks (a
      // px leak puts values in the hundreds; swapped axes push x or x+w
      // past these limits). Exact scale is pinned by the fixture asserts
      // above (e.g. x = 90/1080), which an envelope alone cannot prove.
      assert.ok(l.x >= -0.6 && l.x <= 1 && l.y >= -0.6 && l.y <= 1, `${l.kind} x/y normalized: ${l.x},${l.y}`);
      assert.ok(l.x + l.w <= 1.4 && l.y + l.h <= 1.4, `${l.kind} box normalized`);
    }
  };
  for (const t of templates) {
    assertNormalized(t.layers);
    for (const p of t.additionalPages || []) assertNormalized(p.layers);
  }

  // Generated file: same 122 ids in order, same layer counts per page.
  assert.equal(CONVERTED_CANVIX_TEMPLATES.length, 122);
  assert.deepEqual(CONVERTED_CANVIX_TEMPLATES.map((t) => t.id), templates.map((t) => t.id));
  for (let i = 0; i < templates.length; i++) {
    const gen = CONVERTED_CANVIX_TEMPLATES[i];
    assert.equal(gen.layers.length, templates[i].layers.length, gen.id);
    assert.deepEqual(
      (gen.additionalPages || []).map((p) => p.layers.length),
      (templates[i].additionalPages || []).map((p) => p.layers.length),
      gen.id,
    );
    assert.deepEqual(
      (gen.additionalPages || []).map((p) => p.background),
      (templates[i].additionalPages || []).map((p) => p.background),
      `${gen.id} additional-page backgrounds`,
    );
  }

  // Manifest header enumerates degraded kinds + additionalPages per template.
  const generatedSource = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '../Real_Assests/templates/convertedCanvixTemplates.ts'),
    'utf8',
  );
  const manifest = [...generatedSource.matchAll(/^\/\/ manifest: (canvix-\S+) degraded=(\S+) additionalPages=(\d+)$/gm)]
    .map((m) => ({ id: m[1], degraded: m[2], additionalPages: Number(m[3]) }));
  assert.equal(manifest.length, 122);
  assert.deepEqual(new Set(manifest.map((m) => m.id)), new Set(templates.map((t) => t.id)));
  const degradedById = new Map(detailed.map((r) => [r.template.id, r.degraded]));
  for (const m of manifest) {
    const expected = degradedById.get(m.id).join(',') || '-';
    assert.equal(m.degraded, expected, `manifest degraded for ${m.id}`);
  }
  const expectedMulti = new Set(defs.filter((d) => d.pages.length > 1).map((d) => `canvix-${d.slug}`));
  assert.deepEqual(new Set(manifest.filter((m) => m.additionalPages > 0).map((m) => m.id)), expectedMulti);
  for (const m of manifest) {
    const def = defs.find((d) => `canvix-${d.slug}` === m.id);
    assert.equal(m.additionalPages, Math.max(0, def.pages.length - 1), m.id);
  }
});

test('generated file parity: fresh render equals committed convertedCanvixTemplates.ts', () => {
  const { source } = renderConvertedCanvixTemplates(loadCanvixBaseTemplates());
  const committed = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '../Real_Assests/templates/convertedCanvixTemplates.ts'),
    'utf8',
  );
  assert.equal(source, committed);
});

test('converter never throws on empty/minimal pages', () => {
  assert.deepEqual(convertCanvixPage({ elements: [] }, { width: 100, height: 100 }), { layers: [], degraded: [] });
  assert.deepEqual(convertCanvixPage({}, { width: 100, height: 100 }), { layers: [], degraded: [] });
  const { layers } = convertCanvixPage(pageOf([{ type: 'text', text: 'Ki', x: 10, y: 20, width: 50, height: 30 }]), { width: 1080, height: 1080 });
  assert.equal(layers[0].kind, 'text');
  assert.equal(layers[0].fontSize, 32); // Canvix factory default when fontSize is absent
});
