/**
 * Pure layout helpers for the AI Tools showcase orbit. No React or DOM access
 * so the math can be tested directly in Node.
 */

export interface ShowcasePath {
  points: Array<{ x: number; y: number; len: number }>;
  length: number;
}

export interface OrbitSlotInput {
  index: number;
  count: number;
  phase: number;
  rx: number;
  ry: number;
  centerX: number;
  centerY: number;
}

export interface OrbitSlot {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  depth: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Sample a superellipse (exponent 4) by arc length so cards placed at equal
 * fractions of the path are evenly spaced around the ring.
 */
export function buildShowcasePath(rx: number, ry: number, samples = 720): ShowcasePath {
  const points: Array<{ x: number; y: number; len: number }> = [];
  let length = 0;
  for (let i = 0; i <= samples; i++) {
    const angle = (i / samples) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = Math.sign(c) * Math.sqrt(Math.abs(c)) * rx;
    const y = Math.sign(s) * Math.sqrt(Math.abs(s)) * ry;
    if (i > 0) {
      const prev = points[i - 1];
      length += Math.hypot(x - prev.x, y - prev.y);
    }
    points.push({ x, y, len: length });
  }
  return { points, length };
}

/** Point at normalized arc-length position `u` (wraps around the closed path). */
export function pointOnShowcasePath(path: ShowcasePath, u: number): { x: number; y: number } {
  const wrapped = ((u % 1) + 1) % 1;
  const target = wrapped * path.length;
  const points = path.points;

  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].len <= target) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  const span = Math.max(1e-9, b.len - a.len);
  const k = clamp((target - a.len) / span, 0, 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

/** Target position, scale, opacity and depth for a card on the orbit ring. */
export function orbitSlot({
  index,
  count,
  phase,
  rx,
  ry,
  centerX,
  centerY,
}: OrbitSlotInput): OrbitSlot {
  const safeCount = Math.max(1, count);
  const u = phase / (Math.PI * 2) + index / safeCount;
  // Reuse a cached path per radius pair; path construction is cheap relative to
  // per-frame use but caching avoids rebuilding on every animation frame.
  const path = cachedPath(rx, ry);
  const point = pointOnShowcasePath(path, u);
  const depth = ry === 0 ? 0 : clamp(point.y / ry, -1, 1);
  const spread = (depth + 1) / 2;
  return {
    x: centerX + point.x,
    y: centerY + point.y,
    scale: 0.82 + 0.18 * spread,
    opacity: 0.88 + 0.12 * spread,
    depth,
  };
}

let cached: { key: string; path: ShowcasePath } | null = null;

function cachedPath(rx: number, ry: number): ShowcasePath {
  const key = `${rx}:${ry}`;
  if (!cached || cached.key !== key) {
    cached = { key, path: buildShowcasePath(rx, ry) };
  }
  return cached.path;
}
