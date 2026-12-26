/**
 * Projective 3D perspective mesh warp for Canvas2D export & SVG raster embedding.
 * Matches CSS `perspective(900px) rotateX(tiltY deg) rotateY(tiltX deg)`
 * visually across PNG, JPEG, WebP, PDF, and SVG exports without requiring WebGL.
 */

export interface Point2D {
  x: number;
  y: number;
}

export function projectPerspectivePoint(
  u: number,
  v: number,
  w: number,
  h: number,
  tiltXDeg: number,
  tiltYDeg: number,
  perspectivePx = 900
): Point2D {
  const x0 = (u - 0.5) * w;
  const y0 = (v - 0.5) * h;

  const rx = (tiltYDeg * Math.PI) / 180; // CSS rotateX tilts vertically
  const ry = (tiltXDeg * Math.PI) / 180; // CSS rotateY tilts horizontally

  // Rotate around X axis
  const y1 = y0 * Math.cos(rx);
  const z1 = y0 * Math.sin(rx);

  // Rotate around Y axis
  const x2 = x0 * Math.cos(ry) + z1 * Math.sin(ry);
  const z2 = -x0 * Math.sin(ry) + z1 * Math.cos(ry);

  const scale = perspectivePx / Math.max(120, perspectivePx - z2);
  return {
    x: w / 2 + x2 * scale,
    y: h / 2 + y1 * scale,
  };
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const denom = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1);
  if (Math.abs(denom) < 1e-6) return;

  // Overlap each triangle clip by ~1px beyond its edges. Adjacent triangles
  // share exact destination edges, so the overlap is visually identical while
  // covering the antialiased hairline seams the non-overlapping mesh left
  // across tilted artwork in raster/SVG/PDF exports.
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const expand = (px: number, py: number): [number, number] => {
    const vx = px - cx;
    const vy = py - cy;
    const len = Math.hypot(vx, vy) || 1;
    const k = (len + 1.25) / len;
    return [cx + vx * k, cy + vy * k];
  };
  const [ox0, oy0] = expand(dx0, dy0);
  const [ox1, oy1] = expand(dx1, dy1);
  const [ox2, oy2] = expand(dx2, dy2);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.beginPath();
  ctx.moveTo(ox0, oy0);
  ctx.lineTo(ox1, oy1);
  ctx.lineTo(ox2, oy2);
  ctx.closePath();
  ctx.clip();

  const a = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) / denom;
  const b = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) / denom;
  const c = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) / denom;
  const d = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) / denom;
  const e =
    (dx0 * (sx1 * sy2 - sx2 * sy1) +
      dx1 * (sx2 * sy0 - sx0 * sy2) +
      dx2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;
  const f =
    (dy0 * (sx1 * sy2 - sx2 * sy1) +
      dy1 * (sx2 * sy0 - sx0 * sy2) +
      dy2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

export function renderPerspectiveWarpedCanvas(
  source: HTMLCanvasElement,
  tiltXDeg: number,
  tiltYDeg: number,
  subdivisions = 20
): { canvas: HTMLCanvasElement; padX: number; padY: number } {
  const w = source.width;
  const h = source.height;

  const pts: Point2D[][] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let iy = 0; iy <= subdivisions; iy += 1) {
    const row: Point2D[] = [];
    const v = iy / subdivisions;
    for (let ix = 0; ix <= subdivisions; ix += 1) {
      const u = ix / subdivisions;
      const p = projectPerspectivePoint(u, v, w, h, tiltXDeg, tiltYDeg);
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      row.push(p);
    }
    pts.push(row);
  }

  const outW = Math.max(w, Math.ceil(maxX - minX) + 4);
  const outH = Math.max(h, Math.ceil(maxY - minY) + 4);
  const offsetX = (outW - (maxX + minX)) / 2;
  const offsetY = (outH - (maxY + minY)) / 2;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d');
  if (!ctx) return { canvas: source, padX: 0, padY: 0 };

  for (let iy = 0; iy < subdivisions; iy += 1) {
    for (let ix = 0; ix < subdivisions; ix += 1) {
      const sx0 = (ix / subdivisions) * w;
      const sy0 = (iy / subdivisions) * h;
      const sx1 = ((ix + 1) / subdivisions) * w;
      const sy1 = ((iy + 1) / subdivisions) * h;

      const p00 = pts[iy][ix];
      const p10 = pts[iy][ix + 1];
      const p01 = pts[iy + 1][ix];
      const p11 = pts[iy + 1][ix + 1];

      drawTexturedTriangle(
        ctx,
        source,
        sx0,
        sy0,
        sx1,
        sy0,
        sx1,
        sy1,
        p00.x + offsetX,
        p00.y + offsetY,
        p10.x + offsetX,
        p10.y + offsetY,
        p11.x + offsetX,
        p11.y + offsetY
      );
      drawTexturedTriangle(
        ctx,
        source,
        sx0,
        sy0,
        sx1,
        sy1,
        sx0,
        sy1,
        p00.x + offsetX,
        p00.y + offsetY,
        p11.x + offsetX,
        p11.y + offsetY,
        p01.x + offsetX,
        p01.y + offsetY
      );
    }
  }

  return {
    canvas: out,
    padX: (outW - w) / 2,
    padY: (outH - h) / 2,
  };
}

// ── True 4-Corner Projective Homography for Photo-Backed Mockups ─────────────

function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    if (Math.abs(M[pivot][col]) < 1e-10) return null;
    if (pivot !== col) {
      const tmp = M[col];
      M[col] = M[pivot];
      M[pivot] = tmp;
    }
    const diag = M[col][col];
    for (let j = col; j <= n; j += 1) M[col][j] /= diag;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j += 1) M[row][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

/**
 * Solves the 3×3 row-major projective homography H mapping
 * source rectangle (0,0)..(srcW,srcH) onto destination quad [TL, TR, BR, BL]
 * (normalized 0..1 coordinates scaled by dstW, dstH).
 */
export function computeHomographyMatrix(
  quad: [Point2D, Point2D, Point2D, Point2D],
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): number[] {
  const src: Point2D[] = [
    { x: 0, y: 0 },
    { x: srcW, y: 0 },
    { x: srcW, y: srcH },
    { x: 0, y: srcH },
  ];
  const dst: Point2D[] = quad.map((p) => ({ x: p.x * dstW, y: p.y * dstH }));

  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const solved = solveLinear8(A, b);
  if (!solved) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  return [
    solved[0], solved[1], solved[2],
    solved[3], solved[4], solved[5],
    solved[6], solved[7], 1,
  ];
}

/** Projects a source-space point (x, y) through a 3×3 row-major homography H. */
export function projectHomographyPoint(h: number[], x: number, y: number): Point2D {
  const denom = h[6] * x + h[7] * y + h[8];
  if (Math.abs(denom) < 1e-10) return { x, y };
  return {
    x: (h[0] * x + h[1] * y + h[2]) / denom,
    y: (h[3] * x + h[4] * y + h[5]) / denom,
  };
}

/** Converts a 3×3 row-major 2D homography to a CSS column-major matrix3d(...) string. */
export function homographyToCssMatrix3d(h: number[]): string {
  const [a, b, c, d, e, f, g, i, j] = h;
  const cols = [
    a, d, 0, g,
    b, e, 0, i,
    0, 0, 1, 0,
    c, f, 0, j,
  ];
  return `matrix3d(${cols.map((v) => v.toFixed(6)).join(',')})`;
}

/**
 * Warps a source image/canvas onto an arbitrary 4-corner normalized quad
 * inside an output canvas of size (dstW, dstH) using a subdivided affine mesh.
 */
export function renderQuadWarpedCanvas(
  source: HTMLCanvasElement,
  quad: [Point2D, Point2D, Point2D, Point2D],
  dstW: number,
  dstH: number,
  subdivisions = 16
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(dstW));
  out.height = Math.max(1, Math.round(dstH));
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  const sw = source.width;
  const sh = source.height;
  const h = computeHomographyMatrix(quad, sw, sh, out.width, out.height);

  const pts: Point2D[][] = [];
  for (let iy = 0; iy <= subdivisions; iy += 1) {
    const row: Point2D[] = [];
    const sy = (iy / subdivisions) * sh;
    for (let ix = 0; ix <= subdivisions; ix += 1) {
      const sx = (ix / subdivisions) * sw;
      row.push(projectHomographyPoint(h, sx, sy));
    }
    pts.push(row);
  }

  for (let iy = 0; iy < subdivisions; iy += 1) {
    for (let ix = 0; ix < subdivisions; ix += 1) {
      const sx0 = (ix / subdivisions) * sw;
      const sy0 = (iy / subdivisions) * sh;
      const sx1 = ((ix + 1) / subdivisions) * sw;
      const sy1 = ((iy + 1) / subdivisions) * sh;

      const p00 = pts[iy][ix];
      const p10 = pts[iy][ix + 1];
      const p01 = pts[iy + 1][ix];
      const p11 = pts[iy + 1][ix + 1];

      drawTexturedTriangle(ctx, source, sx0, sy0, sx1, sy0, sx1, sy1, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y);
      drawTexturedTriangle(ctx, source, sx0, sy0, sx1, sy1, sx0, sy1, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y);
    }
  }

  return out;
}
