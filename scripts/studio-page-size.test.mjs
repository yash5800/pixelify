// Task 10 (Canvix+Doory port, Wave 2): per-page sizes + additive migration.
// resolvePageSize(page, project): a valid per-page override wins; pages
// without one (every pre-Task-10 project) resolve to the project size, so
// legacy renders stay identical. validatePageSize enforces the studio caps
// (64-8192 px/side, <=24 MP, integers). Backup JSON round-trips mixed pages
// and old files without per-page fields parse unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clampPageHeight, containSize, resolvePageSize, validatePageSize } from '../lib/studioPageSize.ts';
import { exportStudioProjectJson, parseStudioProjectJson } from '../lib/studioBackup.ts';

const PROJECT = { width: 1200, height: 900 };
const page = (extra = {}) => ({ id: 'p1', background: '#ffffff', layers: [], ...extra });

test('resolvePageSize: page without override resolves to project size', () => {
  assert.deepEqual(resolvePageSize(page(), PROJECT), { width: 1200, height: 900 });
});

test('resolvePageSize: valid override wins over project size', () => {
  assert.deepEqual(
    resolvePageSize(page({ width: 1080, height: 1920, unit: 'px' }), PROJECT),
    { width: 1080, height: 1920 },
  );
});

test('resolvePageSize: partial or invalid override falls back to project size', () => {
  assert.deepEqual(resolvePageSize(page({ width: 1080 }), PROJECT), PROJECT, 'width-only override ignored');
  assert.deepEqual(resolvePageSize(page({ height: 1920 }), PROJECT), PROJECT, 'height-only override ignored');
  assert.deepEqual(
    resolvePageSize(page({ width: 9000, height: 900 }), PROJECT),
    PROJECT,
    '9000px override ignored',
  );
  assert.deepEqual(
    resolvePageSize(page({ width: 6000, height: 5000 }), PROJECT),
    PROJECT,
    '30MP override ignored',
  );
});

test('validatePageSize: caps 64-8192 px/side, <=24 MP, integers only', () => {
  assert.equal(validatePageSize({ width: 1080, height: 1920 }), true);
  assert.equal(validatePageSize({ width: 64, height: 64 }), true);
  assert.equal(validatePageSize({ width: 8192, height: 2929 }), true, '23.99MP at max side is allowed');
  assert.equal(validatePageSize({ width: 9000, height: 900 }), false, '9000px side rejected');
  assert.equal(validatePageSize({ width: 63, height: 900 }), false, 'below 64px rejected');
  assert.equal(validatePageSize({ width: 6000, height: 5000 }), false, '30MP rejected');
  assert.equal(validatePageSize({ width: 8192, height: 8192 }), false, '67MP rejected');
  assert.equal(validatePageSize({ width: 1080.5, height: 1920 }), false, 'non-integer rejected');
  assert.equal(validatePageSize({ width: Number.NaN, height: 1920 }), false);
  assert.equal(validatePageSize(null), false);
  assert.equal(validatePageSize(undefined), false);
  assert.equal(validatePageSize({}), false);
});

test('clampPageHeight: growth on a wide page saturates at the 24MP cap, never invalid', () => {
  // 6000x4000 is 24MP exactly; doc auto-grow wants 5000 (30MP) — the
  // clamp must stop at 4000 so validatePageSize keeps passing and
  // resolvePageSize does not snap the page back to project size.
  const clamped = clampPageHeight(6000, 5000);
  assert.equal(clamped, 4000);
  assert.equal(validatePageSize({ width: 6000, height: clamped }), true);
  assert.deepEqual(
    resolvePageSize(page({ width: 6000, height: clamped, unit: 'px' }), PROJECT),
    { width: 6000, height: 4000 },
  );
  // Widest allowed side: floor(24_000_000 / 8192) = 2929.
  assert.equal(clampPageHeight(8192, 8192), 2929);
  assert.equal(validatePageSize({ width: 8192, height: clampPageHeight(8192, 8192) }), true);
  // Narrow pages are bounded by the side cap, not pixels.
  assert.equal(clampPageHeight(1080, 9000), 8192);
  // Growth within caps passes through untouched.
  assert.equal(clampPageHeight(1080, 2100), 2100);
});

