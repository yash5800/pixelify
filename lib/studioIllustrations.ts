import { fetchAssetWithFallback, getAssetUrlPair } from './studioAssetsCdn';
import type { StudioShapeSpec } from './studioTypes';

export type IllustrationPackId =
  | 'humaans'
  | 'openpeeps'
  | 'transhumans'
  | 'iradesign'
  | 'lukasz'
  | 'humanities'
  | 'faticons-devices'
  | 'faticons-medicine';

export interface IllustrationPackMeta {
  id: IllustrationPackId;
  label: string;
  license: string;
  format: 'svg' | 'png' | 'mixed';
  count: number;
}

export interface IllustrationItem {
  id: string;
  pack: IllustrationPackId;
  category: string;
  label: string;
  path: string;
  format: 'svg' | 'png' | 'jpg' | 'webp';
  width: number;
  height: number;
}

export interface IllustrationsManifest {
  version: number;
  generatedAt: string;
  total: number;
  packs: IllustrationPackMeta[];
  items: IllustrationItem[];
}

let cachedManifest: IllustrationsManifest | null = null;
let manifestPromise: Promise<IllustrationsManifest> | null = null;

export async function loadIllustrationsManifest(): Promise<IllustrationsManifest> {
  if (cachedManifest) return cachedManifest;
  if (manifestPromise) return manifestPromise;

  manifestPromise = fetchAssetWithFallback('illustrations/manifest.json')
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to load illustrations manifest (${res.status})`);
      }
      const data = (await res.json()) as IllustrationsManifest;
      cachedManifest = data;
      return data;
    })
    .finally(() => {
      manifestPromise = null;
    });

  return manifestPromise;
}

function normalizeIllustrationSvgRoot(rawSvg: string, fallbackW: number, fallbackH: number, scopeId: string): {
  viewBox: string;
  svgMarkup: string;
} {
  let clean = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  const svgMatch = clean.match(/<svg\b([^>]*)>/i);
  const attrs = svgMatch?.[1] || '';
  const vbMatch = attrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  const viewBox = vbMatch ? vbMatch[1].trim() : `0 0 ${fallbackW || 400} ${fallbackH || 400}`;

  if (svgMatch) {
    let nextAttrs = attrs
      .replace(/\s+\bwidth="[^"]*"/gi, '')
      .replace(/\s+\bheight="[^"]*"/gi, '');
    if (!/\bviewBox="/i.test(nextAttrs)) {
      nextAttrs += ` viewBox="${viewBox}"`;
    }
    if (!/\bxmlns="/i.test(nextAttrs)) {
      nextAttrs += ' xmlns="http://www.w3.org/2000/svg"';
    }
    clean = clean.replace(/<svg\b[^>]*>/i, `<svg${nextAttrs}>`);
  }

  // Namespace inline <style> class selectors (e.g. .cls-1) so two vector illustrations on canvas never share rules.
  const clsSet = new Set<string>();
  for (const m of clean.matchAll(/\sclass="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) {
      if (c) clsSet.add(c);
    }
  }
  if (clsSet.size > 0) {
    const prefix = scopeId.replace(/[^a-zA-Z0-9_-]/g, '_');
    for (const cls of clsSet) {
      const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      clean = clean.replace(new RegExp(`\\.(${escaped})(?=[\\s,{:])`, 'g'), `.${prefix}-$1`);
    }
    clean = clean.replace(/\sclass="([^"]+)"/g, (_m, list) => {
      const mapped = list
        .split(/\s+/)
        .filter(Boolean)
        .map((c: string) => `${prefix}-${c}`)
        .join(' ');
      return ` class="${mapped}"`;
    });
  }

  return { viewBox, svgMarkup: clean };
}

export async function fetchIllustrationAsShapeSpec(item: IllustrationItem): Promise<StudioShapeSpec> {
  const { primary, fallback } = getAssetUrlPair(item.path);
  let res = await fetch(primary).catch(() => null);
  if (!res || !res.ok) {
    res = await fetch(fallback);
  }
  if (!res.ok) {
    throw new Error(`Could not load illustration ${item.label} (${res.status})`);
  }
  const rawSvg = await res.text();
  const { viewBox, svgMarkup } = normalizeIllustrationSvgRoot(
    rawSvg,
    item.width,
    item.height,
    `ill_${item.id}`
  );
  return {
    source: 'illustration',
    shapeId: item.id,
    label: item.label,
    category: item.category,
    viewBox,
    svgMarkup,
    colorMode: 'original',
  };
}
