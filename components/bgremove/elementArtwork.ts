import type { ElementLayer } from './DesignAssets';
import { artBox, elementArtSvg } from './elementSpecs';

/**
 * Turns a placed element into SVG markup, shared by the on-canvas preview and
 * the export renderer so both show exactly the same artwork.
 */
export function elementArtwork(
  element: Pick<ElementLayer, 'kind' | 'chart' | 'grid' | 'form' | 'sheet' | 'mockup' | 'audio'>
): { svg: string; width: number; height: number } | null {
  const kind = element.kind;
  if (!kind || kind === 'path' || kind === 'badge' || kind === 'stroke' || kind === 'image' || kind === 'animated-icon' || kind === 'studio-icon' || kind === 'vector-shape') return null;
  const spec =
    element.chart || element.grid || element.form || element.sheet || element.mockup || element.audio;
  if (!spec) return null;
  const box = artBox(kind, spec as never);
  return {
    svg: elementArtSvg(kind, spec as never),
    width: box.w,
    height: box.h,
  };
}

export function elementMarkup(element: ElementLayer): string {
  const art = elementArtwork(element);
  if (!art) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet">${art.svg}</svg>`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/**
 * Rasterises every rich element so the canvas exporter can draw it
 * synchronously. Missing artwork simply renders nothing, never throws.
 */
export async function preloadElementArtwork(
  layers: ElementLayer[]
): Promise<Map<string, HTMLImageElement>> {
  const images = new Map<string, HTMLImageElement>();
  if (typeof window === 'undefined') return images;
  await Promise.all(
    layers.map(async (layer) => {
      if (layer.imageDataUrl) {
        const image = await loadImage(layer.imageDataUrl);
        if (image) images.set(layer.id, image);
        return;
      }
      const markup = elementMarkup(layer);
      if (!markup) return;
      const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
      if (image) images.set(layer.id, image);
    })
  );
  return images;
}
