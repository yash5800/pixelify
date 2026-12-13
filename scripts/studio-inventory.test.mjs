import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STUDIO_TEMPLATES, getTemplatePages } from '../Real_Assests/templates/studioTemplates.ts';
import { CONVERTED_CANVIX_TEMPLATES } from '../Real_Assests/templates/convertedCanvixTemplates.ts';
import { withTemplateVariants } from '../lib/templateVariants.ts';
import { STUDIO_FORMAT_PRESETS } from '../lib/studioFormats.ts';

// StudioLayer is a TypeScript interface (no runtime export), so its field
// list is extracted from source. This pins the capability inventory in
// docs/audits/canvix-doory-port-wave0.md against lib/studioTypes.ts.
const studioTypesSource = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../lib/studioTypes.ts'),
  'utf8'
);
const layerMatch = studioTypesSource.match(/export interface StudioLayer \{([\s\S]*?)\n\}/);
assert.ok(layerMatch, 'StudioLayer interface not found in lib/studioTypes.ts');
const LAYER_FIELDS = [...layerMatch[1].matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);

test('current library counts are pinned', () => {
  assert.equal(STUDIO_FORMAT_PRESETS.length, 43);
});

// Task 5 assembly: native 185 (unchanged) + converted Canvix bases (122)
// + computed variants (2 per converted base = 244), deduped by exact id.
test('assembly = 185 native + 122 converted + 244 variants, all ids unique', () => {
  assert.equal(CONVERTED_CANVIX_TEMPLATES.length, 122);
  const variants = withTemplateVariants(CONVERTED_CANVIX_TEMPLATES);
  assert.equal(variants.length, 244);

  assert.equal(STUDIO_TEMPLATES.length, 185 + 122 + 244);
  assert.equal(new Set(STUDIO_TEMPLATES.map((t) => t.id)).size, STUDIO_TEMPLATES.length);

  const ids = new Set(STUDIO_TEMPLATES.map((t) => t.id));
  for (const base of CONVERTED_CANVIX_TEMPLATES) assert.ok(ids.has(base.id), base.id);
  for (const variant of variants) assert.ok(ids.has(variant.id), variant.id);
  // Native library preserved: spot-check anchors + premium pilot guard size.
  assert.ok(ids.has('dark-launch'));
  assert.equal(STUDIO_TEMPLATES.filter((t) => t.id.startsWith('premium-')).length, 20);
  // Every assembled template resolves to at least one layer.
  for (const t of STUDIO_TEMPLATES) assert.ok(t.layers.length > 0, t.id);
});

test('document-category templates (incl. variants) infer docs + resume platforms', () => {
  // Regression pin: `cat.includes('doc')` used to swallow the exact
  // 'document' branch below it, so converted document templates landed
  // as docs-only and missed the Resume platform pill.
  const minimalResume = STUDIO_TEMPLATES.find((t) => t.id === 'canvix-minimal-resume');
  assert.ok(minimalResume, 'canvix-minimal-resume fixture present');
  assert.deepEqual(minimalResume.platforms, ['docs', 'resume']);
  for (const id of ['canvix-minimal-resume-aurora', 'canvix-minimal-resume-ink']) {
    const variant = STUDIO_TEMPLATES.find((t) => t.id === id);
    assert.ok(variant, `${id} variant present`);
    assert.ok(variant.platforms?.includes('resume'), `${id} variant carries resume platform`);
    assert.ok(variant.platforms?.includes('docs'), `${id} variant carries docs platform`);
  }
  const documentTemplates = STUDIO_TEMPLATES.filter((t) => t.category === 'document');
  assert.ok(documentTemplates.length >= 60, `document corpus present (${documentTemplates.length})`);
  for (const t of documentTemplates) {
    assert.ok(t.platforms?.includes('resume'), `${t.id} includes resume`);
    assert.ok(t.platforms?.includes('docs'), `${t.id} includes docs`);
  }
});

