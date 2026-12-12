import { buildIconSvg, namespaceSvgIds, svgToDataUri } from '@/components/icons/icon-utils';
import type { StudioIconSpec } from './studioTypes';

/**
 * Build the standalone SVG for a static icon layer. Colour comes from the layer
 * so the normal toolbar colour control keeps working after insertion; every
 * other studio choice (stroke, tone, background, padding) is stored on the spec.
 */
export function buildStudioIconMarkup(
  spec: StudioIconSpec,
  color: string | undefined,
  size: number,
  idPrefix: string
): string {
  const icon = spec.icon;
  const options = icon.color || !color ? spec.options : { ...spec.options, fg: color };
  const markup = buildIconSvg(icon, options, Math.max(16, Math.round(size)), 512, idPrefix);
  return namespaceSvgIds(markup, idPrefix);
}

export function buildStudioIconDataUri(
  spec: StudioIconSpec,
  color: string | undefined,
  size: number,
  idPrefix: string
): string {
  return svgToDataUri(buildStudioIconMarkup(spec, color, size, idPrefix));
}

/** Position an exported icon SVG inside a larger canvas SVG. */
export function placeStudioIconMarkup(
  markup: string,
  x: number,
  y: number,
  width: number,
  height: number
): string {
  const positioned = markup.replace(
    /^<svg([^>]*?)\swidth="[^"]*"\sheight="[^"]*"([^>]*)>/i,
    (_match, before: string, after: string) =>
      `<svg${before}${after} x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet">`
  );
  return positioned === markup
    ? markup.replace(/^<svg/i, `<svg x="${x}" y="${y}" width="${width}" height="${height}"`)
    : positioned;
}
