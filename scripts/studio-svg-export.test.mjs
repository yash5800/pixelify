import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSvgLinearGradient,
  escapeSvgXml,
  exportExtensionForBlobType,
  getSvgImageClipShape,
} from '../lib/studioSvgExport.ts';

// Task 12 (R7 rescope): SVG correctness verification. The full
// renderStudioPageToSvgBlob needs DOM/canvas (document.fonts, canvas text
// measurement, Image loading) and cannot run under the node test harness, so
// the pure SVG-building logic it delegates to is pinned here instead:
//  - linear-gradient endpoints in user space (Task 12 review round 1: a
//    rotate() transform in objectBoundingBox space skews direction on
//    non-square targets — bbox scaling maps (cosθ,sinθ) to (w·cosθ,h·sinθ) —
//    and compresses stop spacing vs the canvas path, whose convention is
//    CSS: 0deg=up, 90deg=right, 180deg=down, dir (sin deg, -cos deg))
//  - image clip shapes, incl. pill slots (borderRadius 999, no imageMask),
//    which the canvas path clips by radius but the SVG path used to skip
//    entirely (it only clipped on imageMask).
//  - export filename extension derived from the encoded blob's actual type
//    (canvas.toBlob falls back to PNG when WebP is unsupported).

const endpointsOf = (def) => {
  const m = /x1="([-\d.eE+]+)" y1="([-\d.eE+]+)" x2="([-\d.eE+]+)" y2="([-\d.eE+]+)"/.exec(def);
  assert.ok(m, `no userSpace endpoints in: ${def}`);
  return m.slice(1).map(Number);
};

const BB = { x: 0, y: 0, w: 100, h: 100 };

test('gradient endpoints are screen-correct on a NON-SQUARE bbox (userSpaceOnUse)', () => {
  // Oracle (independent of the implementation formula): mirroring canvas
  // gradientForRect, endpoints are bboxCenter ± dir * (hypot(w,h)/2) with
  // dir = (cos(deg-90°), sin(deg-90°)) = (sin deg, -cos deg) in SCREEN space.
  // Direction, length (= bbox diagonal), and midpoint are all asserted —
  // the previous normalized-space rotate() oracle could not see the skew.
  const bbox = { x: 10, y: 20, w: 400, h: 100 };
  for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) {
    const built = buildSvgLinearGradient(`linear-gradient(${deg}deg, #111111, #eeeeee)`, 'g', bbox);
    assert.ok(built, `deg ${deg}`);
    assert.match(built.def, /gradientUnits="userSpaceOnUse"/);
    assert.ok(!built.def.includes('gradientTransform'), `no bbox-space transform: ${built.def}`);
    const [x1, y1, x2, y2] = endpointsOf(built.def);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const rad = (deg * Math.PI) / 180;
    const expectedDir = [Math.sin(rad), -Math.cos(rad)];
    assert.ok(Math.abs(len - Math.hypot(bbox.w, bbox.h)) < 1e-6, `deg ${deg}: len ${len}`);
    assert.ok(
      Math.abs(dx / len - expectedDir[0]) < 1e-9 && Math.abs(dy / len - expectedDir[1]) < 1e-9,
      `deg ${deg}: screen dir (${dx / len}, ${dy / len}) != (${expectedDir})`
    );
    assert.ok(Math.abs((x1 + x2) / 2 - (bbox.x + bbox.w / 2)) < 1e-6, `deg ${deg}: mid x`);
    assert.ok(Math.abs((y1 + y2) / 2 - (bbox.y + bbox.h / 2)) < 1e-6, `deg ${deg}: mid y`);
    assert.equal(built.href, 'url(#g)');
  }
});

test('gradient endpoints: explicit numbers for 135deg on an 800x600 page bbox', () => {
  // center (400,300), reach hypot(800,600)/2 = 500, dir (cos45°, sin45°)
  // = (0.70710678, 0.70710678) -> offset 353.5533905932738 per axis.
  const built = buildSvgLinearGradient(
    'linear-gradient(135deg, #111111, #eeeeee)', 'g', { x: 0, y: 0, w: 800, h: 600 }
  );
  const [x1, y1, x2, y2] = endpointsOf(built.def);
  const near = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
  near(x1, 46.4466094067262);
  near(y1, -53.5533905932738);
  near(x2, 753.5533905932738);
  near(y2, 653.5533905932738);
  // Screen angle of the gradient vector is exactly 45deg below horizontal
  // (not atan2(600,800)=36.87deg, which is what bbox-space rotate produced).
  const screenDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  assert.ok(Math.abs(screenDeg - 45) < 1e-9, `screen angle ${screenDeg}`);
});

