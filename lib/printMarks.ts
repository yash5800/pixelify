// Print geometry for the browser PDF export (Task 14, Wave 3): crop-mark
// segments and PDF TrimBox/BleedBox math. Pure functions, no DOM — the
// renderer (lib/studioRenderer.ts) consumes them and strokes the marks.
//
// Coordinate systems
// - Page px (canvas): origin top-left, x right, y down. A trim page of
//   W×H px sits inside the bleed-inclusive canvas at (bleedPx, bleedPx).
// - PDF points: origin bottom-left of the MediaBox, x right, y up.
//   1pt = 1/72in, so pt = px * 72 / dpi. The renderer flips canvas Y.
//
// Working DPI (defined here, used by every print export): 300 dpi is the
// constant working DPI. Page px dims come from the size presets, which are
// authored at print scale (e.g. the A4 preset 2480×3508 px is 210×297mm at
// 300dpi), so a print PDF's physical trim size is px/300 inches. A page
// authored at a non-300dpi preset (e.g. 1080px wide) therefore prints at
// 3.6in wide by definition — the same rule jsPDF-style px→pt conversion at a
// stated DPI uses. Bleed is defined in millimetres at this DPI, so it is
// physically 3mm for every page regardless of preset size.
//
// Slugs: crop marks sit beyond the bleed edge (offset = bleed + gap), so
// they fall outside the BleedBox. With marks on, printLayoutInPoints extends
// the MediaBox by the slug (per-side offset+len-bleed) so marks are inside
// printable page space, BleedBox/TrimBox inset within it — the standard
// prepress layout. With marks off there is no slug: MediaBox = BleedBox.
// pdfTrimBox itself is stated relative to the bleed-box corner (MediaBox =
// bleed box) per the Task 14 interface; the layout helper shifts those boxes
// into MediaBox coords.
//
// RGB only: the page image stays /DeviceRGB and the marks are stroked in
// DeviceRGB black. No CMYK path exists anywhere in this module.

export const PRINT_DPI = 300;
export const PRINT_BLEED_MM = 3;
/** Gap between the bleed edge and the start of each crop mark. */
export const PRINT_MARK_GAP_MM = 2;
/** Length of each crop-mark segment. */
export const PRINT_MARK_LEN_MM = 10;

export interface PrintSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type PdfBox = [number, number, number, number];

/** Millimetres → pixels at a given DPI. */
export function mmToPx(mm: number, dpi: number = PRINT_DPI): number {
  return (mm / 25.4) * dpi;
}

/** Pixels → PDF points (1pt = 1/72in) at a given DPI. */
export function pxToPt(px: number, dpi: number = PRINT_DPI): number {
  return (px * 72) / dpi;
}

/** Default bleed width in px: 3mm at the working DPI. */
export function printBleedPx(dpi: number = PRINT_DPI): number {
  return mmToPx(PRINT_BLEED_MM, dpi);
}

/**
 * Default crop-mark geometry for a bleed width: marks start beyond the
 * bleed edge (offset = bleed + 2mm gap) and run PRINT_MARK_LEN_MM long.
 */
export function printMarkGeometry(
  bleedPx: number,
  dpi: number = PRINT_DPI,
): { markLenPx: number; offsetPx: number } {
  return {
    markLenPx: mmToPx(PRINT_MARK_LEN_MM, dpi),
    offsetPx: Math.max(0, bleedPx) + mmToPx(PRINT_MARK_GAP_MM, dpi),
  };
}

/**
 * The 8 crop-mark segments (2 per corner) in bleed-inclusive canvas px
 * coordinates (origin top-left of the bleed canvas; the trim rect is inset
 * by bleedPx). `offsetPx` is measured from the trim corner outward, so with
 * the default profile (offset > bleedPx) marks start beyond the bleed edge
 * and extend `markLenPx` further. Coordinates may be negative (marks left
 * of / above the bleed canvas) — callers translate into page space.
 * Order: TL-h, TL-v, TR-h, TR-v, BL-h, BL-v, BR-h, BR-v.
 */
export function cropMarkSegments(
  page: { width: number; height: number },
  bleedPx: number,
  markLenPx: number,
  offsetPx: number,
): PrintSegment[] {
  const b = Math.max(0, bleedPx);
  const len = Math.max(0, markLenPx);
  const off = Math.max(0, offsetPx);
  const left = b;
  const top = b;
  const right = page.width + b;
  const bottom = page.height + b;
  return [
    { x1: left - off - len, y1: top, x2: left - off, y2: top },
    { x1: left, y1: top - off - len, x2: left, y2: top - off },
    { x1: right + off, y1: top, x2: right + off + len, y2: top },
    { x1: right, y1: top - off - len, x2: right, y2: top - off },
    { x1: left - off - len, y1: bottom, x2: left - off, y2: bottom },
    { x1: left, y1: bottom + off, x2: left, y2: bottom + off + len },
    { x1: right + off, y1: bottom, x2: right + off + len, y2: bottom },
    { x1: right, y1: bottom + off, x2: right, y2: bottom + off + len },
  ];
}

/**
 * TrimBox and BleedBox in PDF points for a trim page of widthPx×heightPx
 * with bleedPx of bleed, stated relative to the bleed-box corner (i.e.
 * assuming MediaBox = bleed box). The bleed box is [0,0,W+2b,H+2b]; the
 * trim box is inset by the bleed width on every side.
 */
