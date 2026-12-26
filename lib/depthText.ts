/**
 * Pure, dependency-free DepthText math and formatting helpers.
 *
 * Shared across the Studio DOM stage (StageCanvas), Canvas 2D renderer
 * (lib/studioRenderer), SVG export (lib/studioRenderer), and preset preview
 * cards (DepthTextPreview) so live previews and exports stay identical.
 */

export type DepthStyle = 'solid' | 'fade' | 'outline' | 'stepped' | 'rainbow';

export interface DepthTextSpec {
  /** Total extrusion length in canvas-space px (clamped 0..40). */
  depth?: number;
  /** Primary / front-adjacent extrusion color (CSS hex/rgb). */
  depthColor?: string;
  /** Optional far extrusion color for smooth gradient ramps. */
  depthEndColor?: string;
  /** Optional explicit per-layer colors (inspired by DepthText layerClassMap). */
  depthLayerColors?: string[];
  /** Extrusion vector angle in degrees (0 = right, 90 = down, default ~71° matching legacy 0.35/1). */
  depthAngle?: number;
  /** Maximum layer density (clamped 2..40, inspired by DepthText v1.2.0). */
  depthLayers?: number;
  /** Fade layer opacity smoothly toward the back (inspired by React Bits gradientDepth / DepthText fade). */
  depthFade?: boolean;
  /** Extrusion visual mode. */
  depthStyle?: DepthStyle;
  /** Hollow / transparent front face with stroke outline only. */
  hollowFace?: boolean;
  /** Base text face color used as fallback when shading default extrusion. */
  color?: string;
  /** Optional stroke width for outline-only depth steps. */
  strokeWidth?: number;
}

export interface DepthStep {
  /** Horizontal offset in px (back-to-front draw order). */
  dx: number;
  /** Vertical offset in px (back-to-front draw order). */
  dy: number;
  /** Base color without alpha override (hex or CSS color). */
  color: string;
  /** CSS color with alpha applied when alpha < 1. */
  cssColor: string;
  /** Layer opacity in [0, 1]. */
  alpha: number;
  /** True when the layer should render as an outline stroke instead of a filled face. */
  outlineOnly: boolean;
  /** Stroke width in px for outline steps. */
  strokeWidth?: number;
}

export const MAX_DEPTH_PX = 40;
export const MAX_DEPTH_LAYERS = 40;

/**
 * Legacy Pixelify diagonal ratio was (x = 0.35 * offset, y = 1.0 * offset).
 * atan2(1, 0.35) ≈ 70.71° preserves exact visual compatibility with saved projects.
 */
export const DEFAULT_DEPTH_ANGLE = Math.round((Math.atan2(1, 0.35) * 180) / Math.PI * 100) / 100;

export const DEFAULT_RAINBOW_PALETTE = [
  '#ff4d6d',
  '#ff9f1c',
  '#ffe66d',
  '#2ec4b6',
  '#3a86ff',
  '#8338ec',
] as const;

export const DEPTH_DIRECTION_PRESETS = [
  { label: '↓', title: 'Down (90°)', angle: 90 },
  { label: '↘', title: 'Classic diagonal (71°)', angle: DEFAULT_DEPTH_ANGLE },
  { label: '↙', title: 'Down-left (135°)', angle: 135 },
  { label: '→', title: 'Right (0°)', angle: 0 },
  { label: '←', title: 'Left (180°)', angle: 180 },
  { label: '↑', title: 'Up (270°)', angle: 270 },
  { label: '↗', title: 'Up-right (315°)', angle: 315 },
  { label: '↖', title: 'Up-left (225°)', angle: 225 },
] as const;

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function parseHexColor(input?: string): RgbTuple | null {
  if (!input) return null;
  const trimmed = input.trim();
  const shortMatch = /^#([0-9a-f]{3})$/i.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('').map((ch) => parseInt(ch + ch, 16));
    return { r, g, b };
  }
  const fullMatch = /^#([0-9a-f]{6})$/i.exec(trimmed);
  if (fullMatch) {
    const hex = fullMatch[1];
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(trimmed);
  if (rgbMatch) {
    return {
      r: clamp(parseInt(rgbMatch[1], 10), 0, 255),
      g: clamp(parseInt(rgbMatch[2], 10), 0, 255),
      b: clamp(parseInt(rgbMatch[3], 10), 0, 255),
    };
  }
  return null;
}

function toHex(value: number): string {
  return clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
}

export function rgbToHex({ r, g, b }: RgbTuple): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Darkens (amount < 0) or lightens (amount > 0) a hex/rgb color; falls back gracefully. */
export function shadeDepthColor(color: string | undefined, amount: number): string {
  const rgb = parseHexColor(color);
  if (!rgb) return '#18181b';
  const target = amount < 0 ? 0 : 255;
  const weight = clamp(Math.abs(amount), 0, 1);
  return rgbToHex({
    r: rgb.r + (target - rgb.r) * weight,
    g: rgb.g + (target - rgb.g) * weight,
    b: rgb.b + (target - rgb.b) * weight,
  });
}

/** Linearly interpolates between two hex/rgb colors at t ∈ [0, 1]. */
export function lerpHexColor(from: string, to: string, t: number): string {
  const ratio = clamp(t, 0, 1);
  const a = parseHexColor(from);
  const b = parseHexColor(to);
  if (!a || !b) return ratio < 0.5 ? from : to;
  return rgbToHex({
    r: a.r + (b.r - a.r) * ratio,
    g: a.g + (b.g - a.g) * ratio,
    b: a.b + (b.b - a.b) * ratio,
  });
}

