import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { SHOWCASE_RESULTS, SHOWCASE_TOOLS } from '../components/home/ai-showcase-data.ts';
import {
  buildShowcasePath,
  orbitSlot,
  pointOnShowcasePath,
} from '../components/home/ai-showcase-geometry.ts';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const publicFile = (path) => new URL(`../public${path}`, import.meta.url);

test('showcase data has 12 interleaved results with counts 2/5/5 and unique ids', () => {
  assert.equal(SHOWCASE_RESULTS.length, 12);
  assert.deepEqual(SHOWCASE_TOOLS, ['objectRemover', 'faceEnhancer', 'photoColorizer']);
  const counts = Object.fromEntries(
    SHOWCASE_TOOLS.map((tool) => [tool, SHOWCASE_RESULTS.filter((r) => r.tool === tool).length])
  );
  assert.deepEqual(counts, { faceEnhancer: 2, photoColorizer: 5, objectRemover: 5 });
  assert.equal(new Set(SHOWCASE_RESULTS.map((r) => r.id)).size, 12);
  assert.equal(new Set(SHOWCASE_RESULTS.slice(0, 3).map((r) => r.tool)).size, 3);
});

test('every showcase before/after file exists and is a webp pair', () => {
  for (const result of SHOWCASE_RESULTS) {
    assert.notEqual(result.before, result.after);
    assert.match(result.before, /^\/.*\.webp$/);
    assert.match(result.after, /^\/.*\.webp$/);
    assert.ok(existsSync(publicFile(result.before)), `missing ${result.before}`);
    assert.ok(existsSync(publicFile(result.after)), `missing ${result.after}`);
    assert.ok(result.title.trim().length > 0);
    assert.ok(result.beforeAlt.trim().length > 0 && result.afterAlt.trim().length > 0);
  }
});

