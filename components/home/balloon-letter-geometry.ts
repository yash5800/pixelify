import * as THREE from 'three';
import { BALLOON_LETTERS, type BalloonLetterDefinition } from './balloon-letter-data';

/**
 * Procedural inflated balloon letters for the home-page playground.
 *
 * Each glyph starts as a 2D signed-distance-field built from rounded boxes and
 * capsules. The 2D field is inflated into a puffed 3D field and meshed with a
 * compact surface-nets pass, so no font files, network loaders, or external
 * models are needed. Colours are copied verbatim from the site logo.
 */

const GLYPH_HALF_HEIGHT = 1.5;

/** Puff profile: d3 = d2 + K * |z|^P. At the stroke core this gives ~0.56 depth half-extent. */
const PUFF_P = 2.2;
const PUFF_K = 0.39 / Math.pow(0.56, PUFF_P);

type Sdf2 = (x: number, y: number) => number;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function sdRoundedBox(
  x: number,
  y: number,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  r: number
) {
  const qx = Math.abs(x - cx) - (hx - r);
  const qy = Math.abs(y - cy) - (hy - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdCapsule(
  x: number,
  y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number
) {
  const pax = x - ax;
  const pay = y - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

function smin(a: number, b: number, k: number) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
}

function unionAll(parts: Sdf2[], k = 0.07): Sdf2 {
  return (x, y) => {
    let d = parts[0](x, y);
    for (let i = 1; i < parts.length; i += 1) d = smin(d, parts[i](x, y), k);
    return d;
  };
}

/** Bold, rounded bubble-capital glyphs centred at (0, 0) with y up. */
function glyphSdf(char: string): Sdf2 {
  switch (char) {
    case 'P': {
      const stem = (x: number, y: number) => sdRoundedBox(x, y, -0.66, 0, 0.42, 1.5, 0.38);
      const top = (x: number, y: number) => sdRoundedBox(x, y, -0.02, 1.1, 0.82, 0.4, 0.38);
      const middle = (x: number, y: number) => sdRoundedBox(x, y, -0.08, -0.06, 0.76, 0.36, 0.35);
      const bowl = (x: number, y: number) => sdRoundedBox(x, y, 0.58, 0.55, 0.42, 0.95, 0.4);
      return unionAll([stem, top, middle, bowl], 0.05);
    }
    case 'I': {
      const stem = (x: number, y: number) => sdRoundedBox(x, y, 0, 0, 0.42, 1.5, 0.38);
      return stem;
    }
    case 'X': {
      const a = (x: number, y: number) => sdCapsule(x, y, -0.68, -1.12, 0.68, 1.12, 0.4);
      const b = (x: number, y: number) => sdCapsule(x, y, 0.68, -1.12, -0.68, 1.12, 0.4);
      return unionAll([a, b], 0.12);
    }
    case 'E': {
      const stem = (x: number, y: number) => sdRoundedBox(x, y, -0.62, 0, 0.4, 1.5, 0.38);
      const top = (x: number, y: number) => sdRoundedBox(x, y, -0.03, 1.1, 0.82, 0.4, 0.38);
      const middle = (x: number, y: number) => sdRoundedBox(x, y, -0.13, 0.02, 0.7, 0.36, 0.35);
      const bottom = (x: number, y: number) => sdRoundedBox(x, y, -0.03, -1.1, 0.82, 0.4, 0.38);
      return unionAll([stem, top, middle, bottom], 0.07);
    }
    case 'L': {
      const stem = (x: number, y: number) => sdRoundedBox(x, y, -0.58, 0, 0.41, 1.5, 0.38);
      const bottom = (x: number, y: number) => sdRoundedBox(x, y, -0.02, -1.1, 0.8, 0.4, 0.38);
      return unionAll([stem, bottom], 0.08);
    }
    case 'F': {
      const stem = (x: number, y: number) => sdRoundedBox(x, y, -0.62, 0, 0.4, 1.5, 0.38);
      const top = (x: number, y: number) => sdRoundedBox(x, y, -0.03, 1.1, 0.82, 0.4, 0.38);
      const middle = (x: number, y: number) => sdRoundedBox(x, y, -0.08, 0.18, 0.76, 0.36, 0.35);
      return unionAll([stem, top, middle], 0.07);
    }
    case 'Y': {
      const left = (x: number, y: number) => sdCapsule(x, y, -0.68, 1.12, 0, 0.02, 0.4);
      const right = (x: number, y: number) => sdCapsule(x, y, 0.68, 1.12, 0, 0.02, 0.4);
      const stem = (x: number, y: number) => sdCapsule(x, y, 0, 0.12, 0, -1.12, 0.4);
      return unionAll([left, right, stem], 0.1);
    }
    default:
      return (x, y) => sdRoundedBox(x, y, 0, 0, 1.0, 1.5, 0.4);
  }
}

export function letterD2(index: number, x: number, y: number) {
  return glyphSdf(BALLOON_LETTERS[index].char)(x, y);
}

function letterD3(d2: Sdf2, x: number, y: number, z: number) {
  return d2(x, y) + PUFF_K * Math.pow(Math.abs(z), PUFF_P);
}

interface SurfaceNetResult {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

/**
 * Minimal surface-nets mesher over a regular grid of scalar SDF samples.
 * Returns outward-facing triangles with analytic-gradient normals.
 */
function surfaceNets(
  d2: Sdf2,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  zMin: number,
  zMax: number,
  cell: number
): SurfaceNetResult {
  const nx = Math.ceil((xMax - xMin) / cell) + 1;
  const ny = Math.ceil((yMax - yMin) / cell) + 1;
  const nz = Math.ceil((zMax - zMin) / cell) + 1;
  const gx = (xMax - xMin) / (nx - 1);
  const gy = (yMax - yMin) / (ny - 1);
  const gz = (zMax - zMin) / (nz - 1);

  const values = new Float32Array(nx * ny * nz);
  const at = (ix: number, iy: number, iz: number) => (ix * ny + iy) * nz + iz;

  for (let ix = 0; ix < nx; ix += 1) {
    const x = xMin + ix * gx;
    for (let iy = 0; iy < ny; iy += 1) {
      const y = yMin + iy * gy;
      for (let iz = 0; iz < nz; iz += 1) {
        const z = zMin + iz * gz;
        values[at(ix, iy, iz)] = letterD3(d2, x, y, z);
      }
    }
  }

  const cxCount = nx - 1;
  const cyCount = ny - 1;
  const czCount = nz - 1;
  const cellIndex = (ix: number, iy: number, iz: number) =>
    (ix * cyCount + iy) * czCount + iz;
  const cellVertex = new Int32Array(cxCount * cyCount * czCount).fill(-1);
  const verts: number[] = [];

  // Corner bit layout: bit0 = x, bit1 = y, bit2 = z.
  const EDGES: Array<[number, number]> = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const cornerValues = new Float32Array(8);

  for (let ix = 0; ix < cxCount; ix += 1) {
    for (let iy = 0; iy < cyCount; iy += 1) {
      for (let iz = 0; iz < czCount; iz += 1) {
        let insideCount = 0;
        for (let c = 0; c < 8; c += 1) {
          const dx = c & 1;
          const dy = (c >> 1) & 1;
          const dz = (c >> 2) & 1;
          const v = values[at(ix + dx, iy + dy, iz + dz)];
          cornerValues[c] = v;
          if (v < 0) insideCount += 1;
        }
        if (insideCount === 0 || insideCount === 8) continue;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (const [ca, cb] of EDGES) {
          const va = cornerValues[ca];
          const vb = cornerValues[cb];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          const ax = ca & 1;
          const ay = (ca >> 1) & 1;
          const az = (ca >> 2) & 1;
          const bx = cb & 1;
          const by = (cb >> 1) & 1;
          const bz = (cb >> 2) & 1;
          sx += (ax + (bx - ax) * t) * gx;
          sy += (ay + (by - ay) * t) * gy;
          sz += (az + (bz - az) * t) * gz;
          count += 1;
        }
        const vIndex = verts.length / 3;
        verts.push(xMin + ix * gx + sx / count, yMin + iy * gy + sy / count, zMin + iz * gz + sz / count);
        cellVertex[cellIndex(ix, iy, iz)] = vIndex;
      }
    }
  }

  const indices: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) indices.push(a, d, c, a, c, b);
    else indices.push(a, b, c, a, c, d);
  };

  // X-directed grid edges → cells in the YZ plane around the edge.
  for (let ix = 0; ix < nx - 1; ix += 1) {
    for (let iy = 1; iy < ny - 1; iy += 1) {
      for (let iz = 1; iz < nz - 1; iz += 1) {
        const a = values[at(ix, iy, iz)];
        const b = values[at(ix + 1, iy, iz)];
        if ((a < 0) === (b < 0)) continue;
        quad(
          cellVertex[cellIndex(ix, iy - 1, iz - 1)],
          cellVertex[cellIndex(ix, iy, iz - 1)],
          cellVertex[cellIndex(ix, iy, iz)],
          cellVertex[cellIndex(ix, iy - 1, iz)],
          a > 0
        );
      }
    }
  }
  // Y-directed grid edges → cells in the XZ plane.
  for (let ix = 1; ix < nx - 1; ix += 1) {
    for (let iy = 0; iy < ny - 1; iy += 1) {
      for (let iz = 1; iz < nz - 1; iz += 1) {
        const a = values[at(ix, iy, iz)];
        const b = values[at(ix, iy + 1, iz)];
        if ((a < 0) === (b < 0)) continue;
        quad(
          cellVertex[cellIndex(ix - 1, iy, iz - 1)],
          cellVertex[cellIndex(ix, iy, iz - 1)],
          cellVertex[cellIndex(ix, iy, iz)],
          cellVertex[cellIndex(ix - 1, iy, iz)],
          a > 0
        );
      }
    }
  }
  // Z-directed grid edges → cells in the XY plane.
  for (let ix = 1; ix < nx - 1; ix += 1) {
    for (let iy = 1; iy < ny - 1; iy += 1) {
      for (let iz = 0; iz < nz - 1; iz += 1) {
        const a = values[at(ix, iy, iz)];
        const b = values[at(ix, iy, iz + 1)];
        if ((a < 0) === (b < 0)) continue;
        quad(
          cellVertex[cellIndex(ix - 1, iy - 1, iz)],
          cellVertex[cellIndex(ix, iy - 1, iz)],
          cellVertex[cellIndex(ix, iy, iz)],
          cellVertex[cellIndex(ix - 1, iy, iz)],
          a > 0
        );
      }
    }
  }

  const positions = new Float32Array(verts);

  // Per-quad orientation against the SDF gradient keeps winding outward even
  // where a grid edge crosses from outside to inside.
  const orientEps = 0.02;
  const gradientAt = (x: number, y: number, z: number) => ({
    x: letterD3(d2, x + orientEps, y, z) - letterD3(d2, x - orientEps, y, z),
    y: letterD3(d2, x, y + orientEps, z) - letterD3(d2, x, y - orientEps, z),
    z: letterD3(d2, x, y, z + orientEps) - letterD3(d2, x, y, z - orientEps),
  });
  for (let i = 0; i < indices.length; i += 6) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;
    const id = indices[i + 5] * 3;
    const ax = positions[ib] - positions[ia];
    const ay = positions[ib + 1] - positions[ia + 1];
    const az = positions[ib + 2] - positions[ia + 2];
    const bx = positions[ic] - positions[ia];
    const by = positions[ic + 1] - positions[ia + 1];
    const bz = positions[ic + 2] - positions[ia + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const cx = (positions[ia] + positions[ib] + positions[ic] + positions[id]) / 4;
    const cy = (positions[ia + 1] + positions[ib + 1] + positions[ic + 1] + positions[id + 1]) / 4;
    const cz = (positions[ia + 2] + positions[ib + 2] + positions[ic + 2] + positions[id + 2]) / 4;
    const g = gradientAt(cx, cy, cz);
    if (nx * g.x + ny * g.y + nz * g.z < 0) {
      const t1 = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = t1;
      const t2 = indices[i + 4];
      indices[i + 4] = indices[i + 5];
      indices[i + 5] = t2;
    }
  }

  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a];
    const ay = positions[a + 1];
    const az = positions[a + 2];
    const bx = positions[b];
    const by = positions[b + 1];
    const bz = positions[b + 2];
    const cx = positions[c];
    const cy = positions[c + 1];
    const cz = positions[c + 2];
    volume +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx);
  }
  if (volume < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }

  // Normals from the gradient of the 3D SDF.
  const normals = new Float32Array(positions.length);
  const eps = 0.012;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    const gxr =
      letterD3(d2, x + eps, y, z) - letterD3(d2, x - eps, y, z);
    const gyr =
      letterD3(d2, x, y + eps, z) - letterD3(d2, x, y - eps, z);
    const gzr =
      letterD3(d2, x, y, z + eps) - letterD3(d2, x, y, z - eps);
    const len = Math.hypot(gxr, gyr, gzr) || 1;
    normals[i] = gxr / len;
    normals[i + 1] = gyr / len;
    normals[i + 2] = gzr / len;
  }

  return { positions, normals, indices: new Uint32Array(indices) };
}

