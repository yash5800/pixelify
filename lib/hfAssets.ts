import {
  resolveAssetCdnUrl,
  resolveHfAssetUrl as resolveSharedHfAssetUrl,
  shouldPreferLocalDevAssets,
} from './studioAssetsCdn';
import type { StudioShapeSpec } from './studioTypes';

export type HfCollectionId =
  | '3dicons'
  | '3dicons-models'
  | 'kitbitz-svg'
  | 'kitbitz-png'
  | 'fluent-emoji'
  | 'free-gophers-svg'
  | 'free-gophers-png'
  | 'open-doodles';

export interface HfAssetItem {
  id: string;
  collection: HfCollectionId;
  label: string;
  format: 'svg' | 'png' | 'fbx';
  path: string;
  url: string;
  /** Optional 3D model URL for interactive model3d layers (3dicons FBX). */
  modelUrl?: string;
  availableVariants?: Record<string, string>;
  iconId?: string;
  slug?: string;
  category: string;
  subCategory?: string;
  secondaryFilter?: string;
  width: number;
  height: number;
  searchText: string;
}

export interface HfCollectionData {
  id: HfCollectionId;
  title: string;
  license: string;
  primaryFilterLabel?: string;
  primaryFilters: { id: string; label: string }[];
  secondaryFilterLabel?: string;
  secondaryFilters?: { id: string; label: string }[];
  defaultPrimaryFilter?: string;
  defaultSecondaryFilter?: string;
  items: HfAssetItem[];
}

export interface HfRasterPayload {
  id: string;
  label: string;
  format: 'png' | 'svg';
  url: string;
  width: number;
  height: number;
}

function shouldPreferLocalAssets(): boolean {
  return shouldPreferLocalDevAssets();
}

export function resolveHfAssetUrl(relativePath: string): string {
  return resolveSharedHfAssetUrl(relativePath);
}

export function resolveHfCdnOnlyUrl(relativePath: string): string {
  return resolveAssetCdnUrl(relativePath);
}

