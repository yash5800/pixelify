// Task 14 (Canvix+Doory port, Wave 3): print PDF bleed + crop marks.
// Pure geometry in lib/printMarks.ts: cropMarkSegments (px, bleed-inclusive
// canvas coords, origin top-left) and pdfTrimBox (points, origin at the
// bleed-box corner). printLayoutInPoints adds the slug (marks area) so the
// MediaBox covers the marks, converts to PDF points (origin bottom-left),
// and flips Y. RGB only — no CMYK anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRINT_BLEED_MM,
  PRINT_DPI,
  PRINT_MARK_GAP_MM,
  PRINT_MARK_LEN_MM,
  bleedExtensionBands,
  cropMarkSegments,
  pdfTrimBox,
  printBleedPx,
  printLayoutInPoints,
  printMarkGeometry,
} from '../lib/printMarks.ts';

const approx = (actual, expected, eps = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= eps, `expected ${actual} ≈ ${expected} (±${eps})`);
const approxBox = (actual, expected, eps = 0.01) => {
  assert.equal(actual.length, 4);
  actual.forEach((v, i) => approx(v, expected[i], eps));
};

test('cropMarkSegments: exact 8 endpoints for a fixed trim rect', () => {
  // Trim 1000×500 px, bleed 30, mark length 100, offset 50 (from trim corner).
  // bleed-inclusive canvas: trim rect spans (30,30)-(1030,530).
  const segs = cropMarkSegments({ width: 1000, height: 500 }, 30, 100, 50);
  assert.equal(segs.length, 8);
  assert.deepEqual(segs, [
    { x1: -120, y1: 30, x2: -20, y2: 30 }, // TL horizontal
    { x1: 30, y1: -120, x2: 30, y2: -20 }, // TL vertical
    { x1: 1080, y1: 30, x2: 1180, y2: 30 }, // TR horizontal
    { x1: 1030, y1: -120, x2: 1030, y2: -20 }, // TR vertical
    { x1: -120, y1: 530, x2: -20, y2: 530 }, // BL horizontal
    { x1: 30, y1: 580, x2: 30, y2: 680 }, // BL vertical
    { x1: 1080, y1: 530, x2: 1180, y2: 530 }, // BR horizontal
    { x1: 1030, y1: 580, x2: 1030, y2: 680 }, // BR vertical
  ]);
});

test('cropMarkSegments: zero bleed keeps marks on the trim corners', () => {
  const segs = cropMarkSegments({ width: 200, height: 100 }, 0, 40, 10);
  assert.deepEqual(segs[0], { x1: -50, y1: 0, x2: -10, y2: 0 });
  assert.deepEqual(segs[7], { x1: 200, y1: 110, x2: 200, y2: 150 });
});

test('pdfTrimBox: A4 at 300dpi with 3mm bleed', () => {
  // A4 preset px (2480×3508 ≈ 210×297mm at 300dpi). 3mm = 8.5039pt of bleed.
  const bleedPx = (PRINT_BLEED_MM / 25.4) * PRINT_DPI; // 35.433px
  const { trim, bleed } = pdfTrimBox(2480, 3508, bleedPx, 300);
  const bleedPt = (3 / 25.4) * 72; // 8.5039
  const trimWpt = (2480 * 72) / 300; // 595.2
  const trimHpt = (3508 * 72) / 300; // 841.92
  approxBox(trim, [bleedPt, bleedPt, bleedPt + trimWpt, bleedPt + trimHpt]);
  approxBox(bleed, [0, 0, trimWpt + 2 * bleedPt, trimHpt + 2 * bleedPt]);
  // Trim size in mm matches A4 within preset rounding.
  approx(((trim[2] - trim[0]) / 72) * 25.4, 210, 0.5);
  approx(((trim[3] - trim[1]) / 72) * 25.4, 297, 0.5);
});

test('pdfTrimBox: zero bleed collapses trim onto the bleed box', () => {
  const { trim, bleed } = pdfTrimBox(2480, 3508, 0);
  approxBox(trim, bleed);
  approxBox(trim, [0, 0, 595.2, 841.92]);
});

