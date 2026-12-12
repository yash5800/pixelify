import type { IconRecord } from '@/data/icons';

export interface IconStyleOptions {
  /** Display size in the preview, in CSS pixels. */
  size: number;
  fg: string;
  gradient: boolean;
  gradientFrom: string;
  gradientTo: string;
  strokeWidth: number;
  rotation: number;
  opacity: number;
  background: 'none' | 'circle' | 'squircle' | 'square';
  backgroundColor: string;
  padding: number;
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  hue: number;
  shadow: boolean;
  shadowColor: string;
  shadowBlur: number;
}

export const DEFAULT_ICON_STYLE: IconStyleOptions = {
  size: 176,
  fg: '#F4F4F5',
  gradient: false,
  gradientFrom: '#00FF85',
  gradientTo: '#38BDF8',
  strokeWidth: 2,
  rotation: 0,
  opacity: 100,
  background: 'none',
  backgroundColor: '#121218',
  padding: 10,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  hue: 0,
  shadow: false,
  shadowColor: '#000000',
  shadowBlur: 18,
};

export const ICON_COLOURS = [
  '#F4F4F5',
  '#00FF85',
  '#38BDF8',
  '#A78BFA',
  '#FB7185',
  '#FBBF24',
  '#34D399',
  '#FB923C',
  '#0F172A',
  '#000000',
];

export const ICON_BACKGROUNDS = [
  '#121218',
  '#1F2937',
  '#0F172A',
  '#052E16',
  '#082F49',
  '#2E1065',
  '#F4F4F5',
  '#00FF85',
  '#38BDF8',
  '#FB7185',
  '#FBBF24',
  '#111827',
];

function filterCss(options: IconStyleOptions): string {
  const parts: string[] = [];
  if (options.brightness !== 100) parts.push(`brightness(${options.brightness / 100})`);
  if (options.contrast !== 100) parts.push(`contrast(${options.contrast / 100})`);
  if (options.saturation !== 100) parts.push(`saturate(${options.saturation / 100})`);
  if (options.grayscale > 0) parts.push(`grayscale(${options.grayscale}%)`);
  if (options.hue !== 0) parts.push(`hue-rotate(${options.hue}deg)`);
  if (options.shadow) {
    const y = Math.round(options.shadowBlur / 3);
    parts.push(`drop-shadow(0 ${y}px ${options.shadowBlur}px ${options.shadowColor})`);
  }
  return parts.join(' ');
}

/**
 * Build a standalone SVG for an icon. Used for both the live preview and the
 * exported file, so what the user sees is exactly what they download.
 */
export function buildIconSvg(
  icon: IconRecord,
  options: IconStyleOptions,
  outSize: number,
  canvas = 512,
  idPrefix = 'pf'
): string {
  const gradientId = `${idPrefix}-grad`;
  const inner = canvas * (1 - Math.max(0, Math.min(40, options.padding)) / 100);
  const scale = Math.min(inner / icon.width, inner / icon.height);
  const title = escapeXml(icon.label);

  let body = icon.body;
  let colourStyle = '';
  let defs = '';

  if (!icon.color) {
    body = body.replace(/stroke-width="([^"]*)"/g, (_match, raw) => {
      const base = Number.parseFloat(raw);
      const scaled = Number.isFinite(base) ? Number((base * (options.strokeWidth / 2)).toFixed(2)) : options.strokeWidth;
      return `stroke-width="${scaled}"`;
    });
    if (options.gradient) {
      defs = `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="${icon.width}" y2="${icon.height}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${options.gradientFrom}"/><stop offset="1" stop-color="${options.gradientTo}"/></linearGradient></defs>`;
      body = body.replaceAll('currentColor', `url(#${gradientId})`);
    } else {
      colourStyle = `color:${options.fg};`;
    }
  }

  const tone = filterCss(options);
  const style = `${colourStyle}${tone ? `filter:${tone};` : ''}`;
  const background = backgroundMarkup(options, canvas);

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${outSize}" height="${outSize}" viewBox="0 0 ${canvas} ${canvas}" role="img" aria-label="${title}">
  <title>${title}</title>
  ${defs}
  ${background}
  <g transform="translate(${canvas / 2} ${canvas / 2}) rotate(${options.rotation}) scale(${scale}) translate(${-icon.width / 2} ${-icon.height / 2})" opacity="${options.opacity / 100}"${style ? ` style="${style}"` : ''}>
    ${body}
  </g>
