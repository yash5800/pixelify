import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTemplatePreviewPage,
  getTemplatePreviewCacheKey,
  getTemplatePreviewSize,
} from '../Real_Assests/templates/studioTemplates.ts';

// Task 22: template previews render through the real studio renderer, which
// needs a StudioPage. Template layers are drafts (Omit<StudioLayer,'id'> +
// fontSizeScale), so the pure helper below converts page 1 of a template
// definition into a preview page without mutating the stored template.

function previewFixture(overrides = {}) {
  return {
    id: 'canvix-test-preview',
    title: 'Test Preview',
    bg: '#101722',
    accent: '#55C8FF',
    eyebrow: 'TEST',
    headline: 'Headline',
    headlineFont: 'Inter',
    ink: '#F6F8FC',
    ratio: '16:9',
    layers: [
      {
        kind: 'text',
        name: 'Headline',
        text: 'Hello {{name}}',
        x: 0.08,
        y: 0.2,
        w: 0.6,
        h: 0.2,
        fontFamily: 'Plus Jakarta Sans',
        fontSizeScale: 0.05,
        fontSize: 24,
        fontWeight: '800',
        color: '#F6F8FC',
        align: 'left',
        lineHeight: 1.02,
        letterSpacing: 1.5,
      },
      {
        kind: 'element',
        name: 'Sparkle',
        x: 0.7,
        y: 0.1,
        w: 0.08,
        h: 0.08,
        color: '#FFD166',
        path: 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z',
      },
      {
        kind: 'table',
        name: 'Agenda table',
        x: 0.1,
        y: 0.55,
        w: 0.8,
        h: 0.3,
        color: '#111111',
        table: {
          rows: 1,
          cols: 2,
          colWidths: [0.5, 0.5],
          rowHeights: [1],
          cells: {
            '0:0': { text: 'Name', fontSize: 16, align: 'left' },
            '0:1': { text: 'Price', fontSize: 16, align: 'right' },
          },
          borderColor: '#1f2937',
          borderWidth: 1.5,
          borderPreset: 'all',
          tableSpacing: 0,
          cellSpacing: 4,
          defaultBgColor: 'transparent',
        },
      },
      {
        kind: 'rect',
        name: 'Fixed text',
        x: 0.1,
        y: 0.9,
        w: 0.2,
        h: 0.05,
        color: '#55C8FF',
      },
      {
        kind: 'text',
        name: 'Fixed size',
        text: 'Fixed',
        x: 0.1,
        y: 0.95,
        w: 0.2,
        h: 0.04,
        fontFamily: 'Inter',
        fontSize: 18,
        color: '#F6F8FC',
        align: 'right',
      },
    ],
    additionalPages: [
      {
        background: '#000000',
        layers: [
          { kind: 'rect', name: 'Page 2 only', x: 0, y: 0, w: 1, h: 1, color: '#000000' },
        ],
      },
    ],
    ...overrides,
  };
}

test('buildTemplatePreviewPage: page 1 only, template bg/title, no additional pages', () => {
  const template = previewFixture();
  const page = buildTemplatePreviewPage(template, 1080);
  assert.equal(page.background, '#101722');
  assert.equal(page.title, 'Test Preview');
  assert.equal(page.id, 'preview-canvix-test-preview');
  // Page 2 layers must never leak into a preview thumbnail.
  assert.equal(page.layers.length, template.layers.length);
  assert.ok(!page.layers.some((layer) => layer.name === 'Page 2 only'));
});

test('buildTemplatePreviewPage: assigns unique deterministic layer ids', () => {
  const template = previewFixture();
  const first = buildTemplatePreviewPage(template, 1080);
  const second = buildTemplatePreviewPage(template, 1080);
  const ids = first.layers.map((layer) => layer.id);
  assert.ok(ids.every((id) => typeof id === 'string' && id.length > 0));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, second.layers.map((layer) => layer.id));
  // Drafts in the corpus carry no id; the preview page must add them.
  assert.ok(template.layers.every((layer) => layer.id === undefined));
});

