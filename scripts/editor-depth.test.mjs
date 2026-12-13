import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getImageMaskPolygonPoints,
  getImageMaskCssClipPath,
  IMAGE_MASK_OPTIONS,
} from '../lib/studioMasks.ts';

// Task 21 (Wave 5, audit-gated): editor-depth candidates proven missing by
// docs/audits/canvix-doory-port-wave0.md — (a) mask presets beyond
// circle/rounded/hexagon, (b) filter presets + extended filter fields,
// (c) negative curved text parity, (e) OFL font catalog expansion.

test('masks: polygon presets beyond the original three exist and stay in bounds', () => {
  const values = IMAGE_MASK_OPTIONS.map((option) => option.value);
  for (const expected of ['triangle', 'diamond', 'star', 'heart', 'blob', 'arch']) {
    assert.ok(values.includes(expected), `missing mask preset ${expected}`);
    const points = getImageMaskPolygonPoints(expected);
    assert.ok(points && points.length >= 3, `${expected} must be a polygon with >= 3 points`);
    for (const [x, y] of points) {
      assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${expected} point out of bounds: ${x},${y}`);
    }
  }
});

test('masks: star alternates outer/inner radius (10 points, 5 tips)', () => {
  const points = getImageMaskPolygonPoints('star');
  assert.equal(points.length, 10);
  const radii = points.map(([x, y]) => Math.hypot(x - 0.5, y - 0.5));
  const even = radii.filter((_, i) => i % 2 === 0);
  const odd = radii.filter((_, i) => i % 2 === 1);
  assert.ok(Math.max(...odd) < Math.min(...even), 'inner points must sit inside outer tips');
});

test('masks: arch top reaches y=0 with flat bottom corners', () => {
  const points = getImageMaskPolygonPoints('arch');
  assert.ok(Math.min(...points.map(([, y]) => y)) < 0.01);
  assert.ok(points.some(([x, y]) => x > 0.99 && y > 0.99), 'arch needs bottom-right corner');
  assert.ok(points.some(([x, y]) => x < 0.01 && y > 0.99), 'arch needs bottom-left corner');
});

test('masks: non-polygon masks return null points; css clip covers circle + polygons', () => {
  assert.equal(getImageMaskPolygonPoints('none'), null);
  assert.equal(getImageMaskPolygonPoints('circle'), null);
  assert.equal(getImageMaskPolygonPoints('rounded'), null);
  assert.equal(getImageMaskPolygonPoints(undefined), null);
  assert.equal(getImageMaskCssClipPath('circle'), 'circle(50% at 50% 50%)');
  assert.equal(getImageMaskCssClipPath('rounded'), undefined);
  assert.equal(getImageMaskCssClipPath('none'), undefined);
  assert.match(getImageMaskCssClipPath('diamond'), /^polygon\(/);
  assert.match(getImageMaskCssClipPath('hexagon'), /^polygon\(25% 0%/);
});

test('slot frame shape: new polygon masks derive a polygon frame (Task 21a)', async () => {
  const { getSlotFrameShape } = await import('../lib/studioTypes.ts');
  const shape = getSlotFrameShape({ imageMask: 'triangle', borderRadius: 0 }, 400, 0);
  assert.equal(shape.kind, 'polygon');
  assert.equal(shape.points.length, 3);
});
