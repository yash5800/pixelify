import { isValidStudioDimensions } from './studioFormats';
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
