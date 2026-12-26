import {
  GIFEncoder as namedGIFEncoder,
  applyPalette as namedApplyPalette,
  quantize as namedQuantize,
} from 'gifenc';
import * as gifencPkg from 'gifenc';
import type { ElementAnimation } from '@/components/bgremove/elementSpecs';

// gifenc's `default` export is the GIFEncoder function itself (not a namespace object),
// so resolve each named helper safely across both ESM (Node) and Webpack browser bundles.
const pkgObj = gifencPkg as unknown as {
  GIFEncoder?: typeof namedGIFEncoder;
  quantize?: typeof namedQuantize;
  applyPalette?: typeof namedApplyPalette;
  default?: unknown;
};
const fallbackNs =
  pkgObj.default && typeof pkgObj.default === 'object'
    ? (pkgObj.default as {
        GIFEncoder?: typeof namedGIFEncoder;
        quantize?: typeof namedQuantize;
        applyPalette?: typeof namedApplyPalette;
      })
    : undefined;
const createGifEncoder =
  typeof namedGIFEncoder === 'function'
    ? namedGIFEncoder
    : typeof pkgObj.GIFEncoder === 'function'
      ? pkgObj.GIFEncoder
      : typeof pkgObj.default === 'function'
        ? (pkgObj.default as typeof namedGIFEncoder)
        : fallbackNs?.GIFEncoder;
const quantizeRgba =
  typeof namedQuantize === 'function'
    ? namedQuantize
    : typeof pkgObj.quantize === 'function'
      ? pkgObj.quantize
      : fallbackNs?.quantize;
const applyGifPalette =
  typeof namedApplyPalette === 'function'
    ? namedApplyPalette
    : typeof pkgObj.applyPalette === 'function'
      ? pkgObj.applyPalette
      : fallbackNs?.applyPalette;

export interface LayerMotionTransform {
  tx: number;
  ty: number;
  scaleMul: number;
  rotateDeg: number;
  alphaMul: number;
}