/** Applies an alpha value to a hex/rgb color for Canvas/CSS output. */
export function colorWithAlpha(color: string, alpha: number): string {
  const a = clamp(alpha, 0, 1);
  if (a >= 0.999) return color;
  const rgb = parseHexColor(color);
  if (!rgb) return color;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a.toFixed(3)})`;
}

/** Converts an extrusion angle in degrees into a direction vector scaled so legacy ~71° equals (0.35, 1). */
export function depthVector(angleDeg?: number): { x: number; y: number } {
  const angle = typeof angleDeg === 'number' && Number.isFinite(angleDeg)
    ? angleDeg
    : DEFAULT_DEPTH_ANGLE;
  const rad = (angle * Math.PI) / 180;
  return {
    x: Math.cos(rad),
    y: Math.sin(rad),
  };
}

/**
 * Returns whether a layer requires true multi-element / stroke-based extrusion
 * instead of CSS text-shadow (e.g., hollow/outline faces or outline-only stacks).
 */
export function needsStackedDomDepth(spec: DepthTextSpec): boolean {
  if (!spec.depth || spec.depth <= 0) return false;
  return Boolean(spec.hollowFace || spec.depthStyle === 'outline');
}

/**
 * Computes back-to-front extrusion steps identical across DOM, Canvas 2D, and SVG.
 * Step index 0 is the farthest layer; the last element is closest to the front face.
 */
export function computeDepthSteps(spec: DepthTextSpec, scale = 1): DepthStep[] {
  const rawDepth = spec.depth ?? 0;
  if (!rawDepth || rawDepth <= 0 || !Number.isFinite(rawDepth)) return [];

  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const totalDepth = clamp(rawDepth, 0, MAX_DEPTH_PX) * safeScale;
  const style: DepthStyle = spec.depthStyle || 'solid';
  const primaryColor = spec.depthColor || shadeDepthColor(spec.color || '#ffffff', -0.55);
  const fade = Boolean(spec.depthFade || style === 'fade');
  const outlineOnly = style === 'outline';

  // Determine step count (discrete slices for stepped/outline, denser for solid/fade/rainbow)
  let stepCount: number;
  if (typeof spec.depthLayers === 'number' && Number.isFinite(spec.depthLayers) && spec.depthLayers >= 2) {
    stepCount = clamp(Math.round(spec.depthLayers), 2, MAX_DEPTH_LAYERS);
  } else if (style === 'stepped') {
    stepCount = clamp(Math.round(rawDepth / 3.5), 3, 8);
  } else if (style === 'outline') {
    stepCount = clamp(Math.round(rawDepth / 2.8), 3, 10);
  } else if (style === 'rainbow') {
    const paletteLen = spec.depthLayerColors?.length || DEFAULT_RAINBOW_PALETTE.length;
    stepCount = clamp(Math.max(paletteLen, Math.round(totalDepth)), paletteLen, MAX_DEPTH_LAYERS);
  } else {
    stepCount = clamp(Math.round(totalDepth), 2, MAX_DEPTH_LAYERS);
  }

  // Legacy compatibility: when no custom angle is set, use the exact (0.35, 1) offset scale
  const useLegacyVector = spec.depthAngle === undefined || spec.depthAngle === null;
  const unit = useLegacyVector ? { x: 0.35, y: 1 } : depthVector(spec.depthAngle);

  const palette =
    spec.depthLayerColors && spec.depthLayerColors.length > 0
      ? spec.depthLayerColors
      : style === 'rainbow'
        ? DEFAULT_RAINBOW_PALETTE
        : null;

  const steps: DepthStep[] = [];
  for (let i = stepCount; i >= 1; i -= 1) {
    // t = 0 near front face, t = 1 at farthest back layer
    const t = stepCount <= 1 ? 1 : (i - 1) / (stepCount - 1);
    const offset = (totalDepth / stepCount) * i;

    let color: string;
    if (palette && palette.length > 0) {
      const bandIdx = Math.min(palette.length - 1, Math.floor(t * palette.length));
      color = palette[bandIdx];
    } else if (spec.depthEndColor) {
      color = lerpHexColor(primaryColor, spec.depthEndColor, t);
    } else {
      color = primaryColor;
    }

    const alpha = fade ? clamp(1 - t * 0.82, 0.14, 1) : 1;
    steps.push({
      dx: unit.x * offset,
      dy: unit.y * offset,
      color,
      cssColor: colorWithAlpha(color, alpha),
      alpha,
      outlineOnly,
      strokeWidth: outlineOnly ? Math.max(0.75, (spec.strokeWidth || 1.25) * safeScale) : undefined,
    });
  }

  return steps;
}

/**
 * Formats CSS `text-shadow` values ordered front-to-back (required by CSS painting order
 * where the first shadow paints on top of later shadows).
 */
export function buildDepthCssShadows(spec: DepthTextSpec, scale = 1): string[] {
  const steps = computeDepthSteps(spec, scale);
  if (steps.length === 0) return [];
  // CSS paints shadows in list order: first is topmost, last is farthest behind.
  return [...steps]
    .reverse()
    .map((step) => `${step.dx.toFixed(2)}px ${step.dy.toFixed(2)}px 0 ${step.cssColor}`);
}