export function pdfTrimBox(
  widthPx: number,
  heightPx: number,
  bleedPx: number,
  dpi: number = 300,
): { trim: PdfBox; bleed: PdfBox } {
  const bleedPt = pxToPt(Math.max(0, bleedPx), dpi);
  const trimWpt = pxToPt(Math.max(0, widthPx), dpi);
  const trimHpt = pxToPt(Math.max(0, heightPx), dpi);
  return {
    trim: [bleedPt, bleedPt, bleedPt + trimWpt, bleedPt + trimHpt],
    bleed: [0, 0, trimWpt + 2 * bleedPt, trimHpt + 2 * bleedPt],
  };
}

export interface PrintLayout {
  /** Slug-inclusive page box; marks lie inside it. */
  mediaBox: PdfBox;
  trimBox: PdfBox;
  bleedBox: PdfBox;
  /** Crop-mark segments in PDF points (bottom-left origin); [] when off. */
  segments: PrintSegment[];
  /** Slug margin per side in points (mediaBox inset of bleedBox). */
  slugPt: number;
}

export interface BleedExtensionBand {
  /** Source rect in the trim canvas (px). */
  sx: number; sy: number; sw: number; sh: number;
  /** Destination rect in the bleed canvas (px). */
  dx: number; dy: number; dw: number; dh: number;
}

/**
 * Edge-extension bands that grow a W×H trim raster into its
 * (W+2b)×(H+2b) bleed canvas (Task 14 review fix): the four 1px edge
 * strips and four corner pixels of the trim image are stretched outward
 * into the bleed ring, so artwork and gradients continue edge-to-edge
 * with no fringe or seam; the trim render itself then draws centred at
 * (bleedPx, bleedPx) on top. Pure geometry — the renderer performs the
 * drawImage calls. Zero bleed yields no bands.
 */
export function bleedExtensionBands(
  widthPx: number,
  heightPx: number,
  bleedPx: number,
): BleedExtensionBand[] {
  const b = Math.max(0, Math.round(bleedPx));
  const w = Math.max(1, Math.round(widthPx));
  const h = Math.max(1, Math.round(heightPx));
  if (b === 0) return [];
  return [
    { sx: 0, sy: 0, sw: 1, sh: 1, dx: 0, dy: 0, dw: b, dh: b },
    { sx: 0, sy: 0, sw: w, sh: 1, dx: b, dy: 0, dw: w, dh: b },
    { sx: w - 1, sy: 0, sw: 1, sh: 1, dx: b + w, dy: 0, dw: b, dh: b },
    { sx: 0, sy: 0, sw: 1, sh: h, dx: 0, dy: b, dw: b, dh: h },
    { sx: w - 1, sy: 0, sw: 1, sh: h, dx: b + w, dy: b, dw: b, dh: h },
    { sx: 0, sy: h - 1, sw: 1, sh: 1, dx: 0, dy: b + h, dw: b, dh: b },
    { sx: 0, sy: h - 1, sw: w, sh: 1, dx: b, dy: b + h, dw: w, dh: b },
    { sx: w - 1, sy: h - 1, sw: 1, sh: 1, dx: b + w, dy: b + h, dw: b, dh: b },
  ];
}

/**
 * Full print-page layout in PDF points: pdfTrimBox shifted by the slug so
 * the MediaBox covers bleed + marks, plus the crop-mark segments converted
 * from bleed-inclusive canvas px with the Y-flip applied (top canvas marks
 * land at high PDF y). The slug exists only to hold the marks, so
 * `cropMarks: false` adds NO slug margin — MediaBox collapses onto the
 * BleedBox (Task 14 review fix).
 */
export function printLayoutInPoints(
  widthPx: number,
  heightPx: number,
  options: {
    bleedPx: number;
    markLenPx?: number;
    offsetPx?: number;
    cropMarks?: boolean;
    dpi?: number;
  },
): PrintLayout {
  const dpi = options.dpi ?? PRINT_DPI;
  const bleedPx = Math.max(0, options.bleedPx);
  const defaults = printMarkGeometry(bleedPx, dpi);
  const markLenPx = options.markLenPx ?? defaults.markLenPx;
  const offsetPx = options.offsetPx ?? defaults.offsetPx;
  const slugPx = options.cropMarks ? Math.max(0, offsetPx + markLenPx - bleedPx) : 0;
  const slugPt = pxToPt(slugPx, dpi);

  const { trim, bleed } = pdfTrimBox(widthPx, heightPx, bleedPx, dpi);
  const shift = (box: PdfBox): PdfBox => [
    box[0] + slugPt,
    box[1] + slugPt,
    box[2] + slugPt,
    box[3] + slugPt,
  ];
  const mediaBox: PdfBox = [0, 0, bleed[2] + 2 * slugPt, bleed[3] + 2 * slugPt];
  const mediaHpt = mediaBox[3];

  const segments: PrintSegment[] = options.cropMarks
    ? cropMarkSegments({ width: widthPx, height: heightPx }, bleedPx, markLenPx, offsetPx).map(
        (s) => ({
          x1: pxToPt(s.x1 + slugPx, dpi),
          y1: mediaHpt - pxToPt(s.y1 + slugPx, dpi),
          x2: pxToPt(s.x2 + slugPx, dpi),
          y2: mediaHpt - pxToPt(s.y2 + slugPx, dpi),
        }),
      )
    : [];

  return { mediaBox, trimBox: shift(trim), bleedBox: shift(bleed), segments, slugPt };
}