test('print profile defaults: 3mm bleed at 300dpi, marks offset beyond bleed', () => {
  assert.equal(PRINT_DPI, 300);
  assert.equal(PRINT_BLEED_MM, 3);
  const bleedPx = printBleedPx();
  approx(bleedPx, (3 / 25.4) * 300, 0.001);
  const { markLenPx, offsetPx } = printMarkGeometry(bleedPx);
  assert.ok(offsetPx > bleedPx, 'mark start sits beyond the bleed edge');
  approx(offsetPx - bleedPx, (PRINT_MARK_GAP_MM / 25.4) * 300, 0.001);
  approx(markLenPx, (PRINT_MARK_LEN_MM / 25.4) * 300, 0.001);
});

test('printLayoutInPoints: boxes, slug MediaBox, and Y-flip land marks at corners', () => {
  // Trim 1000×500, bleed 30, len 100, offset 50 at 300dpi (0.24 pt/px).
  // Slug beyond bleed per side: offset+len-bleed = 120px = 28.8pt.
  const layout = printLayoutInPoints(1000, 500, {
    bleedPx: 30,
    markLenPx: 100,
    offsetPx: 50,
    cropMarks: true,
  });
  // MediaBox covers trim + 2*(offset+len) = 1300×800 px → 312×192 pt.
  approxBox(layout.mediaBox, [0, 0, 312, 192]);
  // Trim inset = slug(28.8) + bleed(7.2) = 36pt; size 240×120pt.
  approxBox(layout.trimBox, [36, 36, 276, 156]);
  // Bleed box inset = slug only.
  approxBox(layout.bleedBox, [28.8, 28.8, 283.2, 163.2]);

  assert.equal(layout.segments.length, 8);
  const [tlH, tlV, , , blH, , brH] = layout.segments;
  // Canvas TL (top) must land at HIGH PDF y (bottom-left origin flip):
  // TL horizontal sits exactly on the trim top edge (trimBox y2).
  approx(tlH.y1, layout.trimBox[3]);
  approx(tlH.y2, layout.trimBox[3]);
  assert.ok(tlH.y1 > layout.mediaBox[3] / 2, 'top marks are in the top half');
  // TL mark starts at the MediaBox left edge and ends offset+... 24pt wide.
  approx(tlH.x1, 0);
  approx(tlH.x2, 24);
  // TL vertical sits on the trim left edge (trimBox x1).
  approx(tlV.x1, layout.trimBox[0]);
  approx(tlV.x2, layout.trimBox[0]);
  // BL horizontal sits on the trim bottom edge (low PDF y).
  approx(blH.y1, layout.trimBox[1]);
  assert.ok(blH.y1 < layout.mediaBox[3] / 2, 'bottom marks are in the bottom half');
  approx(brH.x2, layout.mediaBox[2]);
  // Every segment lies inside the MediaBox (slug area is printable space).
  for (const s of layout.segments) {
    assert.ok(s.x1 >= 0 && s.x2 <= layout.mediaBox[2], `x inside MediaBox: ${JSON.stringify(s)}`);
    assert.ok(s.y1 >= 0 && s.y2 <= layout.mediaBox[3], `y inside MediaBox: ${JSON.stringify(s)}`);
  }
});

// Task 14 review fix (round 1): slug exists only to hold crop marks, so
// cropMarks:false must NOT add blank slug margin — MediaBox collapses onto
// the BleedBox and TrimBox is inset by bleed only. (This deliberately
// revises the round-0 expectation that boxes were unchanged.)
test('printLayoutInPoints: cropMarks=false draws no segments and adds no slug margin', () => {
  const opts = { bleedPx: 35, markLenPx: 118, offsetPx: 59 };
  const withMarks = printLayoutInPoints(2480, 3508, { ...opts, cropMarks: true });
  const without = printLayoutInPoints(2480, 3508, { ...opts, cropMarks: false });
  assert.equal(withMarks.segments.length, 8);
  assert.ok(withMarks.slugPt > 0, 'marks on: slug reserves mark space');
  assert.deepEqual(without.segments, []);
  assert.equal(without.slugPt, 0, 'marks off: no slug');
  assert.deepEqual(without.mediaBox, without.bleedBox, 'marks off: MediaBox = BleedBox');
  const bleedPt = (35 * 72) / 300;
  approxBox(without.trimBox, [bleedPt, bleedPt, bleedPt + (2480 * 72) / 300, bleedPt + (3508 * 72) / 300]);
  // Trim size itself is unchanged either way — only the outer margin moves.
  approx(without.trimBox[2] - without.trimBox[0], withMarks.trimBox[2] - withMarks.trimBox[0]);
  approx(without.trimBox[3] - without.trimBox[1], withMarks.trimBox[3] - withMarks.trimBox[1]);
  assert.notDeepEqual(without.mediaBox, withMarks.mediaBox, 'slug margin only present with marks');
});

