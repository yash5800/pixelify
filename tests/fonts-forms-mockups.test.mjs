import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { CURATED_FONT_COMBINATIONS } from '../lib/fontCombinationsCatalog.ts';
import { STUDIO_FORM_TEMPLATES } from '../lib/studioFormCatalog.ts';
import { STUDIO_SHEET_TEMPLATES } from '../lib/studioSheetCatalog.ts';
import { PHOTO_MOCKUP_PRESETS } from '../lib/studioPhotoMockups.ts';
import {
  BADGE_FONT_PAIRINGS,
  BADGE_STYLES,
  buildBadgeSvgString,
  getBadgeAspect,
} from '../lib/studioBadges.ts';
import { A4_FORM_TEMPLATES } from '../Real_Assests/templates/a4FormTemplates.ts';
import { DOMAIN_SHEET_TEMPLATES } from '../Real_Assests/templates/domainSheetTemplates.ts';
import {
  computeHomographyMatrix,
  homographyToCssMatrix3d,
  projectHomographyPoint,
} from '../lib/studioPerspective.ts';

test('CURATED_FONT_COMBINATIONS has 300+ unique combos using registered fonts', () => {
  assert.ok(CURATED_FONT_COMBINATIONS.length >= 300, `Expected >= 300, got ${CURATED_FONT_COMBINATIONS.length}`);
  const ids = CURATED_FONT_COMBINATIONS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'Font combination IDs must be unique');

  const designAssetsSrc = readFileSync(
    new URL('../components/bgremove/DesignAssets.ts', import.meta.url),
    'utf8'
  );
  const lazyFontsSrc = readFileSync(
    new URL('../lib/lazyFonts.ts', import.meta.url),
    'utf8'
  );

  for (const combo of CURATED_FONT_COMBINATIONS) {
    assert.ok(combo.lines.length >= 1, `Combo ${combo.id} has no lines`);
    assert.ok(Boolean(combo.cardBg), `Combo ${combo.id} missing cardBg`);
    for (const line of combo.lines) {
      const inStatic = designAssetsSrc.includes(`id: '${line.fontFamily}'`);
      const inLazy = lazyFontsSrc.includes(`id: '${line.fontFamily}'`);
      assert.ok(
        inStatic || inLazy,
        `Unregistered fontFamily "${line.fontFamily}" in combo "${combo.id}"`
      );
    }
  }
});

test('STUDIO_FORM_TEMPLATES has 105 unique redesigned form templates', () => {
  assert.equal(STUDIO_FORM_TEMPLATES.length, 105);
  const ids = STUDIO_FORM_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Form template IDs must be unique');
  for (const tpl of STUDIO_FORM_TEMPLATES) {
    assert.ok(tpl.form.fields.length >= 1, `Form ${tpl.id} has no fields`);
    assert.ok(['card', 'minimal', 'split'].includes(tpl.form.variant));
  }
});

test('STUDIO_SHEET_TEMPLATES has 43 unique formula-driven sheet templates', () => {
  assert.equal(STUDIO_SHEET_TEMPLATES.length, 43);
  const calendar = STUDIO_SHEET_TEMPLATES.find((t) => t.id === 'sht-mkt-social-calendar');
  assert.ok(calendar, 'Social Media Calendar template should exist');
  assert.ok(
    Object.values(calendar.sheet.cellFormats || {}).some((fmt) => Boolean(fmt.badgeColor)),
    'Social Media Calendar should use status pill formatting'
  );
  const ids = STUDIO_SHEET_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Sheet template IDs must be unique');
  for (const tpl of STUDIO_SHEET_TEMPLATES) {
    assert.ok(tpl.sheet.columns.length >= 2);
    assert.ok(tpl.sheet.rows.length >= 2);
    assert.ok(
      tpl.sheet.cellFormats && Object.keys(tpl.sheet.cellFormats).length >= tpl.sheet.columns.length,
      `Sheet ${tpl.id} must have formatted header cellFormats`
    );
  }
});