test('multi-page converted template resolves one page per additional page', () => {
  const deck = STUDIO_TEMPLATES.find((t) => t.id === 'canvix-startup-pitch');
  assert.ok(deck?.additionalPages?.length >= 1, 'startup-pitch fixture');
  const pages = getTemplatePages(deck);
  assert.equal(pages.length, 1 + deck.additionalPages.length);
  assert.equal(pages[0].background, deck.bg);
  assert.equal(pages[1].background, deck.additionalPages[0].background);
  assert.ok(pages.every((p) => p.layers.length > 0));
  // Single-page native template: exactly one page on template bg.
  const native = STUDIO_TEMPLATES.find((t) => t.id === 'dark-launch');
  assert.equal(getTemplatePages(native).length, 1);
  assert.equal(getTemplatePages(native)[0].background, native.bg);
});

test('a degraded (placeholder) template still resolves to layers', () => {
  // Mirrors the converter's convertDegraded output for a table element:
  // a rect named "<label> (simplified placeholder)" + a centred label text.
  const degradedTemplate = {
    id: 'canvix-synthetic-degraded',
    title: 'Synthetic Degraded',
    bg: '#ffffff',
    accent: '#0099ff',
    eyebrow: '',
    headline: '',
    headlineFont: 'Inter',
    ink: '#000000',
    degraded: ['table'],
    layers: [
      { kind: 'rect', name: 'Table (simplified placeholder)', x: 0.1, y: 0.1, w: 0.8, h: 0.4, color: '#E5E7EB' },
      { kind: 'text', name: 'Table label', text: 'Table', x: 0.1, y: 0.1, w: 0.8, h: 0.4, color: '#374151', align: 'center', fontFamily: 'Inter' },
    ],
  };
  const pages = getTemplatePages(degradedTemplate);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].layers.length, 2);
  assert.ok(pages[0].layers.some((l) => l.name.includes('(simplified placeholder)')));
  // Corpus guard: any assembled template flagged degraded must carry its
  // placeholder layers (never silently dropped).
  for (const t of STUDIO_TEMPLATES) {
    if (t.degraded?.length) {
      assert.ok(t.layers.some((l) => l.name.includes('(simplified placeholder)')), t.id);
    }
  }
});

test('layer capabilities present today are recorded', () => {
  // fields verified during spec: textCurve, gradientFill, imageMask, filters, chart, audio, groupId
  for (const f of ['textCurve', 'gradientFill', 'imageMask', 'filters', 'chart', 'audio', 'groupId'])
    assert.ok(LAYER_FIELDS.includes(f), f);
});

// Task 12 (R7 rescope): SVG export was ALREADY wired before this task (Wave 0
// audit correction §2) — these assertions pin that reality instead of
// re-wiring it, plus the export-quality plumbing added by the audit.
const readSource = (rel) =>
  readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', rel), 'utf8');

test('SVG export wiring is pinned (menu entry + handler + per-page size)', () => {
  const topBar = readSource('components/editor/EditorTopBar.tsx');
  assert.match(topBar, /SVG · Editable vectors/, 'SVG menu entry');
  const editor = readSource('components/StudioEditor.tsx');
  assert.match(
    editor,
    /format === 'svg'[\s\S]*?renderStudioPageToSvgBlob\(activePage, pageIndex, pages\.length, activePageSize\.width, activePageSize\.height\)/,
    'SVG handler resolves the ACTIVE page at its per-page size (Task 10)'
  );
});

test('raster quality presets are wired through to renderStudioPageToBlob', () => {
  const topBar = readSource('components/editor/EditorTopBar.tsx');
  for (const [label, value] of [['Low', '0.6'], ['Balanced', '0.8'], ['Best', '0.94']])
    assert.ok(topBar.includes(label) && topBar.includes(value), `preset ${label} ${value}`);
  const editor = readSource('components/StudioEditor.tsx');
  assert.match(
    editor,
    /renderStudioPageToBlob\(activePage, pageIndex, pages\.length, activePageSize\.width, activePageSize\.height, format, quality\)/,
    'chosen quality reaches the raster exporter'
  );
});

test('SVG renderer delegates gradient + clip building to the pure helpers', () => {
  const renderer = readSource('lib/studioRenderer.ts');
  assert.ok(renderer.includes('buildSvgLinearGradient'), 'gradient via helper');
  assert.ok(renderer.includes('getSvgImageClipShape'), 'image clip via helper');
  const helpers = readSource('lib/studioSvgExport.ts');
  // Regression guard for the mirrored-gradient bug: never rotate(90-deg).
  assert.ok(!/rotate\(\$\{90 -/.test(helpers), 'no mirrored rotate(90-deg)');
});