function titleCase(raw: string): string {
  return raw
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const cache = new Map<HfCollectionId, HfCollectionData>();
const inflight = new Map<HfCollectionId, Promise<HfCollectionData>>();
const rawJsonCache = new Map<string, unknown>();
const rawJsonInflight = new Map<string, Promise<unknown>>();

function fetchManifestJson<T>(fileName: string): Promise<T> {
  if (rawJsonCache.has(fileName)) {
    return Promise.resolve(rawJsonCache.get(fileName) as T);
  }
  const existing = rawJsonInflight.get(fileName);
  if (existing) return existing as Promise<T>;

  const p = fetch(`/hf-assets/${fileName}`)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to load /hf-assets/${fileName} (${res.status})`);
      }
      const data = (await res.json()) as T;
      rawJsonCache.set(fileName, data);
      return data;
    })
    .finally(() => {
      rawJsonInflight.delete(fileName);
    });
  rawJsonInflight.set(fileName, p);
  return p;
}

interface ThreeDIconsModelsJson {
  items: [string, string, string, string, string, string, Record<string, string>?][];
}

interface ThreeDIconsJson {
  styles: string[];
  angles: string[];
  items: [string, string, string, string, string][];
}

interface KitbitzSvgJson {
  kits: string[];
  items: [string, string, string, string, string][];
}

interface KitbitzPngJson {
  kits: string[];
  items: [string, string, string, string, string][];
}

interface FluentEmojiJson {
  styles: string[];
  groups: string[];
  items: [string, string, string, string, string, 'png' | 'svg', string][];
}

interface FreeGophersJson {
  sections: string[];
  svg: [string, string, string][];
  png: [string, string, string][];
}

interface OpenDoodlesJson {
  items: [string, string][];
}

async function buildCollection(id: HfCollectionId): Promise<HfCollectionData> {
  switch (id) {
    case '3dicons-models': {
      const data = await fetchManifestJson<ThreeDIconsModelsJson>('3dicons-models.json');
      const items: HfAssetItem[] = data.items.map(
        ([iconId, slug, name, modelPath, previewPath, tags, rawVariants]) => {
          const availableVariants: Record<string, string> = {};
          if (rawVariants) {
            for (const [k, v] of Object.entries(rawVariants)) {
              availableVariants[k] = resolveHfAssetUrl(v);
            }
          }
          return {
            id: `3dmodel-${slug}`,
            collection: id,
            label: name,
            format: 'fbx',
            path: previewPath,
            url: resolveHfAssetUrl(previewPath),
            modelUrl: resolveHfAssetUrl(modelPath),
            availableVariants,
            iconId,
            slug,
            category: '3d',
            width: 2400,
            height: 2400,
            searchText: `${name} ${slug} ${tags}`.toLowerCase(),
          };
        }
      );
      return {
        id,
        title: '3D Icons · CC0',
        license: 'CC0-1.0',
        primaryFilters: [],
        items,
      };
    }

    case '3dicons': {
      const data = await fetchManifestJson<ThreeDIconsJson>('3dicons.json');
      const styleOrder = ['color', 'clay', 'gradient', 'premium'];
      const angleOrder = ['dynamic', 'front', 'iso'];
      const styles = [...data.styles].sort(
        (a, b) => (styleOrder.indexOf(a) + 1 || 99) - (styleOrder.indexOf(b) + 1 || 99)
      );
      const angles = [...data.angles].sort(
        (a, b) => (angleOrder.indexOf(a) + 1 || 99) - (angleOrder.indexOf(b) + 1 || 99)
      );
      const items: HfAssetItem[] = data.items.map(([slug, label, style, angle, p]) => ({
        id: `3dicons-${style}-${angle}-${slug}`,
        collection: id,
        label,
        format: 'png',
        path: p,
        url: resolveHfAssetUrl(p),
        category: style,
        secondaryFilter: angle,
        width: 2400,
        height: 2400,
        searchText: `${label} ${slug} ${style} ${angle}`.toLowerCase(),
      }));
      return {
        id,
        title: '3D Icons · CC0',
        license: 'CC0-1.0',
        primaryFilterLabel: '3D icon styles',
        primaryFilters: [
          { id: 'all', label: 'All' },
          ...styles.map((s) => ({ id: s, label: titleCase(s) })),
        ],
        defaultPrimaryFilter: 'color',
        secondaryFilterLabel: '3D icon angles',
        secondaryFilters: [
          { id: 'all', label: 'All angles' },
          ...angles.map((a) => ({ id: a, label: titleCase(a) })),
        ],
        defaultSecondaryFilter: 'dynamic',
        items,
      };
    }

    case 'kitbitz-svg': {
      const data = await fetchManifestJson<KitbitzSvgJson>('kitbitz-svg.json');
      const items: HfAssetItem[] = data.items.map(([assetId, label, kit, cat, p]) => ({
        id: `kb-svg-${assetId}`,
        collection: id,
        label,
        format: 'svg',
        path: p,
        url: resolveHfAssetUrl(p),
        category: kit,
        subCategory: cat || undefined,
        width: 400,
        height: 400,
        searchText: `${label} ${kit} ${cat}`.toLowerCase(),
      }));
      return {
        id,
        title: 'Kitbitz Vectors · CC0',
        license: 'CC0-1.0',
        primaryFilterLabel: 'Kitbitz kits',
        primaryFilters: [
          { id: 'all', label: 'All kits' },
          ...data.kits.map((k) => ({ id: k, label: titleCase(k.replace(/-kit$/i, '')) })),
        ],
        defaultPrimaryFilter: 'all',
        items,
      };
    }

    case 'kitbitz-png': {
      const data = await fetchManifestJson<KitbitzPngJson>('kitbitz-png.json');
      const items: HfAssetItem[] = data.items.map(([assetId, label, kit, fmt, p]) => ({
        id: `kb-png-${assetId}-${fmt}`,
        collection: id,
        label,
        format: 'png',
        path: p,
        url: resolveHfAssetUrl(p),
        category: kit,
        subCategory: fmt,
        width: fmt === 'png2x' ? 800 : 400,
        height: fmt === 'png2x' ? 800 : 400,
        searchText: `${label} ${kit} ${fmt}`.toLowerCase(),
      }));
      return {
        id,
        title: 'Kitbitz PNGs · CC0',
        license: 'CC0-1.0',
        primaryFilterLabel: 'Kitbitz PNG kits',
        primaryFilters: [
          { id: 'all', label: 'All kits' },
          ...data.kits.map((k) => ({ id: k, label: titleCase(k.replace(/-kit$/i, '')) })),
        ],
        defaultPrimaryFilter: 'all',
        items,
      };
    }

    case 'fluent-emoji': {
      const data = await fetchManifestJson<FluentEmojiJson>('fluent-emoji.json');
      const styleOrder = ['3d', 'color', 'flat', 'high-contrast'];
      const styles = [...data.styles].sort(
        (a, b) => (styleOrder.indexOf(a) + 1 || 99) - (styleOrder.indexOf(b) + 1 || 99)
      );
      const styleLabel = (s: string) =>
        s === '3d' ? '3D PNG' : s === 'high-contrast' ? 'High Contrast' : titleCase(s);
      const items: HfAssetItem[] = data.items.map(
        ([slug, label, style, skinTone, group, format, p]) => ({
          id: `fe-${style}-${skinTone}-${slug}`,
          collection: id,
          label: skinTone === 'default' ? label : `${label} (${titleCase(skinTone)})`,
          format,
          path: p,
          url: resolveHfAssetUrl(p),
          category: style,
          secondaryFilter: skinTone === 'default' ? 'default' : 'toned',
          subCategory: group || undefined,
          width: 256,
          height: 256,
          searchText: `${label} ${slug} ${style} ${skinTone} ${group}`.toLowerCase(),
        })
      );
      return {
        id,
        title: 'Fluent Emojis · MIT',
        license: 'MIT',
        primaryFilterLabel: 'Emoji styles',
        primaryFilters: styles.map((s) => ({ id: s, label: styleLabel(s) })),
        defaultPrimaryFilter: '3d',
        secondaryFilterLabel: 'Skin tones',
        secondaryFilters: [
          { id: 'default', label: 'Standard' },
          { id: 'all', label: 'All tones' },
        ],
        defaultSecondaryFilter: 'default',
        items,
      };
    }

    case 'free-gophers-svg':
    case 'free-gophers-png': {
      const data = await fetchManifestJson<FreeGophersJson>('free-gophers.json');
      const isSvg = id === 'free-gophers-svg';
      const rows = isSvg ? data.svg : data.png;
      const items: HfAssetItem[] = rows.map(([label, section, p], idx) => ({
        id: `${id}-${idx}`,
        collection: id,
        label,
        format: isSvg ? 'svg' : 'png',
        path: p,
        url: resolveHfAssetUrl(p),
        category: section,
        width: 512,
        height: 512,
        searchText: `${label} ${section}`.toLowerCase(),
      }));
      return {
        id,
        title: isSvg ? 'Free Gophers · CC0' : 'Free Gophers PNGs · CC0',
        license: 'CC0-1.0',
        primaryFilterLabel: 'Gophers sections',
        primaryFilters: [
          { id: 'all', label: 'All' },
          ...data.sections.map((s) => ({ id: s, label: titleCase(s) })),
        ],
        defaultPrimaryFilter: 'all',
        items,
      };
    }

    case 'open-doodles': {
      const data = await fetchManifestJson<OpenDoodlesJson>('open-doodles.json');
      const items: HfAssetItem[] = data.items.map(([label, p], idx) => ({
        id: `od-${idx}`,
        collection: id,
        label,
        format: 'svg',
        path: p,
        url: resolveHfAssetUrl(p),
        category: 'doodles',
        width: 1024,
        height: 768,
        searchText: label.toLowerCase(),
      }));
      return {
        id,
        title: 'Open Doodles · CC0',
        license: 'CC0-1.0',
        primaryFilters: [],
        items,
      };
    }
  }
}

export function loadHfCollection(id: HfCollectionId): Promise<HfCollectionData> {
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  const running = inflight.get(id);
  if (running) return running;
  const p = buildCollection(id)
    .then((res) => {
      cache.set(id, res);
      return res;
    })
    .finally(() => {
      inflight.delete(id);
    });
  inflight.set(id, p);
  return p;
}

function normalizeHfSvg(rawSvg: string, fallbackW: number, fallbackH: number, scopeId: string) {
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

export async function fetchHfSvgAsShapeSpec(item: HfAssetItem): Promise<StudioShapeSpec> {
  let res = await fetch(item.url).catch(() => null);
  if ((!res || !res.ok) && shouldPreferLocalAssets()) {
    res = await fetch(resolveHfCdnOnlyUrl(item.path)).catch(() => null);
  }
  if (!res || !res.ok) {
    throw new Error(`Could not fetch SVG ${item.label} (${res?.status ?? 'network error'})`);
  }
  const rawSvg = await res.text();
  if (
    /<script[\s/>]/i.test(rawSvg) ||
    /\son[a-zA-Z]+\s*=/i.test(rawSvg) ||
    /javascript\s*:/i.test(rawSvg) ||
    /<foreignObject[\s/>]/i.test(rawSvg)
  ) {
    throw new Error(`Blocked unsafe SVG markup in ${item.label}`);
  }
  const { viewBox, svgMarkup } = normalizeHfSvg(rawSvg, item.width, item.height, `hf_${item.id}`);
  return {
    source: 'illustration',
    shapeId: item.id,
    label: item.label,
    category: item.subCategory || item.category,
    viewBox,
    svgMarkup,
    colorMode: 'original',
  };
}
