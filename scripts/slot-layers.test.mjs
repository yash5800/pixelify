import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getGroupBounds,
  getSlotImageSrc,
  isSlotLayer,
  resetSlotLayer,
} from '../lib/studioTypes.ts';

// Task 11: placeholder photo slots. A slot is an `image` layer carrying a
// `slot` flag ({ fit, placeholderSrc? }): the frame (x/y/w/h, mask, radius,
// stroke) stays put while the occupant photo swaps in via `src` — or out via
// resetSlotLayer, which restores the placeholder frame.

function slotLayer(overrides = {}) {
  return {
    id: 'slot-1',
    kind: 'image',
    name: 'Photo slot',
    x: 0.3,
    y: 0.3,
    w: 0.4,
    h: 0.4,
    color: '#1c1c1c',
    src: 'blob:occupant-photo',
    objectFit: 'contain',
    imageMask: 'rounded',
    borderRadius: 28,
    strokeColor: '#262626',
    strokeWidth: 2,
    filters: { brightness: 110, contrast: 100, saturate: 100, blur: 0 },
    slot: { fit: 'cover', placeholderSrc: 'data:image/png;base64,placeholder' },
    ...overrides,
  };
}

test('isSlotLayer: only image layers with a slot flag qualify', () => {
  assert.equal(isSlotLayer(slotLayer()), true);
  assert.equal(isSlotLayer(slotLayer({ slot: undefined })), false);
  assert.equal(isSlotLayer(slotLayer({ kind: 'rect' })), false);
  assert.equal(isSlotLayer(slotLayer({ kind: 'text', slot: { fit: 'cover' } })), false);
});

test('resetSlotLayer: copy with src cleared, frame/fit kept, input unmutated', () => {
  const original = slotLayer();
  const reset = resetSlotLayer(original);

  assert.notEqual(reset, original);
  assert.equal(reset.src, undefined);
  assert.equal(reset.blob, undefined);
  assert.equal(reset.uploadId, undefined);
  // Frame + fit survive the reset.
  assert.deepEqual(
    { x: reset.x, y: reset.y, w: reset.w, h: reset.h },
    { x: 0.3, y: 0.3, w: 0.4, h: 0.4 }
  );
  assert.equal(reset.imageMask, 'rounded');
  assert.equal(reset.borderRadius, 28);
  assert.equal(reset.strokeColor, '#262626');
  assert.equal(reset.objectFit, 'contain');
  assert.deepEqual(reset.slot, { fit: 'cover', placeholderSrc: 'data:image/png;base64,placeholder' });
  assert.deepEqual(reset.filters, original.filters);
  assert.equal(isSlotLayer(reset), true);

  // Input untouched, nested slot object not shared with the copy.
  assert.equal(original.src, 'blob:occupant-photo');
  assert.notEqual(reset.slot, original.slot);
  assert.notEqual(reset.filters, original.filters);
});

test('resetSlotLayer: non-slot layers come back as an unchanged copy', () => {
  const photo = slotLayer({ slot: undefined });
  const copy = resetSlotLayer(photo);
  assert.notEqual(copy, photo);
  assert.equal(copy.src, 'blob:occupant-photo');
  assert.equal(copy.slot, undefined);
});

test('slot with no src keeps its dims for hit-testing/bounds helpers', () => {
  const empty = slotLayer({ src: undefined });
  assert.equal(isSlotLayer(empty), true);
  const bounds = getGroupBounds([empty]);
  assert.ok(bounds);
  assert.ok(Math.abs(bounds.x - 0.3) < 1e-9 && Math.abs(bounds.y - 0.3) < 1e-9);
  assert.ok(Math.abs(bounds.w - 0.4) < 1e-9 && Math.abs(bounds.h - 0.4) < 1e-9);
});

test('getSlotImageSrc: occupant wins, placeholder is the fallback', () => {
  assert.equal(getSlotImageSrc(slotLayer()), 'blob:occupant-photo');
  assert.equal(
    getSlotImageSrc(slotLayer({ src: undefined })),
    'data:image/png;base64,placeholder'
  );
  assert.equal(
    getSlotImageSrc(slotLayer({ src: undefined, slot: { fit: 'contain' } })),
    undefined
  );
  // Non-slot images pass their src through unchanged.
  assert.equal(getSlotImageSrc(slotLayer({ slot: undefined })), 'blob:occupant-photo');
  assert.equal(getSlotImageSrc(slotLayer({ slot: undefined, src: undefined })), undefined);
});