test('buildTemplatePreviewPage: fields preserved verbatim across kinds (element path, table cells)', () => {
  const template = previewFixture();
  const page = buildTemplatePreviewPage(template, 1080);

  const [headline, sparkle, table, , fixedSize] = page.layers;
  assert.equal(headline.kind, 'text');
  assert.equal(headline.text, 'Hello {{name}}');
  assert.equal(headline.fontFamily, 'Plus Jakarta Sans');
  assert.equal(headline.fontWeight, '800');
  assert.equal(headline.align, 'left');
  assert.equal(headline.lineHeight, 1.02);
  assert.equal(headline.letterSpacing, 1.5);
  assert.equal(headline.x, 0.08);
  assert.equal(headline.w, 0.6);

  assert.equal(sparkle.kind, 'element');
  assert.equal(sparkle.path, template.layers[1].path);
  assert.equal(sparkle.color, '#FFD166');

  assert.equal(table.kind, 'table');
  assert.deepEqual(table.table, template.layers[2].table);

  assert.equal(fixedSize.fontSize, 18);
  assert.equal(fixedSize.align, 'right');
});

test('buildTemplatePreviewPage: fontSizeScale resolves against baseWidth like the editor apply path', () => {
  const template = previewFixture();
  const at1080 = buildTemplatePreviewPage(template, 1080);
  assert.equal(at1080.layers[0].fontSize, 54); // round(1080 * 0.05)
  assert.equal(at1080.layers[0].fontSizeScale, undefined);

  const at2000 = buildTemplatePreviewPage(template, 2000);
  assert.equal(at2000.layers[0].fontSize, 100);

  // Editor clamp (StudioEditor buildStarterPage): never below 14px in base space.
  const tiny = previewFixture({
    layers: [{ ...previewFixture().layers[0], fontSizeScale: 0.001 }],
  });
  assert.equal(buildTemplatePreviewPage(tiny, 1080).layers[0].fontSize, 14);

  // No fontSizeScale: fontSize is preserved verbatim.
  assert.equal(at1080.layers[4].fontSize, 18);

  // Default base width is 1080.
  assert.equal(buildTemplatePreviewPage(template).layers[0].fontSize, 54);
});

test('buildTemplatePreviewPage: deep-clones layers and never mutates the template', () => {
  const template = previewFixture();
  const snapshot = JSON.parse(JSON.stringify(template));

  const page = buildTemplatePreviewPage(template, 1080);
  assert.deepEqual(JSON.parse(JSON.stringify(template)), snapshot);

  for (let i = 0; i < template.layers.length; i++) {
    assert.notEqual(page.layers[i], template.layers[i]);
  }
  // Nested structures are cloned, not shared with the stored template.
  assert.notEqual(page.layers[2].table, template.layers[2].table);
  assert.notEqual(page.layers[2].table.cells, template.layers[2].table.cells);
  assert.notEqual(page.layers[2].table.cells['0:0'], template.layers[2].table.cells['0:0']);

  page.layers[2].table.cells['0:0'].text = 'MUTATED';
  page.layers[0].text = 'MUTATED';
  assert.equal(template.layers[2].table.cells['0:0'].text, 'Name');
  assert.equal(template.layers[0].text, 'Hello {{name}}');
});

test('getTemplatePreviewSize: pixel ratios pass through, bare ratios scale longest side to 1080', () => {
  assert.deepEqual(getTemplatePreviewSize({ ratio: '1:1' }), { width: 1080, height: 1080 });
  assert.deepEqual(getTemplatePreviewSize({ ratio: '16:9' }), { width: 1080, height: 608 });
  assert.deepEqual(getTemplatePreviewSize({ ratio: '9:16' }), { width: 608, height: 1080 });
  assert.deepEqual(getTemplatePreviewSize({ ratio: 'A4' }), { width: 2480, height: 3508 });
  assert.deepEqual(getTemplatePreviewSize({ ratio: 'doc' }), { width: 816, height: 1056 });
  assert.deepEqual(getTemplatePreviewSize({}), { width: 1080, height: 1080 });
});

test('getTemplatePreviewCacheKey: keyed by template id + width bucket', () => {
  assert.equal(getTemplatePreviewCacheKey('canvix-mega-sale', 320), 'canvix-mega-sale@320');
  assert.equal(getTemplatePreviewCacheKey('canvix-mega-sale', 320), getTemplatePreviewCacheKey('canvix-mega-sale', 320));
  assert.notEqual(getTemplatePreviewCacheKey('canvix-mega-sale', 320), getTemplatePreviewCacheKey('canvix-mega-sale', 640));
  assert.notEqual(getTemplatePreviewCacheKey('canvix-mega-sale', 320), getTemplatePreviewCacheKey('dark-launch', 320));
});