</svg>`;
}

function backgroundMarkup(options: IconStyleOptions, canvas: number): string {
  if (options.background === 'none') return '';
  if (options.background === 'circle') {
    return `<circle cx="${canvas / 2}" cy="${canvas / 2}" r="${canvas / 2}" fill="${options.backgroundColor}"/>`;
  }
  const radius = options.background === 'squircle' ? Math.round(canvas * 0.23) : 0;
  return `<rect width="${canvas}" height="${canvas}" rx="${radius}" fill="${options.backgroundColor}"/>`;
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Prefix every `id` in an SVG body and rewrite the matching `url(#…)` /
 * `href="#…"` references. Vendored packs such as Circle Flags use generic ids
 * (`SVGqdEcMdXs`, `a`, `b`), so two icons on one canvas would otherwise share
 * masks and clip paths.
 */
export function namespaceSvgIds(markup: string, prefix: string): string {
  const ids = new Set<string>();
  for (const match of markup.matchAll(/\sid="([^"]+)"/g)) ids.add(match[1]);
  let next = markup;
  ids.forEach((id) => {
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_');
    next = next
      .replaceAll(`id="${id}"`, `id="${safePrefix}-${id}"`)
      .replaceAll(`url(#${id})`, `url(#${safePrefix}-${id})`)
      .replaceAll(`href="#${id}"`, `href="#${safePrefix}-${id}"`)
      .replaceAll(`xlink:href="#${id}"`, `xlink:href="#${safePrefix}-${id}"`);
  });
  return next;
}

/** Small, cheap thumbnail SVG used inside the grid. */
export function buildThumbSvg(icon: IconRecord, size = 28, colour = '#E4E4E7'): string {
  if (icon.color) {
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${icon.width} ${icon.height}" role="img" aria-label="${escapeXml(icon.label)}">${icon.body}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${icon.width} ${icon.height}" style="color:${colour}" role="img" aria-label="${escapeXml(icon.label)}">${icon.body}</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function filenameFor(icon: IconRecord, extension: string): string {
  return `pixelify-${icon.pack}-${icon.name}.${extension}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadIconSvg(
  icon: IconRecord,
  options: IconStyleOptions,
  exportSize = 512
): void {
  const svg = buildIconSvg(icon, options, exportSize);
  triggerDownload(
    new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    filenameFor(icon, 'svg')
  );
}

export async function downloadIconPng(
  icon: IconRecord,
  options: IconStyleOptions,
  exportSize = 512
): Promise<void> {
  const svg = buildIconSvg(icon, options, exportSize);
  const source = svgToDataUri(svg);
  const image = new Image();
  image.decoding = 'async';

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Could not rasterise the icon.'));
    image.src = source;
  });

  const canvas = document.createElement('canvas');
  canvas.width = exportSize;
  canvas.height = exportSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  ctx.clearRect(0, 0, exportSize, exportSize);
  ctx.drawImage(image, 0, 0, exportSize, exportSize);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) throw new Error('Could not encode the PNG.');
  triggerDownload(blob, filenameFor(icon, 'png'));
}

export async function copyIconSvg(
  icon: IconRecord,
  options: IconStyleOptions,
  exportSize = 512
): Promise<void> {
  const svg = buildIconSvg(icon, options, exportSize);
  await navigator.clipboard.writeText(svg);
}

export function iconStyleSummary(options: IconStyleOptions): string {
  const bits = [`${options.size}px`];
  if (options.gradient) bits.push('gradient');
  else if (!options.fg.startsWith('#F4')) bits.push(options.fg);
  if (options.background !== 'none') bits.push(options.background);
  if (options.strokeWidth !== 2) bits.push(`${options.strokeWidth}px stroke`);
  if (options.rotation !== 0) bits.push(`${options.rotation}°`);
  return bits.join(' · ');
}