test('superellipse path is bounded, closed, evenly spaced and wraps at 0/1', () => {
  const path = buildShowcasePath(400, 300);
  assert.ok(path.length > 0);
  for (const p of path.points) {
    assert.ok(Math.abs(p.x / 400) ** 4 + Math.abs(p.y / 300) ** 4 <= 1.001);
  }
  const at0 = pointOnShowcasePath(path, 0);
  assert.ok(Math.abs(at0.x - 400) < 1 && Math.abs(at0.y) < 1);
  const atQuarter = pointOnShowcasePath(path, 0.25);
  assert.ok(Math.abs(atQuarter.x) < 1 && Math.abs(atQuarter.y - 300) < 1);
  assert.deepEqual(pointOnShowcasePath(path, -0.25), pointOnShowcasePath(path, 0.75));

  const pts = Array.from({ length: 12 }, (_, i) => pointOnShowcasePath(path, i / 12));
  const gaps = pts.map((p, i) => {
    const q = pts[(i + 1) % 12];
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  assert.ok(Math.max(...gaps) / Math.min(...gaps) < 1.05);
});

test('orbitSlot centers cards and scales front cards larger', () => {
  const base = { count: 12, phase: 0, rx: 400, ry: 300, centerX: 500, centerY: 400 };
  const xs = Array.from({ length: 12 }, (_, i) => orbitSlot({ ...base, index: i }).x);
  const ys = Array.from({ length: 12 }, (_, i) => orbitSlot({ ...base, index: i }).y);
  // Superellipse corner radii slightly exceed rx/ry; bounds stay symmetric around center.
  assert.ok(Math.abs(Math.min(...xs) + Math.max(...xs) - 1000) < 1e-6);
  assert.ok(Math.abs(Math.min(...ys) + Math.max(...ys) - 800) < 1e-6);
  const front = orbitSlot({ ...base, index: 3 }); // u = 0.25 -> bottom, y = +ry
  const back = orbitSlot({ ...base, index: 9 }); // u = 0.75 -> top, y = -ry
  assert.ok(front.y > 400 && back.y < 400);
  assert.ok(front.scale > back.scale && front.opacity > back.opacity);
  assert.ok(Math.abs(front.depth - 1) < 1e-6);
  assert.ok(Math.abs(back.depth + 1) < 1e-6);

  const pair = [0, 1].map((index) => orbitSlot({ ...base, count: 2, index }).x);
  assert.ok(Math.abs(pair[0] + pair[1] - 1000) < 1e-6);
});

test('all nine locales contain the aiToolsShowcase block with identical keys', () => {
  const locales = ['en', 'es', 'fr', 'hi', 'ja', 'ko', 'pt', 'ru', 'zh'];
  const required = [
    'eyebrow', 'titleLead', 'titleAccent', 'lede',
  ];
  const shape = (value) => {
    if (typeof value === 'string') return 'string';
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape(value[k])]));
    }
    return typeof value;
  };
  let expectedShape = null;
  for (const locale of locales) {
    const dict = JSON.parse(read(`../locales/${locale}.json`));
    const block = dict.aiToolsShowcase;
    assert.ok(block, `${locale}.json missing aiToolsShowcase`);
    for (const key of required) {
      assert.equal(typeof block[key], 'string', `${locale}.json aiToolsShowcase.${key}`);
      assert.ok(block[key].trim().length > 0, `${locale}.json aiToolsShowcase.${key} empty`);
    }
    assert.equal(block.statusFilter, undefined, `${locale}.json should not keep removed filter status copy`);
    assert.equal(block.hint, undefined, `${locale}.json should not keep the removed drag hint copy`);
    assert.equal(block.orbit, undefined, `${locale}.json should not keep the removed orbit toggle copy`);
    assert.equal(block.grid, undefined, `${locale}.json should not keep the removed grid toggle copy`);
    assert.equal(block.allResults, undefined, `${locale}.json should not keep the removed allResults control`);
    assert.equal(block.descriptions, undefined, `${locale}.json should not keep removed panel copy`);
    const current = shape(block);
    expectedShape ??= current;
    assert.deepEqual(current, expectedShape, `${locale}.json aiToolsShowcase keys differ from en`);
  }
});