function colorAtY(
  def: BalloonLetterDefinition,
  y: number,
  top: THREE.Color,
  mid: THREE.Color,
  bottom: THREE.Color,
  shadow: THREE.Color,
  target: THREE.Color
) {
  const yTop = GLYPH_HALF_HEIGHT;
  const yMid = yTop - (def.midStop / 100) * GLYPH_HALF_HEIGHT * 2;
  const yBottom = -GLYPH_HALF_HEIGHT;
  if (y >= yMid) {
    target.copy(top).lerp(mid, clamp((yTop - y) / (yTop - yMid), 0, 1));
  } else {
    target.copy(mid).lerp(bottom, clamp((yMid - y) / (yMid - yBottom), 0, 1));
  }
  if (y < -1.1) {
    target.lerp(shadow, clamp((-1.1 - y) / 0.42, 0, 1) * 0.3);
  }
}

export interface BalloonLetterBuild {
  group: THREE.Group;
  balloon: THREE.Mesh;
  /** Half extents in design units after recentering (height is always ~1.5). */
  halfExtents: THREE.Vector3;
  width: number;
  height: number;
}

export function buildBalloonLetter(
  index: number,
  material: THREE.Material
): BalloonLetterBuild {
  const def = BALLOON_LETTERS[index];
  const d2 = glyphSdf(def.char);

  const xLimit = def.width / 2 + 0.2;
  const yLimit = GLYPH_HALF_HEIGHT + 0.18;
  const zLimit = 0.78;
  const cell = 0.09;

  const net = surfaceNets(d2, -xLimit, xLimit, -yLimit, yLimit, -zLimit, zLimit, cell);

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(net.positions);
  // Recenter on the geometry bounding box so the group origin is the visual centre.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    maxX = Math.max(maxX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    maxY = Math.max(maxY, positions[i + 1]);
    minZ = Math.min(minZ, positions[i + 2]);
    maxZ = Math.max(maxZ, positions[i + 2]);
  }
  const shiftX = (minX + maxX) / 2;
  const shiftY = (minY + maxY) / 2;
  const shiftZ = (minZ + maxZ) / 2;

  const colors = new Float32Array(positions.length);
  const cTop = new THREE.Color(def.top);
  const cMid = new THREE.Color(def.mid);
  const cBottom = new THREE.Color(def.bottom);
  const cShadow = new THREE.Color(def.shadow);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < positions.length; i += 3) {
    const originalY = positions[i + 1];
    colorAtY(def, originalY, cTop, cMid, cBottom, cShadow, tmpColor);
    colors[i] = tmpColor.r;
    colors[i + 1] = tmpColor.g;
    colors[i + 2] = tmpColor.b;
    positions[i] -= shiftX;
    positions[i + 1] -= shiftY;
    positions[i + 2] -= shiftZ;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(net.normals), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(net.indices, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  const balloon = new THREE.Mesh(geometry, material);
  balloon.name = `balloon-${def.char}-${index}`;

  const group = new THREE.Group();
  group.name = `balloon-letter-${index}`;
  group.add(balloon);

  const box = geometry.boundingBox as THREE.Box3;
  const halfExtents = new THREE.Vector3();
  box.getSize(halfExtents);
  halfExtents.multiplyScalar(0.5);

  return {
    group,
    balloon,
    halfExtents,
    width: halfExtents.x * 2,
    height: halfExtents.y * 2,
  };
}
