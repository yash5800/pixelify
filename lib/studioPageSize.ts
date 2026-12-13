import { isValidStudioDimensions, MAX_STUDIO_PIXELS, MAX_STUDIO_SIDE } from './studioFormats';
import type { StudioPage } from './studioTypes';

export interface StudioSize {
  width: number;
  height: number;
}

/**
 * Validates a candidate page size against the studio caps (shared with
 * project sizes): integer sides, 64-8192 px per side, at most 24 MP.
 */
export function validatePageSize(size?: Partial<StudioSize> | null): boolean {
  if (!size || typeof size.width !== 'number' || typeof size.height !== 'number') return false;
  return isValidStudioDimensions(size.width, size.height);
}

/**
 * Resolves the effective size of one page: its own override when both
 * width and height are present and valid, otherwise the project size.
 * Pages created before per-page sizes existed carry no override, so they
 * resolve to the project size and render/export exactly as before.
 * Invalid or partial overrides (corrupt/imported data) fall back to the
 * project size instead of breaking renders.
 */
export function resolvePageSize(
  page: Pick<StudioPage, 'width' | 'height'>,
  project: StudioSize
): StudioSize {
  if (
    typeof page.width === 'number' &&
    typeof page.height === 'number' &&
    validatePageSize({ width: page.width, height: page.height })
  ) {
    return { width: page.width, height: page.height };
  }
  return { width: project.width, height: project.height };
}

/**
 * Clamps a desired height for a fixed page width to the studio caps:
 * at most MAX_STUDIO_SIDE and at most MAX_STUDIO_PIXELS total pixels
 * (floor(MAX_STUDIO_PIXELS / width)). Used when doc auto-grow grows a
 * page-size override height, so the written pair always passes
 * validatePageSize and resolvePageSize never discards it on the next
 * render. For a valid starting size the result is >= the current
 * height only when the pixel cap allows room; growth saturates at the
 * cap instead of producing an invalid override.
 */
export function clampPageHeight(width: number, desiredHeight: number): number {
  const maxByPixels = Math.floor(MAX_STUDIO_PIXELS / Math.max(1, width));
  return Math.min(desiredHeight, MAX_STUDIO_SIDE, maxByPixels);
}

/**
 * Largest size with `size`'s aspect that fits inside `bounds`
 * (contain-fit, never upscale-distorted). Used by GIF/video export to
 * letterbox mixed-size pages onto the shared frame canvas without
 * stretching. Pure integer math; sides are at least 1px.
 */
export function containSize(size: StudioSize, bounds: StudioSize): StudioSize {
  const safeW = Math.max(1, size.width);
  const safeH = Math.max(1, size.height);
  const scale = Math.min(Math.max(1, bounds.width) / safeW, Math.max(1, bounds.height) / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}