test('STUDIO_BADGES ships 12 original vector styles and 10 font pairings', () => {
  assert.equal(BADGE_STYLES.length, 12);
  assert.equal(BADGE_FONT_PAIRINGS.length, 10);
  assert.equal(new Set(BADGE_STYLES.map((s) => s.id)).size, 12);
  assert.equal(new Set(BADGE_FONT_PAIRINGS.map((f) => f.id)).size, 10);
  for (const style of BADGE_STYLES) {
    assert.ok(style.viewW > 0 && style.viewH > 0, `${style.id} needs a viewBox`);
    assert.ok(Math.abs(getBadgeAspect(style.id) - style.viewW / style.viewH) < 1e-6);
    for (const font of BADGE_FONT_PAIRINGS) {
      const svg = buildBadgeSvgString({
        text: `50% <OFF> & "MORE"`,
        subtext: 'LIMITED TIME',
        color: style.defaultColor,
        styleId: style.id,
        fontId: font.id,
      });
      assert.ok(svg.startsWith('<svg '), `${style.id}/${font.id} should emit SVG`);
      assert.ok(svg.endsWith('</svg>'), `${style.id}/${font.id} should close SVG`);
      assert.ok(!svg.includes('<OFF>'), 'badge text must be XML-escaped');
      assert.ok(svg.includes('&lt;OFF&gt;'), 'escaped badge text should be present');
    }
  }
});

test('A4_FORM_TEMPLATES has 12 unique A4 printable form templates', () => {
  assert.equal(A4_FORM_TEMPLATES.length, 12);
  const ids = A4_FORM_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const tpl of A4_FORM_TEMPLATES) {
    assert.equal(tpl.ratio, 'A4');
    assert.ok(tpl.layers.length >= 10);
  }
});

const HF_ASSETS_BASE = 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/';

function isValidHostedOrLocalAsset(src) {
  if (!src || typeof src !== 'string') return false;
  if (src.startsWith(HF_ASSETS_BASE)) return true;
  if (src.startsWith('/')) {
    return existsSync(new URL(`../public${src}`, import.meta.url));
  }
  return false;
}

test('DOMAIN_SHEET_TEMPLATES has 16 unique visual dashboard templates with real photos', () => {
  assert.equal(DOMAIN_SHEET_TEMPLATES.length, 16);
  const ids = DOMAIN_SHEET_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const tpl of DOMAIN_SHEET_TEMPLATES) {
    const img = tpl.layers.find((l) => l.kind === 'image');
    assert.ok(img && img.src, `Template ${tpl.id} missing hero photo`);
    assert.ok(
      isValidHostedOrLocalAsset(img.src),
      `Missing photo for ${tpl.id}: ${img.src}`
    );
    const sheet = tpl.layers.find((l) => l.elementKind === 'sheet');
    assert.ok(sheet && sheet.sheet?.cellFormats, `Template ${tpl.id} missing styled sheet`);
    const chart = tpl.layers.find((l) => l.elementKind === 'chart');
    assert.ok(chart && chart.chart, `Template ${tpl.id} missing live chart`);
  }
});

test('computeHomographyMatrix projects unit corners to exact target quad', () => {
  const quad = [
    { x: 0.2, y: 0.15 },
    { x: 0.82, y: 0.22 },
    { x: 0.76, y: 0.88 },
    { x: 0.14, y: 0.79 },
  ];
  const srcW = 400;
  const srcH = 300;
  const dstW = 800;
  const dstH = 600;
  const h = computeHomographyMatrix(quad, srcW, srcH, dstW, dstH);

  const srcCorners = [
    [0, 0],
    [srcW, 0],
    [srcW, srcH],
    [0, srcH],
  ];
  srcCorners.forEach(([sx, sy], i) => {
    const p = projectHomographyPoint(h, sx, sy);
    assert.ok(Math.abs(p.x - quad[i].x * dstW) < 1e-3, `corner ${i} x mismatch`);
    assert.ok(Math.abs(p.y - quad[i].y * dstH) < 1e-3, `corner ${i} y mismatch`);
  });

  const css = homographyToCssMatrix3d(h);
  assert.ok(css.startsWith('matrix3d(') && css.endsWith(')'));
});

test('PHOTO_MOCKUP_PRESETS reference valid HF or local files with normalized quads', () => {
  assert.equal(PHOTO_MOCKUP_PRESETS.length, 13);
  for (const preset of PHOTO_MOCKUP_PRESETS) {
    const rel = preset.mockup.basePhotoSrc;
    assert.ok(isValidHostedOrLocalAsset(rel), `Invalid or missing basePhotoSrc on ${preset.id}: ${rel}`);
    const q = preset.mockup.photoQuad;
    assert.ok(q && q.length === 4, `Missing 4-corner quad on ${preset.id}`);
    for (const pt of q) {
      assert.ok(pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1);
    }
  }
});