test('bleedExtensionBands: edge strips + corners tile the bleed ring exactly', () => {
  // Trim 1000×500, bleed 30 → bleed canvas 1060×560, trim at (30,30).
  const bands = bleedExtensionBands(1000, 500, 30);
  assert.deepEqual(bands, [
    { sx: 0, sy: 0, sw: 1, sh: 1, dx: 0, dy: 0, dw: 30, dh: 30 }, // TL corner px
    { sx: 0, sy: 0, sw: 1000, sh: 1, dx: 30, dy: 0, dw: 1000, dh: 30 }, // top edge row
    { sx: 999, sy: 0, sw: 1, sh: 1, dx: 1030, dy: 0, dw: 30, dh: 30 }, // TR corner px
    { sx: 0, sy: 0, sw: 1, sh: 500, dx: 0, dy: 30, dw: 30, dh: 500 }, // left edge col
    { sx: 999, sy: 0, sw: 1, sh: 500, dx: 1030, dy: 30, dw: 30, dh: 500 }, // right edge col
    { sx: 0, sy: 499, sw: 1, sh: 1, dx: 0, dy: 530, dw: 30, dh: 30 }, // BL corner px (bottom row)
    { sx: 0, sy: 499, sw: 1000, sh: 1, dx: 30, dy: 530, dw: 1000, dh: 30 }, // bottom edge row
    { sx: 999, sy: 499, sw: 1, sh: 1, dx: 1030, dy: 530, dw: 30, dh: 30 }, // BR corner px
  ]);
  // Every destination lies inside the bleed canvas and none intrudes into
  // the trim rect interior (the centred trim render draws over boundaries).
  for (const b of bands) {
    assert.ok(b.dx >= 0 && b.dy >= 0 && b.dx + b.dw <= 1060 && b.dy + b.dh <= 560, JSON.stringify(b));
    assert.ok(b.dx + b.dw <= 30 || b.dx >= 1030 || b.dy + b.dh <= 30 || b.dy >= 530, `band outside trim rect: ${JSON.stringify(b)}`);
    assert.ok(b.sx >= 0 && b.sy >= 0 && b.sx + b.sw <= 1000 && b.sy + b.sh <= 500, `source inside trim: ${JSON.stringify(b)}`);
  }
  // Dest areas exactly cover the bleed ring: (W+2b)(H+2b) − WH.
  const area = bands.reduce((a, b) => a + b.dw * b.dh, 0);
  assert.equal(area, 1060 * 560 - 1000 * 500);
  // Corner sources must match their dest corners (Task 14 re-review: a
  // wrong-row BL source passed the generic invariants above). Fixture
  // dims: w=1000, h=500. TL (0,0), TR (w-1,0), BL (0,h-1), BR (w-1,h-1).
  const corner = (dx, dy) => bands.find((b) => b.dx === dx && b.dy === dy && b.sw === 1 && b.sh === 1);
  assert.deepEqual([corner(0, 0).sx, corner(0, 0).sy], [0, 0], 'TL corner sources top-left px');
  assert.deepEqual([corner(1030, 0).sx, corner(1030, 0).sy], [999, 0], 'TR corner sources top-right px');
  assert.deepEqual([corner(0, 530).sx, corner(0, 530).sy], [0, 499], 'BL corner sources bottom-left px');
  assert.deepEqual([corner(1030, 530).sx, corner(1030, 530).sy], [999, 499], 'BR corner sources bottom-right px');
});

test('bleedExtensionBands: zero bleed yields no bands', () => {
  assert.deepEqual(bleedExtensionBands(1000, 500, 0), []);
});

test('printLayoutInPoints: per-page sizes give per-page boxes (mixed deck)', () => {
  const a4 = printLayoutInPoints(2480, 3508, { bleedPx: 35, cropMarks: true, markLenPx: 118, offsetPx: 59 });
  const card = printLayoutInPoints(1050, 600, { bleedPx: 35, cropMarks: true, markLenPx: 118, offsetPx: 59 });
  assert.notDeepEqual(a4.trimBox, card.trimBox);
  approx(a4.trimBox[2] - a4.trimBox[0], (2480 * 72) / 300);
  approx(card.trimBox[2] - card.trimBox[0], (1050 * 72) / 300);
});