test('gradient stops: explicit offsets kept, missing offsets evenly spaced', () => {
  const explicit = buildSvgLinearGradient('linear-gradient(90deg, #111111 0%, #eeeeee 100%)', 'g', BB);
  assert.match(explicit.def, /<stop offset="0%" stop-color="#111111"\/>/);
  assert.match(explicit.def, /<stop offset="100%" stop-color="#eeeeee"\/>/);

  // Mid offsets must keep their % (offset="30" would clamp to 100% in SVG).
  const mid = buildSvgLinearGradient('linear-gradient(90deg, #111111 0%, #888888 30%, #eeeeee 100%)', 'g', BB);
  assert.match(mid.def, /<stop offset="30%" stop-color="#888888"\/>/);

  const implicit = buildSvgLinearGradient('linear-gradient(45deg, #111111, #888888, #eeeeee)', 'g', BB);
  assert.match(implicit.def, /offset="0%"/);
  assert.match(implicit.def, /offset="50%"/);
  assert.match(implicit.def, /offset="100%"/);

  // rgba() stops contain commas inside parens and must parse as single stops.
  const rgba = buildSvgLinearGradient('linear-gradient(180deg, rgba(0, 0, 0, 0.5) 0%, #ffffff 100%)', 'g', BB);
  assert.match(rgba.def, /stop-color="rgba\(0, 0, 0, 0\.5\)"/);
  assert.equal((rgba.def.match(/<stop /g) || []).length, 2);
});

test('non-linear and empty values produce no gradient', () => {
  assert.equal(buildSvgLinearGradient('#0099ff', 'g', BB), null);
  assert.equal(buildSvgLinearGradient('', 'g', BB), null);
  assert.equal(buildSvgLinearGradient('radial-gradient(circle, #111111, #eeeeee)', 'g', BB), null);
});

test('gradient id is escaped consistently in def and href', () => {
  const built = buildSvgLinearGradient('linear-gradient(90deg, #111111, #eeeeee)', 'g"x', BB);
  assert.match(built.def, /id="g&quot;x"/);
  assert.equal(built.href, 'url(#g&quot;x)');
});

test('escapeSvgXml escapes markup-significant characters', () => {
  assert.equal(escapeSvgXml('a & <b> "c"'), 'a &amp; &lt;b&gt; &quot;c&quot;');
});

test('image clip shapes follow the canvas clip rules', () => {
  const x = 10, y = 20, w = 400, h = 100;
  assert.equal(
    getSvgImageClipShape({ imageMask: 'circle' }, x, y, w, h),
    `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"/>`
  );
  const hex = getSvgImageClipShape({ imageMask: 'hexagon' }, x, y, w, h);
  assert.ok(hex.startsWith('<polygon points="'), hex);

  const rounded = getSvgImageClipShape({ imageMask: 'rounded', borderRadius: 28 }, x, y, w, h);
  const roundedRx = Number(/rx="([-\d.]+)"/.exec(rounded)[1]);
  assert.ok(Math.abs(roundedRx - Math.min(w, h) * 0.12) < 1e-9, rounded);

  // Square frames (no mask, no radius) stay unclipped.
  assert.equal(getSvgImageClipShape({}, x, y, w, h), null);
  assert.equal(getSvgImageClipShape({ imageMask: 'none', borderRadius: 0 }, x, y, w, h), null);
});

test('pill/rounded-radius occupied slots ARE clipped in SVG (Task 11 deferred minor)', () => {
  const x = 10, y = 20, w = 400, h = 100;
  // Pill preset: borderRadius 999, no imageMask. Canvas clamps the radius to
  // min(w,h)/2 (a full pill); SVG must clip with the same clamped radius.
  const pill = getSvgImageClipShape({ borderRadius: 999 }, x, y, w, h);
  assert.ok(pill, 'pill slot must produce a clip shape');
  const pillRx = Number(/rx="([-\d.]+)"/.exec(pill)[1]);
  assert.equal(pillRx, Math.min(w, h) / 2);

  // Explicit 'none' mask still clips by borderRadius, matching canvas.
  const withRadius = getSvgImageClipShape({ imageMask: 'none', borderRadius: 28 }, x, y, w, h);
  assert.equal(Number(/rx="([-\d.]+)"/.exec(withRadius)[1]), 28);
});

test('export extension follows the encoded blob type, not the requested format', () => {
  // canvas.toBlob falls back to PNG on engines without WebP/JPEG encode
  // support; the download name (and toast) must describe the actual bytes.
  assert.equal(exportExtensionForBlobType('image/png', 'webp'), 'png');
  assert.equal(exportExtensionForBlobType('image/webp', 'webp'), 'webp');
  assert.equal(exportExtensionForBlobType('image/jpeg', 'jpg'), 'jpg');
  assert.equal(exportExtensionForBlobType('image/png', 'png'), 'png');
  // Matching is case-insensitive; parameters/whitespace tolerated.
  assert.equal(exportExtensionForBlobType('IMAGE/WEBP', 'webp'), 'webp');
  assert.equal(exportExtensionForBlobType('image/webp;quality=0.8', 'webp'), 'webp');
  // Empty type (some canvas implementations report '') or unknown types
  // fall back to the requested extension.
  assert.equal(exportExtensionForBlobType('', 'webp'), 'webp');
  assert.equal(exportExtensionForBlobType('', 'jpg'), 'jpg');
  assert.equal(exportExtensionForBlobType('application/octet-stream', 'webp'), 'webp');
});

test('StudioEditor derives the raster download extension from blob.type', () => {
  const editor = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '../components/StudioEditor.tsx'),
    'utf8'
  );
  assert.match(editor, /exportExtensionForBlobType\(blob\.type, ext\)/);
});