test('home page mounts the showcase between AI Upscaler and Workflow', () => {
  const home = read('../components/HomePage.tsx');
  assert.match(home, /import\s+AIToolsShowcaseSection\s+from\s+['"]\.\/home\/AIToolsShowcaseSection['"]/);
  const upscaler = home.indexOf('<AIUpscalerSection');
  const showcase = home.indexOf('<AIToolsShowcaseSection');
  const workflow = home.indexOf('<WorkflowSection');
  assert.ok(upscaler > -1 && showcase > upscaler && workflow > showcase, 'mount order');
  assert.match(home, /<AIToolsShowcaseSection[^>]*onSelectTool=\{onTabChange\}/, 'chips navigate through the page router');
});

test('showcase component renders non-interactive cards, tool navigation chips and a motion lifecycle', () => {
  const tsx = read('../components/home/AIToolsShowcaseSection.tsx');
  assert.match(tsx, /^'use client';/);
  assert.match(tsx, /useTranslation/);
  assert.match(tsx, /AI_TOOLS/);
  assert.match(tsx, /SHOWCASE_RESULTS/);
  assert.match(tsx, /prefers-reduced-motion/);
  assert.match(tsx, /IntersectionObserver/);
  assert.match(tsx, /ResizeObserver/);
  assert.match(tsx, /visibilitychange/);
  assert.match(tsx, /onSelectTool/);
  assert.match(tsx, /onClick=\{\(\) => onSelectTool\(tool\)\}/);
  assert.match(tsx, /id="more-ai-tools"/);
  assert.match(tsx, /ai-tools-showcase\.css/);
  assert.match(tsx, /<figure/);
  assert.ok(!tsx.includes('ImageCompare'), 'cards are display-only; no comparator panel');
  assert.ok(!tsx.includes('statusFilter'), 'filter status live region removed');
  assert.ok(!tsx.includes('aria-live'), 'filter status live region removed');
  assert.ok(!tsx.includes('aria-pressed'), 'chips navigate instead of toggling a filter');
  assert.ok(!tsx.includes('applyFilter'), 'filter handler removed');
  assert.ok(!tsx.includes('setFilter'), 'filter state removed');
  assert.ok(!tsx.includes('role="dialog"'), 'no detail dialog');
  assert.ok(!tsx.includes('is-selected'), 'no selected card state');
  assert.ok(!tsx.includes('ait-chip-count'), 'chips do not show result counts');
  assert.ok(!tsx.includes('copy.allResults'), 'all results filter button removed');
  assert.ok(!tsx.includes('copy.selectHint'), 'selection hint removed');
  assert.ok(!tsx.includes('copy.hint'), 'drag hint removed');
  assert.ok(!tsx.includes('ait-hint'), 'drag hint markup removed');
  assert.ok(!tsx.includes('modelDisplayName'), 'model name label removed from cards');
  assert.ok(!tsx.includes('AI_MODEL_DOWNLOAD_NAMES'), 'model download names removed from cards');
  assert.ok(!tsx.includes('ait-card-model'), 'model name markup removed from cards');
  assert.ok(!tsx.includes('ait-layout'), 'orbit/grid layout toggle removed');
  assert.ok(!tsx.includes('ait-controls'), 'layout controls removed');
  assert.ok(!tsx.includes('gridSlot'), 'grid layout math removed');
  for (const tool of ['faceEnhancer', 'photoColorizer', 'objectRemover']) {
    assert.ok(tsx.includes(tool), `component should reference ${tool}`);
  }
  assert.ok(!/\bwindow\.addEventListener\(['"]keydown/.test(tsx), 'no global keydown listener');
  assert.ok(!/wheel/.test(tsx), 'no wheel hijacking');
  assert.ok(!/document\.body\.classList/.test(tsx), 'no global body classes');
  for (const forbidden of ['position: fixed', '#stage', '#hero', '#panel', '#chips']) {
    assert.ok(!tsx.includes(forbidden), `component must not contain ${forbidden}`);
  }
});

test('showcase stylesheet is scoped, non-fixed, touch-friendly and reduced-motion aware', () => {
  const css = read('../styles/ai-tools-showcase.css');
  assert.ok(css.includes('.ait-'));
  assert.ok(!css.includes('position: fixed'));
  assert.ok(!css.includes('!important'));
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /touch-action:\s*pan-y/);
  assert.match(css, /\.ait-card\s*\{[^}]*pointer-events:\s*none/s, 'cards are display-only');
  assert.ok(!css.includes('.ait-panel'), 'panel styles removed with card action');
  assert.ok(!css.includes('.ait-live'), 'filter live region styles removed');
  assert.ok(!css.includes('.ait-chip[aria-pressed'), 'filter pressed styles removed');
  assert.ok(!css.includes('.ait-hint'), 'drag hint styles removed');
  assert.ok(!css.includes('.ait-card-model'), 'model name label styles removed');
  assert.ok(!css.includes('.ait-card:hover'), 'cards have no hover action');
  assert.ok(!css.includes('.ait-layout'), 'layout toggle styles removed');
  assert.ok(!css.includes('.ait-controls'), 'layout control styles removed');
  assert.ok(!css.includes('.ait-seg'), 'segmented control styles removed');
  for (const forbidden of ['#stage', '#hero', '#panel', '#chips', 'body.']) {
    assert.ok(!css.includes(forbidden), `css must not contain ${forbidden}`);
  }
  const lines = css.split('\n').filter((line) => /^\s*\.[a-z0-9-]+[^{]*\{/.test(line));
  assert.ok(lines.length > 10);
  for (const line of lines) assert.match(line, /\.ait-/, `unscoped selector: ${line.trim()}`);
});