test('containSize: preserves aspect inside bounds (mixed-size GIF/video letterbox)', () => {
  assert.deepEqual(containSize({ width: 1080, height: 1920 }, { width: 720, height: 540 }), { width: 304, height: 540 });
  assert.deepEqual(containSize({ width: 1920, height: 1080 }, { width: 720, height: 540 }), { width: 720, height: 405 });
  // Same-size input returns the bounds size (basis pages render direct).
  assert.deepEqual(containSize({ width: 720, height: 540 }, { width: 720, height: 540 }), { width: 720, height: 540 });
  // Aspect is preserved: fitted ratio matches source ratio within rounding.
  const fitted = containSize({ width: 1080, height: 1920 }, { width: 1280, height: 720 });
  assert.ok(Math.abs(fitted.width / fitted.height - 1080 / 1920) < 0.01, 'aspect preserved, not stretched');
});

function mixedState() {
  return {
    editorType: 'studio',
    width: 1200,
    height: 900,
    pageIndex: 0,
    pages: [
      page({ id: 'a' }),
      page({ id: 'b', width: 1080, height: 1920, unit: 'px' }),
      page({ id: 'c', width: 1920, height: 1080, unit: 'px' }),
    ],
  };
}

test('backup round-trip: mixed-size pages serialize and deserialize intact', async () => {
  const blob = await exportStudioProjectJson({ name: 'Mixed deck', state: mixedState() });
  const text = await blob.text();
  assert.ok(text.includes('"width": 1080'), 'story override serialized');

  const file = new File([blob], 'mixed.pixelify.json', { type: 'application/json' });
  const parsed = await parseStudioProjectJson(file);
  assert.equal(parsed.state.width, 1200);
  assert.equal(parsed.state.height, 900);
  assert.equal(parsed.state.pages.length, 3);
  assert.equal(parsed.state.pages[0].width, undefined, 'page without override stays override-free');
  assert.deepEqual(
    resolvePageSize(parsed.state.pages[1], parsed.state),
    { width: 1080, height: 1920 },
  );
  assert.deepEqual(
    resolvePageSize(parsed.state.pages[2], parsed.state),
    { width: 1920, height: 1080 },
  );
});

test('backup migration: old file without per-page fields parses unchanged', async () => {
  const legacy = {
    schema: 'pixelify.studio.project.v1',
    exportedAt: 1,
    name: 'Legacy',
    docMode: null,
    formatId: null,
    state: {
      editorType: 'studio',
      width: 1600,
      height: 900,
      pageIndex: 0,
      pages: [page({ id: 'x' }), page({ id: 'y' })],
    },
  };
  const file = new File([JSON.stringify(legacy)], 'legacy.pixelify.json', { type: 'application/json' });
  const parsed = await parseStudioProjectJson(file);
  assert.equal(parsed.state.pages[0].width, undefined);
  assert.deepEqual(resolvePageSize(parsed.state.pages[1], parsed.state), { width: 1600, height: 900 });
});

test('backup migration: invalid per-page sizes in a file are dropped on import', async () => {
  const corrupt = mixedState();
  corrupt.pages[1] = page({ id: 'b', width: 9000, height: 9000, unit: 'px' });
  const blob = await exportStudioProjectJson({ name: 'Corrupt', state: corrupt });
  const parsed = await parseStudioProjectJson(new File([blob], 'c.pixelify.json', { type: 'application/json' }));
  assert.equal(parsed.state.pages[1].width, undefined, '9000px override dropped, falls back to project');
  assert.deepEqual(resolvePageSize(parsed.state.pages[1], parsed.state), PROJECT);
});
