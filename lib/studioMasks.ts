import type { StudioLayer } from './studioTypes';

/**
 * Image-mask presets beyond the original circle/rounded/hexagon set
 * (Task 21a, Wave 5). Polygonal masks are defined once as normalized
 * [x, y] points in 0..1 and shared by every renderer surface — canvas
 * clip, SVG clipPath, empty-slot frame, DOM preview clip-path — so all
 * four agree pixel-for-pixel. Heart/blob/arch are sampled polygons
 * (48/24/15 points), which keeps the SVG/DOM paths identical to canvas.
 */
export type ImageMask = NonNullable<StudioLayer['imageMask']>;

export type NormalizedPoint = readonly [number, number];

export const IMAGE_MASK_OPTIONS: { value: ImageMask; label: string }[] = [
  { value: 'none', label: 'No mask' },
  { value: 'circle', label: 'Circle' },
  { value: 'rounded', label: 'Rounded frame' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'star', label: 'Star' },
  { value: 'heart', label: 'Heart' },
  { value: 'blob', label: 'Blob' },
  { value: 'arch', label: 'Arch' },
];

function starPoints(): NormalizedPoint[] {
  // 5-point star: outer tips on r=0.5, inner vertices on the pentagram
  // inner radius ratio (0.381966 = 1/phi^2), first tip pointing up.
  const inner = 0.5 * 0.381966;
  const points: NormalizedPoint[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 0.5 : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push([0.5 + radius * Math.cos(angle), 0.5 + radius * Math.sin(angle)]);
  }
  return points;
}

function heartPoints(): NormalizedPoint[] {
  // Parametric heart curve sampled at 48 steps, normalized by its own
  // bounding box to the full 0..1 frame.
  const raw: [number, number][] = [];
  for (let i = 0; i < 48; i += 1) {
    const t = (i / 48) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    raw.push([x, y]);
  }
  const xs = raw.map(([x]) => x);
  const ys = raw.map(([, y]) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return raw.map(
    ([x, y]) =>
      [(x - minX) / (maxX - minX), 1 - (y - minY) / (maxY - minY)] as NormalizedPoint
  );
}

function blobPoints(): NormalizedPoint[] {
  // Organic blob: radius modulated by two sine harmonics around center.
  const points: NormalizedPoint[] = [];
  for (let i = 0; i < 24; i += 1) {
    const theta = (i / 24) * Math.PI * 2;
    const radius = 0.42 + 0.05 * Math.sin(3 * theta + 1.3) + 0.025 * Math.sin(5 * theta + 0.7);
    points.push([0.5 + radius * Math.cos(theta), 0.5 + radius * Math.sin(theta)]);
  }
  return points;
}

function archPoints(): NormalizedPoint[] {
  // Semicircle top (center 0.5,0.5, r 0.5) sampled left-to-right over
  // the top, then the flat bottom corners.
  const points: NormalizedPoint[] = [];
  for (let i = 0; i <= 12; i += 1) {
    const phi = Math.PI - (i / 12) * Math.PI;
    points.push([0.5 + 0.5 * Math.cos(phi), 0.5 - 0.5 * Math.sin(phi)]);
  }
  points.push([1, 1], [0, 1]);
  return points;
}

const POLYGON_POINTS: Partial<Record<ImageMask, NormalizedPoint[]>> = {
  triangle: [
    [0.5, 0],
    [1, 1],
    [0, 1],
  ],
  diamond: [
    [0.5, 0],
    [1, 0.5],
    [0.5, 1],
    [0, 0.5],
  ],
  hexagon: [
    [0.25, 0],
    [0.75, 0],
    [1, 0.5],
    [0.75, 1],
    [0.25, 1],
    [0, 0.5],
  ],
  star: starPoints(),
  heart: heartPoints(),
  blob: blobPoints(),
  arch: archPoints(),
};

/** Normalized polygon points for polygonal masks; null for none/circle/rounded. */
export function getImageMaskPolygonPoints(
  mask: ImageMask | undefined
): readonly NormalizedPoint[] | null {
  if (!mask) return null;
  return POLYGON_POINTS[mask] ?? null;
}

const pct = (value: number) => `${Math.round(value * 1000) / 10}%`;

/**
 * CSS `clip-path` for DOM previews (StageCanvas, CanvasFooter,
 * StudioSideDrawers). Circle keeps its exact previous value; rounded
 * returns undefined (handled by border-radius at call sites).
 */
export function getImageMaskCssClipPath(mask: ImageMask | undefined): string | undefined {
  if (mask === 'circle') return 'circle(50% at 50% 50%)';
  const points = getImageMaskPolygonPoints(mask);
  if (!points) return undefined;
  return `polygon(${points.map(([x, y]) => `${pct(x)} ${pct(y)}`).join(', ')})`;
}
