export type BoxHandleDir = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

export interface RotatedResizeInput {
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  canvasW: number;
  canvasH: number;
  rotationDeg: number;
  handle: BoxHandleDir;
  dxPx: number;
  dyPx: number;
  aspectLocked: boolean;
  minSize?: number;
}

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes a new normalized bounding box while resizing a potentially rotated
 * box, keeping the opposite corner/edge anchored in world space.
 */
export function computeRotatedBoxResize(input: RotatedResizeInput): BoxRect {
  const {
    boxX,
    boxY,
    boxW,
    boxH,
    canvasW,
    canvasH,
    rotationDeg,
    handle,
    dxPx,
    dyPx,
    aspectLocked,
    minSize = 0.025,
  } = input;

  const safeCanvasW = Math.max(1, canvasW);
  const safeCanvasH = Math.max(1, canvasH);
  const minWpx = minSize * safeCanvasW;
  const minHpx = minSize * safeCanvasH;

  const origWpx = Math.max(1, boxW * safeCanvasW);
  const origHpx = Math.max(1, boxH * safeCanvasH);
  const origCxPx = (boxX + boxW / 2) * safeCanvasW;
  const origCyPx = (boxY + boxH / 2) * safeCanvasH;

  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Project screen delta into box-local coordinates
  const localDx = dxPx * cos + dyPx * sin;
  const localDy = -dxPx * sin + dyPx * cos;

  let left = -origWpx / 2;
  let right = origWpx / 2;
  let top = -origHpx / 2;
  let bottom = origHpx / 2;

  if (handle.includes('e')) right = Math.max(left + minWpx, right + localDx);
  if (handle.includes('w')) left = Math.min(right - minWpx, left + localDx);
  if (handle.includes('s')) bottom = Math.max(top + minHpx, bottom + localDy);
  if (handle.includes('n')) top = Math.min(bottom - minHpx, top + localDy);

  let newWpx = right - left;
  let newHpx = bottom - top;

  if (aspectLocked && handle.length === 2) {
    const ratio = origWpx / Math.max(1, origHpx);
    const targetHpx = Math.max(minHpx, newWpx / Math.max(0.01, ratio));
    if (handle.includes('n')) {
      top = bottom - targetHpx;
    } else {
      bottom = top + targetHpx;
    }
    newHpx = bottom - top;
  }

  const localCxOffset = (left + right) / 2;
  const localCyOffset = (top + bottom) / 2;

  // Rotate local center offset back into world space
  const nextCxPx = origCxPx + localCxOffset * cos - localCyOffset * sin;
  const nextCyPx = origCyPx + localCxOffset * sin + localCyOffset * cos;

  const nextW = newWpx / safeCanvasW;
  const nextH = newHpx / safeCanvasH;
  const nextX = (nextCxPx - newWpx / 2) / safeCanvasW;
  const nextY = (nextCyPx - newHpx / 2) / safeCanvasH;

  return { x: nextX, y: nextY, w: nextW, h: nextH };
}

/**
 * Rotates a layer around a shared group center in pixel space, returning the
 * updated normalized top-left coordinates and rotation.
 */
export function rotateLayerAroundGroupCenter(options: {
  layerX: number;
  layerY: number;
  layerW: number;
  layerH: number;
  layerRotation: number;
  groupCenterX: number;
  groupCenterY: number;
  deltaDeg: number;
  canvasW: number;
  canvasH: number;
}): { x: number; y: number; rotation: number } {
  const safeW = Math.max(1, options.canvasW);
  const safeH = Math.max(1, options.canvasH);
  const cxPx = (options.layerX + options.layerW / 2) * safeW;
  const cyPx = (options.layerY + options.layerH / 2) * safeH;
  const gCxPx = options.groupCenterX * safeW;
  const gCyPx = options.groupCenterY * safeH;

  const rad = (options.deltaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rx = cxPx - gCxPx;
  const ry = cyPx - gCyPx;
  const nextCxPx = gCxPx + rx * cos - ry * sin;
  const nextCyPx = gCyPx + rx * sin + ry * cos;

  return {
    x: nextCxPx / safeW - options.layerW / 2,
    y: nextCyPx / safeH - options.layerH / 2,
    rotation: options.layerRotation + options.deltaDeg,
  };
}

/**
 * Computes normalized layers intersecting a marquee rectangle.
 */
export function getIntersectingLayerIds<
  T extends { id: string; x: number; y: number; w: number; h: number; visible?: boolean; locked?: boolean }
>(layers: T[], marquee: BoxRect): string[] {
  const mx1 = Math.min(marquee.x, marquee.x + marquee.w);
  const my1 = Math.min(marquee.y, marquee.y + marquee.h);
  const mx2 = Math.max(marquee.x, marquee.x + marquee.w);
  const my2 = Math.max(marquee.y, marquee.y + marquee.h);

  return layers
    .filter((layer) => {
      if (layer.visible === false) return false;
      const lx1 = layer.x;
      const ly1 = layer.y;
      const lx2 = layer.x + layer.w;
      const ly2 = layer.y + layer.h;
      return lx1 < mx2 && lx2 > mx1 && ly1 < my2 && ly2 > my1;
    })
    .map((layer) => layer.id);
}

/**
 * Calculates optimal canvas height to fit all layers in Auto-Doc mode (or Fit-to-Content),
 * and returns a vertical scale factor (`oldHeight / nextHeight`) so existing layers keep
 * their exact pixel position and height.
 */
export function computeFitCanvasHeight(
  layers: { y: number; h: number; visible?: boolean }[],
  currentHeight: number,
  options?: { minHeight?: number; maxHeight?: number; bottomPaddingPx?: number }
): { nextHeight: number; yScale: number } {
  const minH = options?.minHeight ?? 600;
  const maxH = options?.maxHeight ?? 8192;
  const padPx = options?.bottomPaddingPx ?? 120;

  let maxBottomPx = 0;
  for (const layer of layers) {
    if (layer.visible === false) continue;
    const bottomPx = (layer.y + layer.h) * currentHeight;
    if (bottomPx > maxBottomPx) maxBottomPx = bottomPx;
  }

  const target = Math.max(minH, Math.min(maxH, Math.round(maxBottomPx + padPx)));
  return {
    nextHeight: target,
    yScale: currentHeight / Math.max(1, target),
  };
}
