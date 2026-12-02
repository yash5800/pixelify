/**
 * sRGB ↔ CIELAB (D65) conversions used by the Mjolnir pipeline.
 *
 * Mjolnir was trained with OpenCV's float Lab convention: L in [0, 100] and
 * a/b roughly in [-127, 127]. The model output is already in that scale — the
 * official pipeline concatenates it directly with L and performs no ×110
 * rescaling.
 */

const XN = 0.95047;
const YN = 1.0;
const ZN = 1.08883;
const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;

const LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LINEAR_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

const SRGB_LUT_SIZE = 4096;
const SRGB_ENCODE_LUT = new Uint8Array(SRGB_LUT_SIZE + 1);
for (let i = 0; i <= SRGB_LUT_SIZE; i++) {
  const c = i / SRGB_LUT_SIZE;
  const encoded =
    c <= 0.0031308
      ? 12.92 * c
      : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  SRGB_ENCODE_LUT[i] = Math.round(encoded * 255);
}

function f(t: number): number {
  return t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
}

function finv(t: number): number {
  const cube = t * t * t;
  return cube > EPSILON ? cube : (116 * t - 16) / KAPPA;
}

function srgbEncodeByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 255;
  return SRGB_ENCODE_LUT[(value * SRGB_LUT_SIZE + 0.5) | 0];
}

/** sRGB 0–255 → Lab (L 0–100, a/b ≈ −127–127). */
export function rgbToLab(
  r: number,
  g: number,
  b: number
): { L: number; a: number; b: number } {
  const lr = LINEAR_LUT[r & 255];
  const lg = LINEAR_LUT[g & 255];
  const lb = LINEAR_LUT[b & 255];

  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / XN;
  const y = (0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb) / YN;
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / ZN;

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/** Lab → sRGB, returned as clamped 0–255 integers. */
export function labToRgb(
  L: number,
  a: number,
  b: number
): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;

  const x = XN * finv(fx);
  const y = YN * finv(fy);
  const z = ZN * finv(fz);

  const lr = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const lg = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
  const lb = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;

  return [
    srgbEncodeByte(lr),
    srgbEncodeByte(lg),
    srgbEncodeByte(lb),
  ];
}

/** Extract only the Lab L plane from RGBA bytes without per-pixel allocations. */
export function rgbaToLightnessPlane(
  rgba: Uint8ClampedArray,
  pixelCount: number
): Float32Array {
  const out = new Float32Array(pixelCount);
  for (let i = 0, p = 0; p < pixelCount; i += 4, p++) {
    const lr = LINEAR_LUT[rgba[i]];
    const lg = LINEAR_LUT[rgba[i + 1]];
    const lb = LINEAR_LUT[rgba[i + 2]];
    const y = (0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb) / YN;
    const fy = y > EPSILON ? Math.cbrt(y) : (KAPPA * y + 16) / 116;
    out[p] = 116 * fy - 16;
  }
  return out;
}

/** Write adjusted Lab planes directly into an RGBA buffer using zero-alloc LUT math. */
export function renderLabToRgba(
  L: Float32Array,
  a: Float32Array,
  b: Float32Array,
  target: Uint8ClampedArray,
  lightnessOffset: number,
  contrastFactor: number,
  chromaFactor: number
): void {
  const len = L.length;
  for (let p = 0, i = 0; p < len; p++, i += 4) {
    const lightness = 50 + (L[p] + lightnessOffset - 50) * contrastFactor;
    const fy = (lightness + 16) / 116;
    const fx = fy + (a[p] * chromaFactor) / 500;
    const fz = fy - (b[p] * chromaFactor) / 200;

    const fx3 = fx * fx * fx;
    const fy3 = fy * fy * fy;
    const fz3 = fz * fz * fz;
    const x = XN * (fx3 > EPSILON ? fx3 : (116 * fx - 16) / KAPPA);
    const y = YN * (fy3 > EPSILON ? fy3 : (116 * fy - 16) / KAPPA);
    const z = ZN * (fz3 > EPSILON ? fz3 : (116 * fz - 16) / KAPPA);

    const lr = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
    const lg = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
    const lb = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;

    target[i] = srgbEncodeByte(lr);
    target[i + 1] = srgbEncodeByte(lg);
    target[i + 2] = srgbEncodeByte(lb);
    target[i + 3] = 255;
  }
}

/** Neutral gray RGB for a Lab L value — matches OpenCV's Lab(L, 0, 0). */
export function labLToGray(L: number): [number, number, number] {
  return labToRgb(L, 0, 0);
}

export function rgbToLabFloat(
  r: number,
  g: number,
  b: number
): { L: number; a: number; b: number } {
  return rgbToLab(
    Math.round(r * 255),
    Math.round(g * 255),
    Math.round(b * 255)
  );
}
