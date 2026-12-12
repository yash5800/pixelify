import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudioEditorUrlParams,
  DEFAULT_STUDIO_HEIGHT,
  DEFAULT_STUDIO_WIDTH,
  findStudioFormatById,
  resolveStudioDimensionsFromSearch,
} from '../lib/studioFormats.ts';
import {
  computeFitCanvasHeight,
  computeRotatedBoxResize,
  getIntersectingLayerIds,
  rotateLayerAroundGroupCenter,
} from '../lib/studioGeometry.ts';

test('default empty studio canvas is 1200x900', () => {
  const resolved = resolveStudioDimensionsFromSearch(new URLSearchParams(''));
  assert.equal(resolved.width, DEFAULT_STUDIO_WIDTH);
  assert.equal(resolved.height, DEFAULT_STUDIO_HEIGHT);
  assert.equal(resolved.width, 1200);
  assert.equal(resolved.height, 900);
});

test('explicit width/height overrides ratio and preserves resize state across reloads', () => {
  const params = buildStudioEditorUrlParams({ width: 1080, height: 1080, formatId: 'instagram-post' });
  const resolved = resolveStudioDimensionsFromSearch(params);
  assert.equal(resolved.width, 1080);
  assert.equal(resolved.height, 1080);
  assert.equal(resolved.formatId, 'instagram-post');
});

test('all requested platform formats resolve with exact pixel dimensions', () => {
  const expected = [
    ['instagram-story', 1080, 1920],
    ['youtube-thumbnail', 1280, 720],
    ['youtube-banner', 2560, 1440],
    ['facebook-post', 940, 788],
    ['facebook-cover', 851, 315],
    ['whatsapp-status', 1080, 1920],
    ['x-post', 1600, 900],
    ['pinterest-pin', 1000, 1500],
    ['linkedin-background', 1584, 396],
    ['presentation-16-9', 1920, 1080],
    ['resume-a4', 2480, 3508],
    ['docs-auto', 1240, 1600],
  ];
  for (const [id, w, h] of expected) {
    const preset = findStudioFormatById(id);
    assert.ok(preset, `Missing preset ${id}`);
    assert.equal(preset.width, w, `${id} width`);
    assert.equal(preset.height, h, `${id} height`);
  }
  const docResolved = resolveStudioDimensionsFromSearch(new URLSearchParams('format=docs-auto'));
  assert.equal(docResolved.docMode, 'auto');
});

test('computeRotatedBoxResize respects 90-degree rotation and aspect lock', () => {
  // Box centered at (0.5, 0.5), width 0.2, height 0.1 on 1000x1000 canvas, rotated 90deg.
  // Dragging east handle (+dxPx=0, +dyPx=100 in screen space -> +100px along local east axis)
  const resized = computeRotatedBoxResize({
    boxX: 0.4,
    boxY: 0.45,
    boxW: 0.2,
    boxH: 0.1,
    canvasW: 1000,
    canvasH: 1000,
    rotationDeg: 90,
    handle: 'e',
    dxPx: 0,
    dyPx: 100,
    aspectLocked: false,
  });
  assert.ok(Math.abs(resized.w - 0.3) < 1e-6);
  assert.ok(Math.abs(resized.h - 0.1) < 1e-6);
  // Center moved +50px along +Y (screen down)
  assert.ok(Math.abs(resized.y + resized.h / 2 - 0.55) < 1e-6);
});

test('rotateLayerAroundGroupCenter orbits layer center around shared group center', () => {
  const rotated = rotateLayerAroundGroupCenter({
    layerX: 0.6,
    layerY: 0.45,
    layerW: 0.1,
    layerH: 0.1,
    layerRotation: 0,
    groupCenterX: 0.5,
    groupCenterY: 0.5,
    deltaDeg: 90,
    canvasW: 1000,
    canvasH: 1000,
  });
  // Center was (0.65, 0.5), +90deg clockwise in screen coords -> (0.5, 0.65)
  assert.ok(Math.abs(rotated.x + 0.05 - 0.5) < 1e-6);
  assert.ok(Math.abs(rotated.y + 0.05 - 0.65) < 1e-6);
  assert.equal(rotated.rotation, 90);
});

test('getIntersectingLayerIds selects only visible intersecting layers', () => {
  const layers = [
    { id: '1', x: 0.1, y: 0.1, w: 0.2, h: 0.2, visible: true },
    { id: '2', x: 0.6, y: 0.6, w: 0.2, h: 0.2, visible: true },
    { id: '3', x: 0.15, y: 0.15, w: 0.1, h: 0.1, visible: false },
  ];
  const hits = getIntersectingLayerIds(layers, { x: 0.05, y: 0.05, w: 0.3, h: 0.3 });
  assert.deepEqual(hits, ['1']);
});

test('computeFitCanvasHeight computes optimal document height and yScale', () => {
  const fit = computeFitCanvasHeight(
    [
      { y: 0.1, h: 0.2, visible: true },
      { y: 0.5, h: 0.25, visible: true },
    ],
    2000,
    { minHeight: 720, bottomPaddingPx: 100 }
  );
  // Bottom-most layer ends at 0.75 * 2000 = 1500px + 100px padding = 1600px
  assert.equal(fit.nextHeight, 1600);
  assert.equal(fit.yScale, 2000 / 1600);
});
