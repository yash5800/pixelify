import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSvgLinearGradient,
  escapeSvgXml,
  getSvgImageClipShape,
} from '../lib/studioSvgExport.ts';

// Task 12 (R7 rescope): SVG correctness verification. The full
// renderStudioPageToSvgBlob needs DOM/canvas (document.fonts, canvas text
// measurement, Image loading) and cannot run under the node test harness, so
// the pure SVG-building logic it delegates to is pinned here instead:
//  - linear-gradient direction (the pre-existing Pixelify bug: the exporter
//    used rotate(90-deg), vertically mirroring every gradient vs the canvas
//    render path, whose convention is CSS: 0deg=up, 90deg=right, 180deg=down)
//  - image clip shapes, incl. pill slots (borderRadius 999, no imageMask),
//    which the canvas path clips by radius but the SVG path used to skip
//    entirely (it only clipped on imageMask).

const rotateOf = (def) => {
  const m = /gradientTransform="rotate\(([-\d.]+) \.5 \.5\)"/.exec(def);
  assert.ok(m, `no rotate transform in: ${def}`);
  return Number(m[1]);
};

test('gradient direction matches CSS/canvas convention for every angle', () => {
  // Oracle (independent of the implementation formula): a CSS linear-gradient
  // at D degrees points (sin D, -cos D) in screen coords (x right, y down).
  // The default SVG gradient vector points east; SVG rotate() is clockwise
  // in screen coords, so rotate(theta) points (cos theta, sin theta).
  // The two must be equal for the exported gradient to match the canvas one.
  for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) {
    const built = buildSvgLinearGradient(`linear-gradient(${deg}deg, #111111, #eeeeee)`, 'g');
    assert.ok(built, `deg ${deg}`);
    const theta = (rotateOf(built.def) * Math.PI) / 180;
    const svgDir = [Math.cos(theta), Math.sin(theta)];
    const rad = (deg * Math.PI) / 180;
    const cssDir = [Math.sin(rad), -Math.cos(rad)];
    assert.ok(
      Math.abs(svgDir[0] - cssDir[0]) < 1e-9 && Math.abs(svgDir[1] - cssDir[1]) < 1e-9,
      `deg ${deg}: svg dir ${svgDir} != css dir ${cssDir} (rotate=${rotateOf(built.def)})`
    );
    assert.equal(built.href, 'url(#g)');
  }
});

test('gradient stops: explicit offsets kept, missing offsets evenly spaced', () => {
  const explicit = buildSvgLinearGradient('linear-gradient(90deg, #111111 0%, #eeeeee 100%)', 'g');
  assert.match(explicit.def, /<stop offset="0%" stop-color="#111111"\/>/);
  assert.match(explicit.def, /<stop offset="100%" stop-color="#eeeeee"\/>/);

  // Mid offsets must keep their % (offset="30" would clamp to 100% in SVG).
  const mid = buildSvgLinearGradient('linear-gradient(90deg, #111111 0%, #888888 30%, #eeeeee 100%)', 'g');
  assert.match(mid.def, /<stop offset="30%" stop-color="#888888"\/>/);

  const implicit = buildSvgLinearGradient('linear-gradient(45deg, #111111, #888888, #eeeeee)', 'g');
  assert.match(implicit.def, /offset="0%"/);
  assert.match(implicit.def, /offset="50%"/);
  assert.match(implicit.def, /offset="100%"/);

  // rgba() stops contain commas inside parens and must parse as single stops.
  const rgba = buildSvgLinearGradient('linear-gradient(180deg, rgba(0, 0, 0, 0.5) 0%, #ffffff 100%)', 'g');
  assert.match(rgba.def, /stop-color="rgba\(0, 0, 0, 0\.5\)"/);
  assert.equal((rgba.def.match(/<stop /g) || []).length, 2);
});

test('non-linear and empty values produce no gradient', () => {
  assert.equal(buildSvgLinearGradient('#0099ff', 'g'), null);
  assert.equal(buildSvgLinearGradient('', 'g'), null);
  assert.equal(buildSvgLinearGradient('radial-gradient(circle, #111111, #eeeeee)', 'g'), null);
});

test('gradient id is escaped consistently in def and href', () => {
  const built = buildSvgLinearGradient('linear-gradient(90deg, #111111, #eeeeee)', 'g"x');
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
