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
  { value: 'squircle', label: 'Squircle' },
  { value: 'oval', label: 'Oval Portrait' },
  { value: 'ticket', label: 'Ticket Stub' },
  { value: 'stamp', label: 'Postage Stamp' },
  { value: 'seal', label: 'Scallop Seal' },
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

function squirclePoints(): NormalizedPoint[] {
  const points: NormalizedPoint[] = [];
  const exp = 0.55;
  for (let i = 0; i < 40; i += 1) {
    const t = (i / 40) * Math.PI * 2;
    const cx = Math.cos(t);
    const sy = Math.sin(t);
    const x = 0.5 + 0.5 * Math.sign(cx) * Math.pow(Math.abs(cx), exp);
    const y = 0.5 + 0.5 * Math.sign(sy) * Math.pow(Math.abs(sy), exp);
    points.push([x, y]);
  }
  return points;
}

function ovalPoints(): NormalizedPoint[] {
  const points: NormalizedPoint[] = [];
  for (let i = 0; i < 40; i += 1) {
    const t = (i / 40) * Math.PI * 2;
    points.push([0.5 + 0.42 * Math.cos(t), 0.5 + 0.5 * Math.sin(t)]);
  }
  return points;
}

function ticketPoints(): NormalizedPoint[] {
  const pts: NormalizedPoint[] = [[0.06, 0], [0.94, 0], [1, 0.06], [1, 0.36]];
  const r = 0.12;
  for (let i = 0; i <= 8; i += 1) {
    const a = -Math.PI / 2 - (i / 8) * Math.PI;
    pts.push([1 + r * Math.cos(a), 0.5 + r * Math.sin(a)]);
  }
  pts.push([1, 0.94], [0.94, 1], [0.06, 1], [0, 0.94], [0, 0.64]);
  for (let i = 0; i <= 8; i += 1) {
    const a = Math.PI / 2 - (i / 8) * Math.PI;
    pts.push([0 + r * Math.cos(a), 0.5 + r * Math.sin(a)]);
  }
  pts.push([0, 0.06]);
  return pts;
}

function stampPoints(): NormalizedPoint[] {
  const pts: NormalizedPoint[] = [];
  const steps = 6;
  const r = 0.045;
  for (let i = 0; i < steps; i += 1) {
    const x = (i + 0.5) / steps;
    pts.push([x - r, 0], [x, r * 1.15], [x + r, 0]);
  }
  for (let i = 0; i < steps; i += 1) {
    const y = (i + 0.5) / steps;
    pts.push([1, y - r], [1 - r * 1.15, y], [1, y + r]);
  }
  for (let i = steps - 1; i >= 0; i -= 1) {
    const x = (i + 0.5) / steps;
    pts.push([x + r, 1], [x, 1 - r * 1.15], [x - r, 1]);
  }
  for (let i = steps - 1; i >= 0; i -= 1) {
    const y = (i + 0.5) / steps;
    pts.push([0, y + r], [r * 1.15, y], [0, y - r]);
  }
  return pts;
}

function sealPoints(): NormalizedPoint[] {
  const pts: NormalizedPoint[] = [];
  const teeth = 18;
  for (let i = 0; i < teeth * 2; i += 1) {
    const radius = i % 2 === 0 ? 0.5 : 0.43;
    const angle = (i / (teeth * 2)) * Math.PI * 2;
    pts.push([0.5 + radius * Math.cos(angle), 0.5 + radius * Math.sin(angle)]);
  }
  return pts;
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
  squircle: squirclePoints(),
  oval: ovalPoints(),
  ticket: ticketPoints(),
  stamp: stampPoints(),
  seal: sealPoints(),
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