export function computeLayerMotionTransform(
  animation?: ElementAnimation,
  elapsedMs = 0,
  scale = 1
): LayerMotionTransform {
  if (!animation || elapsedMs < 0) {
    return { tx: 0, ty: 0, scaleMul: 1, rotateDeg: 0, alphaMul: 1 };
  }
  switch (animation) {
    case 'fade': {
      const p = Math.min(1, elapsedMs / 600);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: 0, ty: (1 - ease) * 6 * scale, scaleMul: 1, rotateDeg: 0, alphaMul: ease };
    }
    case 'float': {
      const phase = ((elapsedMs % 3200) / 3200) * Math.PI * 2;
      return {
        tx: 0,
        ty: (-4 + Math.cos(phase) * 4) * scale,
        scaleMul: 1,
        rotateDeg: 0,
        alphaMul: 1,
      };
    }
    case 'pulse': {
      const phase = ((elapsedMs % 1800) / 1800) * Math.PI * 2;
      const factor = 1 + (0.5 - 0.5 * Math.cos(phase)) * 0.12;
      return { tx: 0, ty: 0, scaleMul: factor, rotateDeg: 0, alphaMul: 1 };
    }
    case 'spin': {
      return {
        tx: 0,
        ty: 0,
        scaleMul: 1,
        rotateDeg: ((elapsedMs % 6000) / 6000) * 360,
        alphaMul: 1,
      };
    }
    case 'bounce': {
      const p = (elapsedMs % 2200) / 2200;
      let offset = 0;
      if (p < 0.3) offset = -12 * Math.sin((p / 0.3) * (Math.PI / 2));
      else if (p < 0.55) offset = -12 * Math.cos(((p - 0.3) / 0.25) * (Math.PI / 2));
      else if (p < 0.75) offset = -5 * Math.sin(((p - 0.55) / 0.2) * (Math.PI / 2));
      else offset = -5 * Math.cos(((p - 0.75) / 0.25) * (Math.PI / 2));
      return { tx: 0, ty: offset * scale, scaleMul: 1, rotateDeg: 0, alphaMul: 1 };
    }
    case 'slide': {
      const p = Math.min(1, elapsedMs / 650);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: (ease - 1) * 26 * scale, ty: 0, scaleMul: 1, rotateDeg: 0, alphaMul: ease };
    }
    case 'blink': {
      const phase = (elapsedMs % 1800) / 1800;
      const alphaMul = phase >= 0.5 && phase < 0.95 ? 0.25 : 1;
      return { tx: 0, ty: 0, scaleMul: 1, rotateDeg: 0, alphaMul };
    }
    case 'typewriter': {
      const p = Math.min(1, elapsedMs / 900);
      return { tx: (1 - p) * -4 * scale, ty: 0, scaleMul: 1, rotateDeg: 0, alphaMul: Math.min(1, 0.2 + p * 0.8) };
    }
    case 'ascend':
    case 'rise': {
      const p = Math.min(1, elapsedMs / 700);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: 0, ty: (1 - ease) * 28 * scale, scaleMul: 1, rotateDeg: 0, alphaMul: ease };
    }
    case 'shift': {
      const p = Math.min(1, elapsedMs / 650);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: 0, ty: (1 - ease) * -18 * scale, scaleMul: 1, rotateDeg: 0, alphaMul: ease };
    }
    case 'merge': {
      const p = Math.min(1, elapsedMs / 750);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: (1 - ease) * 18 * scale, ty: 0, scaleMul: 0.94 + 0.06 * ease, rotateDeg: 0, alphaMul: ease };
    }
    case 'block': {
      const p = Math.min(1, elapsedMs / 600);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: (1 - ease) * -22 * scale, ty: 0, scaleMul: 0.96 + 0.04 * ease, rotateDeg: 0, alphaMul: ease };
    }
    case 'burst':
    case 'pop': {
      const p = Math.min(1, elapsedMs / 550);
      const overshoot = p < 0.7 ? (p / 0.7) * 1.12 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
      return { tx: 0, ty: 0, scaleMul: Math.max(0.2, overshoot), rotateDeg: 0, alphaMul: Math.min(1, p * 1.5) };
    }
    case 'roll': {
      const p = Math.min(1, elapsedMs / 800);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: (ease - 1) * 32 * scale, ty: 0, scaleMul: 1, rotateDeg: (ease - 1) * 90, alphaMul: ease };
    }
    case 'skate': {
      const p = Math.min(1, elapsedMs / 700);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: (1 - ease) * -36 * scale, ty: 0, scaleMul: 1, rotateDeg: (1 - ease) * -8, alphaMul: ease };
    }
    case 'pan': {
      const p = Math.min(1, elapsedMs / 850);
      const ease = 1 - Math.pow(1 - p, 2);
      return { tx: (1 - ease) * 40 * scale, ty: 0, scaleMul: 1, rotateDeg: 0, alphaMul: ease };
    }
    case 'zoom': {
      const p = Math.min(1, elapsedMs / 650);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: 0, ty: 0, scaleMul: 0.65 + ease * 0.35, rotateDeg: 0, alphaMul: ease };
    }
    case 'breathe': {
      const phase = ((elapsedMs % 3200) / 3200) * Math.PI * 2;
      const factor = 1 + (0.5 - 0.5 * Math.cos(phase)) * 0.08;
      return { tx: 0, ty: 0, scaleMul: factor, rotateDeg: 0, alphaMul: 1 };
    }
    case 'tumble': {
      const p = Math.min(1, elapsedMs / 850);
      const ease = 1 - Math.pow(1 - p, 3);
      return { tx: (ease - 1) * 28 * scale, ty: (1 - ease) * -22 * scale, scaleMul: 0.8 + 0.2 * ease, rotateDeg: (1 - ease) * -45, alphaMul: ease };
    }
    case 'wiggle': {
      const phase = ((elapsedMs % 1400) / 1400) * Math.PI * 2;
      return { tx: 0, ty: 0, scaleMul: 1, rotateDeg: Math.sin(phase * 2) * 3.5, alphaMul: 1 };
    }
    default:
      return { tx: 0, ty: 0, scaleMul: 1, rotateDeg: 0, alphaMul: 1 };
  }
}

export function encodeFramesToGifBlob(
  frames: { rgba: Uint8ClampedArray; delayMs: number }[],
  width: number,
  height: number,
  transparent = false
): Blob {
  if (!createGifEncoder || !quantizeRgba || !applyGifPalette) {
    throw new Error('GIF encoder failed to initialize.');
  }
  const gif = createGifEncoder();
  const format = transparent ? 'rgba4444' : 'rgb565';
  const paletteOpts = transparent
    ? { format: 'rgba4444' as const, oneBitAlpha: true }
    : { format: 'rgb565' as const };

  for (const frame of frames) {
    const palette = quantizeRgba(frame.rgba, 256, paletteOpts);
    const indexed = applyGifPalette(frame.rgba, palette, format);
    let transparentIndex = 0;
    if (transparent) {
      const alphaIdx = palette.findIndex((c) => (c[3] ?? 255) < 128);
      if (alphaIdx >= 0) transparentIndex = alphaIdx;
    }
    gif.writeFrame(indexed, width, height, {
      palette,
      delay: Math.max(20, frame.delayMs),
      repeat: 0,
      transparent,
      transparentIndex,
    });
  }
  gif.finish();
  const raw = gif.bytes();
  const copy = new Uint8Array(raw.length);
  copy.set(raw);
  return new Blob([copy.buffer], { type: 'image/gif' });
}
