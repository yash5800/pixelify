import type { IconDef } from '@kineticons/core';
import { fetchAssetWithFallback } from './studioAssetsCdn';
import type {
  AnimatedIconSource,
  AnimatedIconSpec,
} from './studioTypes';

export interface KubaiJsonIconData {
  name: string;
  markup: string;
  viewBox?: string;
  tone?: string;
}

export interface AnimatedIconCatalogItem {
  id: string;
  source: AnimatedIconSource;
  packageKey: string;
  label: string;
  category: string;
}

export type AnimatedIconSourceFilter =
  | 'all'
  | 'kineticons'
  | 'kubai'
  | 'meteocons'
  | 'useanimations'
  | 'animateicons';

export const ANIMATED_ICON_SOURCE_FILTERS: {
  id: AnimatedIconSourceFilter;
  label: string;
  license: string;
}[] = [
  { id: 'all', label: 'All Packs', license: 'MIT' },
  { id: 'kineticons', label: 'Kineticons', license: 'MIT' },
  { id: 'kubai', label: 'Kubai Icons', license: 'MIT' },
  { id: 'meteocons', label: 'Meteocons Weather', license: 'MIT' },
  { id: 'useanimations', label: 'UseAnimations', license: 'MIT' },
  { id: 'animateicons', label: 'AnimateIcons', license: 'MIT' },
];

export const ANIMATED_ICON_SOURCE_LABELS: Record<AnimatedIconSource, string> = {
  kineticons: 'Kineticons',
  useanimations: 'UseAnimations',
  'animateicons-lucide': 'AnimateIcons · Lucide',
  'animateicons-huge': 'AnimateIcons · Huge',
  kubai: 'Kubai Icons',
  meteocons: 'Meteocons',
};

const SOURCE_CODE_MAP: Record<'k' | 'u' | 'l' | 'h' | 'b' | 'm', AnimatedIconSource> = {
  k: 'kineticons',
  u: 'useanimations',
  l: 'animateicons-lucide',
  h: 'animateicons-huge',
  b: 'kubai',
  m: 'meteocons',
};

export function normalizeAnimatedIconName(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/icon$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

let catalogPromise: Promise<AnimatedIconCatalogItem[]> | null = null;

export async function loadAnimatedIconCatalog(): Promise<AnimatedIconCatalogItem[]> {
  if (!catalogPromise) {
    catalogPromise = import('./animatedIconsCatalog').then(({ ANIMATED_ICON_TUPLES }) =>
      ANIMATED_ICON_TUPLES.map(([id, code, packageKey, label, category]) => ({
        id,
        source: SOURCE_CODE_MAP[code],
        packageKey,
        label,
        category,
      }))
    );
  }
  return catalogPromise;
}

export interface AnimatedIconColorCapabilities {
  primaryEditable: boolean;
  requiresMonoSwitch: boolean;
  secondaryLabel: string | null;
}

const USEANIMATIONS_FILL_ICONS = new Set([
  'loading2',
  'notification3',
  'thumbUp',
  'youtube2',
]);

function kineticonDefHasTone(def: IconDef | null): boolean {
  if (!def) return false;
  if ((def as { tile?: unknown }).tile) return true;
  const parts = (def as { parts?: Array<{ role?: string; tint?: unknown }> }).parts;
  return Array.isArray(parts) && parts.some((p) => p.role === 'body' || Boolean(p.tint));
}

export function getAnimatedIconColorCapabilities(
  spec: AnimatedIconSpec
): AnimatedIconColorCapabilities {
  if (spec.source === 'meteocons') {
    const isMono = meteoconStyleForVariant(spec.variant) === 'monochrome';
    return {
      primaryEditable: isMono,
      requiresMonoSwitch: !isMono,
      secondaryLabel: null,
    };
  }

  if (spec.source === 'kineticons') {
    const def = getCachedKineticonDef(spec.packageKey);
    const hasTone = spec.variant === 'duotone' && kineticonDefHasTone(def);
    return {
      primaryEditable: true,
      requiresMonoSwitch: false,
      secondaryLabel: hasTone ? 'Duotone Accent Fill' : null,
    };
  }

  if (spec.source === 'kubai') {
    const data = getCachedKubaiIconData(spec.packageKey);
    const hasBadge = Boolean(data && (data.markup.includes('--ki-b') || data.tone));
    return {
      primaryEditable: true,
      requiresMonoSwitch: false,
      secondaryLabel: hasBadge ? 'Badge / Accent Ink' : null,
    };
  }

  if (spec.source === 'useanimations') {
    return {
      primaryEditable: true,
      requiresMonoSwitch: false,
      secondaryLabel: USEANIMATIONS_FILL_ICONS.has(spec.packageKey) ? 'Secondary Fill' : null,
    };
  }

  return {
    primaryEditable: true,
    requiresMonoSwitch: false,
    secondaryLabel: null,
  };
}

export function createDefaultAnimatedIconSpec(item: AnimatedIconCatalogItem): AnimatedIconSpec {
  return {
    iconId: item.id,
    source: item.source,
    packageKey: item.packageKey,
    label: item.label,
    variant:
      item.source === 'kineticons' || item.source === 'meteocons' ? 'duotone' : 'outline',
    trigger: 'loop',
    strokeWidth: 1.75,
    speed: 1,
  };
}

export function filterAnimatedIcons(
  items: AnimatedIconCatalogItem[],
  opts: {
    query?: string;
    source?: AnimatedIconSourceFilter;
    category?: string;
  }
): AnimatedIconCatalogItem[] {
  const needle = (opts.query || '').trim().toLowerCase();
  const sourceFilter = opts.source || 'all';
  const category = opts.category || 'All';

  return items.filter((item) => {
    if (sourceFilter === 'kineticons' && item.source !== 'kineticons') return false;
    if (sourceFilter === 'kubai' && item.source !== 'kubai') return false;
    if (sourceFilter === 'meteocons' && item.source !== 'meteocons') return false;
    if (sourceFilter === 'useanimations' && item.source !== 'useanimations') return false;
    if (
      sourceFilter === 'animateicons' &&
      item.source !== 'animateicons-lucide' &&
      item.source !== 'animateicons-huge'
    ) {
      return false;
    }
    if (category !== 'All' && item.category !== category) return false;
    if (needle) {
      return (
        item.label.toLowerCase().includes(needle) ||
        item.packageKey.toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle)
      );
    }
    return true;
  });
}

const kineticonCache = new Map<string, IconDef>();
const kineticonShardCache = new Map<string, Promise<Record<string, IconDef> | null>>();
let kineticonIndexPromise: Promise<Record<string, string> | null> | null = null;
const KINETICONS_ASSET_BASE = (
  process.env.NEXT_PUBLIC_KINETICONS_CDN_URL || ''
).replace(/\/$/, '');

async function loadKineticonIndex(): Promise<Record<string, string> | null> {
  if (!kineticonIndexPromise) {
    kineticonIndexPromise = (async () => {
      if (typeof window === 'undefined') {
        try {
          const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
            import('node:fs'),
            import('node:path'),
          ]);
          const disk = [
            resolve(process.cwd(), 'Assets_uploaded/kineticons/index.json'),
            resolve(process.cwd(), 'public/kineticons/index.json'),
          ].find((p) => existsSync(p));
          if (disk) return JSON.parse(readFileSync(disk, 'utf8')) as Record<string, string>;
        } catch {
          return null;
        }
        return null;
      }
      try {
        const res = KINETICONS_ASSET_BASE
          ? await fetch(`${KINETICONS_ASSET_BASE}/index.json`)
          : await fetchAssetWithFallback('kineticons/index.json');
        if (!res.ok) return null;
        return (await res.json()) as Record<string, string>;
      } catch {
        return null;
      }
    })();
    kineticonIndexPromise.then((res) => {
      if (!res) kineticonIndexPromise = null;
    });
  }
  return kineticonIndexPromise;
}

async function loadKineticonShard(shardName: string): Promise<Record<string, IconDef> | null> {
  const existing = kineticonShardCache.get(shardName);
  if (existing) return existing;

  const task = (async () => {
    let payload: Record<string, IconDef> | null = null;
    if (typeof window === 'undefined') {
      try {
        const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
          import('node:fs'),
          import('node:path'),
        ]);
        const disk = [
          resolve(process.cwd(), 'Assets_uploaded/kineticons', shardName),
          resolve(process.cwd(), 'public/kineticons', shardName),
        ].find((p) => existsSync(p));
        if (disk) payload = JSON.parse(readFileSync(disk, 'utf8')) as Record<string, IconDef>;
      } catch {
        payload = null;
      }
    } else {
      try {
        const res = KINETICONS_ASSET_BASE
          ? await fetch(`${KINETICONS_ASSET_BASE}/${shardName}`)
          : await fetchAssetWithFallback(`kineticons/${shardName}`);
        if (res.ok) payload = (await res.json()) as Record<string, IconDef>;
      } catch {
        payload = null;
      }
    }
    if (payload) {
      for (const [k, def] of Object.entries(payload)) {
        if (def && !kineticonCache.has(k)) kineticonCache.set(k, def);
      }
    } else {
      kineticonShardCache.delete(shardName);
    }
    return payload;
  })();

  kineticonShardCache.set(shardName, task);
  return task;
}

export function getCachedKineticonDef(packageKey: string): IconDef | null {
  return kineticonCache.get(packageKey) ?? null;
}

export async function loadKineticonDef(packageKey: string): Promise<IconDef | null> {
  const cached = kineticonCache.get(packageKey);
  if (cached) return cached;
  const index = await loadKineticonIndex();
  const shardName = index?.[packageKey];
  if (shardName) {
    const shard = await loadKineticonShard(shardName);
    const fromShard = shard?.[packageKey] ?? kineticonCache.get(packageKey);
    if (fromShard) return fromShard;
  }
  return null;
}

type UseAnimationsRuntime = {
  UseAnimations: typeof import('react-useanimations').default;
  icons: Record<string, import('react-useanimations').Animation>;
};
let useAnimationsRuntimeCache: UseAnimationsRuntime | null = null;
let useAnimationsRuntimePromise: Promise<UseAnimationsRuntime | null> | null = null;
const USEANIMATIONS_ASSET_URL = process.env.NEXT_PUBLIC_USEANIMATIONS_CDN_URL || '';

async function loadUseAnimationsIconsJson(): Promise<
  Record<string, import('react-useanimations').Animation> | null
> {
  if (typeof window === 'undefined') {
    try {
      const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
        import('node:fs'),
        import('node:path'),
      ]);
      const disk = [
        resolve(process.cwd(), 'Assets_uploaded/useanimations/icons.json'),
        resolve(process.cwd(), 'public/useanimations/icons.json'),
      ].find((p) => existsSync(p));
      if (disk) {
        return JSON.parse(readFileSync(disk, 'utf8')) as Record<
          string,
          import('react-useanimations').Animation
        >;
      }
    } catch {
      return null;
    }
    return null;
  }
  try {
    const res = USEANIMATIONS_ASSET_URL
      ? await fetch(USEANIMATIONS_ASSET_URL)
      : await fetchAssetWithFallback('useanimations/icons.json');
    if (!res.ok) return null;
    return (await res.json()) as Record<string, import('react-useanimations').Animation>;
  } catch {
    return null;
  }
}

export function getCachedUseAnimationsRuntime(): UseAnimationsRuntime | null {
  return useAnimationsRuntimeCache;
}

export async function loadUseAnimationsRuntime(): Promise<UseAnimationsRuntime | null> {
  if (useAnimationsRuntimeCache) return useAnimationsRuntimeCache;
  if (!useAnimationsRuntimePromise) {
    useAnimationsRuntimePromise = Promise.all([
      import('react-useanimations'),
      loadUseAnimationsIconsJson(),
    ])
      .then(([playerMod, icons]) => {
        if (!icons) {
          useAnimationsRuntimePromise = null;
          return null;
        }
        const runtime: UseAnimationsRuntime = {
          UseAnimations: playerMod.default,
          icons,
        };
        useAnimationsRuntimeCache = runtime;
        return runtime;
      })
      .catch(() => {
        useAnimationsRuntimePromise = null;
        return null;
      });
  }
  return useAnimationsRuntimePromise;
}

export interface AnimateIconRefHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnimateIconComp = React.ForwardRefExoticComponent<any>;

let lucideMapCache: Record<string, AnimateIconComp> | null = null;
let hugeMapCache: Record<string, AnimateIconComp> | null = null;
let lucideMapPromise: Promise<Record<string, AnimateIconComp> | null> | null = null;
let hugeMapPromise: Promise<Record<string, AnimateIconComp> | null> | null = null;

export function getCachedAnimateIconComponent(
  source: 'animateicons-lucide' | 'animateicons-huge',
  packageKey: string
): AnimateIconComp | null {
  const mod = source === 'animateicons-lucide' ? lucideMapCache : hugeMapCache;
  if (!mod) return null;
  return mod[packageKey] ?? mod[`${packageKey}Icon`] ?? null;
}

export async function loadAnimateIconComponent(
  source: 'animateicons-lucide' | 'animateicons-huge',
  packageKey: string
): Promise<AnimateIconComp | null> {
  const cached = getCachedAnimateIconComponent(source, packageKey);
  if (cached) return cached;

  if (source === 'animateicons-lucide') {
    if (!lucideMapPromise) {
      lucideMapPromise = import('@animateicons/react/lucide')
        .then((m) => {
          const rec = m as unknown as Record<string, AnimateIconComp>;
          lucideMapCache = rec;
          return rec;
        })
        .catch(() => {
          lucideMapPromise = null;
          return null;
        });
    }
    const mod = await lucideMapPromise;
    return mod?.[packageKey] ?? mod?.[`${packageKey}Icon`] ?? null;
  }
  if (!hugeMapPromise) {
    hugeMapPromise = import('@animateicons/react/huge')
      .then((m) => {
        const rec = m as unknown as Record<string, AnimateIconComp>;
        hugeMapCache = rec;
        return rec;
      })
      .catch(() => {
        hugeMapPromise = null;
        return null;
      });
  }
  const mod = await hugeMapPromise;
  return mod?.[packageKey] ?? mod?.[`${packageKey}Icon`] ?? null;
}

const kubaiDataCache = new Map<string, KubaiJsonIconData>();
const kubaiShardCache = new Map<string, Promise<Record<string, KubaiJsonIconData> | null>>();
let kubaiIndexPromise: Promise<Record<string, string> | null> | null = null;
const KUBAI_ASSET_BASE = (
  process.env.NEXT_PUBLIC_KUBAI_CDN_URL || ''
).replace(/\/$/, '');

async function loadKubaiIndex(): Promise<Record<string, string> | null> {
  if (!kubaiIndexPromise) {
    kubaiIndexPromise = (async () => {
      if (typeof window === 'undefined') {
        try {
          const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
            import('node:fs'),
            import('node:path'),
          ]);
          const disk = [
            resolve(process.cwd(), 'Assets_uploaded/kubai-icons/index.json'),
            resolve(process.cwd(), 'public/kubai-icons/index.json'),
          ].find((p) => existsSync(p));
          if (disk) return JSON.parse(readFileSync(disk, 'utf8')) as Record<string, string>;
        } catch {
          return null;
        }
        return null;
      }
      try {
        const res = KUBAI_ASSET_BASE
          ? await fetch(`${KUBAI_ASSET_BASE}/index.json`)
          : await fetchAssetWithFallback('kubai-icons/index.json');
        if (!res.ok) return null;
        return (await res.json()) as Record<string, string>;
      } catch {
        return null;
      }
    })();
    kubaiIndexPromise.then((res) => {
      if (!res) kubaiIndexPromise = null;
    });
  }
  return kubaiIndexPromise;
}

async function loadKubaiShard(shardName: string): Promise<Record<string, KubaiJsonIconData> | null> {
  const existing = kubaiShardCache.get(shardName);
  if (existing) return existing;

  const task = (async () => {
    let payload: Record<string, KubaiJsonIconData> | null = null;
    if (typeof window === 'undefined') {
      try {
        const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
          import('node:fs'),
          import('node:path'),
        ]);
        const disk = [
          resolve(process.cwd(), 'Assets_uploaded/kubai-icons', shardName),
          resolve(process.cwd(), 'public/kubai-icons', shardName),
        ].find((p) => existsSync(p));
        if (disk) {
          payload = JSON.parse(readFileSync(disk, 'utf8')) as Record<string, KubaiJsonIconData>;
        }
      } catch {
        payload = null;
      }
    } else {
      try {
        const res = KUBAI_ASSET_BASE
          ? await fetch(`${KUBAI_ASSET_BASE}/${shardName}`)
          : await fetchAssetWithFallback(`kubai-icons/${shardName}`);
        if (res.ok) payload = (await res.json()) as Record<string, KubaiJsonIconData>;
      } catch {
        payload = null;
      }
    }
    if (payload) {
      for (const [k, item] of Object.entries(payload)) {
        if (item && !kubaiDataCache.has(k)) kubaiDataCache.set(k, item);
      }
    } else {
      kubaiShardCache.delete(shardName);
    }
    return payload;
  })();

  kubaiShardCache.set(shardName, task);
  return task;
}

export function getCachedKubaiIconData(packageKey: string): KubaiJsonIconData | null {
  return kubaiDataCache.get(packageKey) ?? null;
}

export async function loadKubaiIconData(packageKey: string): Promise<KubaiJsonIconData | null> {
  const cached = kubaiDataCache.get(packageKey);
  if (cached) return cached;
  const index = await loadKubaiIndex();
  const shardName = index?.[packageKey];
  if (shardName) {
    const shard = await loadKubaiShard(shardName);
    const fromShard = shard?.[packageKey] ?? kubaiDataCache.get(packageKey);
    if (fromShard) return fromShard;
  }
  return null;
}

export const METEOCONS_ASSET_BASE = (
  process.env.NEXT_PUBLIC_METEOCONS_CDN_URL || ''
).replace(/\/$/, '');

export function meteoconStyleForVariant(
  variant: AnimatedIconSpec['variant']
): 'fill' | 'flat' | 'monochrome' {
  if (variant === 'filled') return 'flat';
  if (variant === 'outline') return 'monochrome';
  return 'fill';
}

const meteoconTextCache = new Map<string, string>();
const meteoconCache = new Map<string, Promise<string | null>>();
const meteoconShardCache = new Map<string, Promise<Record<string, string> | null>>();
let meteoconShardIndexPromise: Promise<Record<string, string> | null> | null = null;

async function loadMeteoconShardIndex(): Promise<Record<string, string> | null> {
  if (!meteoconShardIndexPromise) {
    meteoconShardIndexPromise = (async () => {
      if (typeof window === 'undefined') {
        try {
          const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
            import('node:fs'),
            import('node:path'),
          ]);
          const disk = [
            resolve(process.cwd(), 'Assets_uploaded/meteocons/shards/index.json'),
            resolve(process.cwd(), 'public/meteocons/shards/index.json'),
          ].find((p) => existsSync(p));
          if (disk) return JSON.parse(readFileSync(disk, 'utf8')) as Record<string, string>;
        } catch {
          return null;
        }
        return null;
      }
      try {
        const res = METEOCONS_ASSET_BASE
          ? await fetch(`${METEOCONS_ASSET_BASE}/shards/index.json`)
          : await fetchAssetWithFallback('meteocons/shards/index.json');
        if (!res.ok) return null;
        return (await res.json()) as Record<string, string>;
      } catch {
        return null;
      }
    })();
    meteoconShardIndexPromise.then((res) => {
      if (!res) meteoconShardIndexPromise = null;
    });
  }
  return meteoconShardIndexPromise;
}

async function loadMeteoconShard(
  style: 'fill' | 'flat' | 'monochrome',
  chunkIdx: string
): Promise<Record<string, string> | null> {
  const key = `${style}:${chunkIdx}`;
  const existing = meteoconShardCache.get(key);
  if (existing) return existing;

  const task = (async () => {
    let payload: Record<string, string> | null = null;
    if (typeof window === 'undefined') {
      try {
        const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
          import('node:fs'),
          import('node:path'),
        ]);
        const disk = [
          resolve(process.cwd(), 'Assets_uploaded/meteocons/shards', `${style}-${chunkIdx}.json`),
          resolve(process.cwd(), 'public/meteocons/shards', `${style}-${chunkIdx}.json`),
        ].find((p) => existsSync(p));
        if (disk) payload = JSON.parse(readFileSync(disk, 'utf8')) as Record<string, string>;
      } catch {
        payload = null;
      }
    } else {
      try {
        const res = METEOCONS_ASSET_BASE
          ? await fetch(`${METEOCONS_ASSET_BASE}/shards/${style}-${chunkIdx}.json`)
          : await fetchAssetWithFallback(`meteocons/shards/${style}-${chunkIdx}.json`);
        if (res.ok) payload = (await res.json()) as Record<string, string>;
      } catch {
        payload = null;
      }
    }
    if (payload) {
      for (const [slug, svg] of Object.entries(payload)) {
        if (svg && !meteoconTextCache.has(`${style}:${slug}`)) {
          meteoconTextCache.set(`${style}:${slug}`, svg);
        }
      }
    } else {
      meteoconShardCache.delete(key);
    }
    return payload;
  })();

  meteoconShardCache.set(key, task);
  return task;
}

export function getCachedMeteoconSvgRaw(
  packageKey: string,
  style: 'fill' | 'flat' | 'monochrome'
): string | null {
  return meteoconTextCache.get(`${style}:${packageKey}`) ?? null;
}

export async function loadMeteoconSvgRaw(
  packageKey: string,
  style: 'fill' | 'flat' | 'monochrome'
): Promise<string | null> {
  const cacheKey = `${style}:${packageKey}`;
  const syncText = meteoconTextCache.get(cacheKey);
  if (syncText !== undefined) return syncText;

  const existing = meteoconCache.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    const index = await loadMeteoconShardIndex();
    const chunkIdx = index?.[packageKey];
    if (chunkIdx) {
      const shard = await loadMeteoconShard(style, chunkIdx);
      const fromShard = shard?.[packageKey] ?? meteoconTextCache.get(cacheKey);
      if (fromShard) return fromShard;
    }

    let text: string | null = null;
    if (typeof window === 'undefined') {
      try {
        const [{ readFileSync, existsSync }, { resolve }] = await Promise.all([
          import('node:fs'),
          import('node:path'),
        ]);
        const disk = [
          resolve(process.cwd(), 'Assets_uploaded/meteocons', style, `${packageKey}.svg`),
          resolve(process.cwd(), 'public/meteocons', style, `${packageKey}.svg`),
        ].find((p) => existsSync(p));
        if (disk) text = readFileSync(disk, 'utf8');
      } catch {
        text = null;
      }
    } else {
      try {
        const res = METEOCONS_ASSET_BASE
          ? await fetch(`${METEOCONS_ASSET_BASE}/${style}/${packageKey}.svg`)
          : await fetchAssetWithFallback(`meteocons/${style}/${packageKey}.svg`);
        if (res.ok) text = await res.text();
      } catch {
        text = null;
      }
    }
    if (text) {
      meteoconTextCache.set(cacheKey, text);
    } else {
      meteoconCache.delete(cacheKey);
    }
    return text;
  })();
  meteoconCache.set(cacheKey, task);
  return task;
}

function withSvgBox(
  rawSvg: string,
  widthVal: string,
  heightVal: string,
  ensureXmlns = false
): string {
  return rawSvg.trim().replace(/<svg\b([^>]*)>/i, (_, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth=["'][^"']*["']/gi, '')
      .replace(/\sheight=["'][^"']*["']/gi, '');
    const xmlnsAttr = ensureXmlns && !/\sxmlns=/i.test(cleaned) ? ' xmlns="http://www.w3.org/2000/svg"' : '';
    return `<svg${xmlnsAttr} width="${widthVal}" height="${heightVal}"${cleaned}>`;
  });
}

export function customizeMeteoconSvg(
  rawSvg: string,
  opts: {
    sizeCss: string;
    color: string;
    style: 'fill' | 'flat' | 'monochrome';
    animated: boolean;
    speed: number;
    uniqueScope?: string;
  }
): string {
  let svg = rawSvg.trim();
  if (opts.uniqueScope) {
    const scope = opts.uniqueScope.replace(/[^a-z0-9_-]/gi, '');
    if (scope) {
      const refIds = new Set<string>();
      for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) refIds.add(m[1]);
      for (const m of svg.matchAll(/(?:xlink:)?href=["']#([^"']+)["']/g)) refIds.add(m[1]);
      for (const refId of refIds) {
        const scopedId = `${refId}_${scope}`;
        const esc = refId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        svg = svg
          .replace(new RegExp(`id=(["'])${esc}\\1`, 'g'), `id="${scopedId}"`)
          .replace(new RegExp(`url\\(#${esc}\\)`, 'g'), `url(#${scopedId})`)
          .replace(new RegExp(`((?:xlink:)?href=)(["'])#${esc}\\2`, 'g'), `$1"${scopedId ? `#${scopedId}` : ''}"`);
      }
    }
  }
  svg = withSvgBox(svg, opts.sizeCss, opts.sizeCss);

  if (opts.style === 'monochrome') {
    svg = svg
      .replace(/stroke="black"/gi, `stroke="${opts.color}"`)
      .replace(/fill="black"/gi, `fill="${opts.color}"`)
      .replace(/stroke="#000(?:000)?"/gi, `stroke="${opts.color}"`)
      .replace(/fill="#000(?:000)?"/gi, `fill="${opts.color}"`)
      .replace(/stroke="rgb\(0,\s*0,\s*0\)"/gi, `stroke="${opts.color}"`)
      .replace(/fill="rgb\(0,\s*0,\s*0\)"/gi, `fill="${opts.color}"`);
  }

  if (!opts.animated) {
    svg = svg
      .replace(/<animateTransform[\s\S]*?(?:\/>|<\/animateTransform>)/gi, '')
      .replace(/<animate[\s\S]*?(?:\/>|<\/animate>)/gi, '');
  } else if (opts.speed !== 1) {
    const spd = Math.max(0.25, opts.speed || 1);
    svg = svg.replace(/dur="([\d.]+)s"/gi, (_, secs) => {
      const next = Math.max(0.25, Number(secs) / spd);
      return `dur="${next.toFixed(2)}s"`;
    });
  }
  return svg;
}

function colorizeSvgMarkup(
  rawSvg: string,
  primaryColor: string,
  sizePx: number,
  secondaryColor?: string
): string {
  // Ensure explicit pixel box and xmlns only on the root <svg> tag (never inside <mask>/<clipPath>/<rect>)
  let out = withSvgBox(rawSvg, String(sizePx), String(sizePx), true);

  if (secondaryColor) {
    out = out.replace(
      '</style>',
      `.ki-tone{fill:${secondaryColor}!important;fill-opacity:0.35!important;}</style>`
    );
  }
  return out.replace(/currentColor/g, primaryColor);
}

const FALLBACK_SPINNER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9" stroke-opacity="0.25"/><path d="M21 12a9 9 0 0 0-9-9"/></svg>`;

/**
 * Produces SVG markup for export (PNG/JPEG/WebP/PDF still frame or animated SVG).
 */
export async function resolveAnimatedIconSvgMarkup(
  spec: AnimatedIconSpec,
  primaryColor: string,
  sizePx: number,
  animatedForSvgExport: boolean,
  layerId?: string
): Promise<string | null> {
  const safeSize = Math.max(16, Math.round(sizePx));

  if (spec.source === 'kineticons') {
    const [{ toSvg }, def] = await Promise.all([
      import('@kineticons/core'),
      loadKineticonDef(spec.packageKey),
    ]);
    if (!def) return null;
    const raw = toSvg(
      def,
      {
        variant: spec.variant,
        size: safeSize,
        strokeWidth: spec.strokeWidth || 1.75,
        trigger: spec.trigger,
      },
      animatedForSvgExport
    );
    return colorizeSvgMarkup(raw, primaryColor, safeSize, spec.secondaryColor);
  }

  if (spec.source === 'meteocons') {
    const style = meteoconStyleForVariant(spec.variant);
    const raw = await loadMeteoconSvgRaw(spec.packageKey, style);
    if (!raw) return null;
    const customized = customizeMeteoconSvg(raw, {
      sizeCss: String(safeSize),
      color: primaryColor,
      style,
      animated: animatedForSvgExport && spec.trigger !== 'none',
      speed: spec.speed || 1,
      uniqueScope: layerId || spec.packageKey,
    });
    return colorizeSvgMarkup(customized, primaryColor, safeSize);
  }

  // Try snapshotting currently mounted DOM <svg> for live UseAnimations / AnimateIcons
  if (layerId && typeof document !== 'undefined') {
    const domSvg = document.querySelector(`[data-animated-icon-layer="${layerId}"] svg`);
    if (domSvg) {
      return colorizeSvgMarkup(domSvg.outerHTML, primaryColor, safeSize, spec.secondaryColor);
    }
  }

  if (spec.source === 'useanimations') {
    const { USE_ANIMATIONS_SVG_MAP } = await import('./useAnimationsSvg');
    const firstSvg = USE_ANIMATIONS_SVG_MAP[spec.packageKey];
    return colorizeSvgMarkup(
      firstSvg || FALLBACK_SPINNER_SVG,
      primaryColor,
      safeSize,
      spec.secondaryColor
    );
  }

  if (spec.source === 'kubai') {
    const data = await loadKubaiIconData(spec.packageKey);
    if (!data) return null;
    const prefix = `kexp${spec.packageKey.replace(/[^a-z0-9]/gi, '')}`;
    const viewBox = data.viewBox || '0 -3 31 31';
    const badgeColor = spec.secondaryColor || data.tone;
    const inner = (data.markup || '')
      .replace(/__K__/g, prefix)
      .replace(/var\(--ki-c,currentColor\)/g, primaryColor)
      .replace(/var\(--ki-e,var\(--ki-c,currentColor\)\)/g, primaryColor)
      .replace(/var\(--ki-e,([^)]+)\)/g, primaryColor)
      .replace(/var\(--ki-w,([^)]+)\)/g, primaryColor)
      .replace(/var\(--ki-b,([^)]+)\)/g, (_, fallback: string) => badgeColor || fallback);
    const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${safeSize}" height="${safeSize}" fill="none" style="color:${primaryColor}">${inner}</svg>`;
    return colorizeSvgMarkup(raw, primaryColor, safeSize, spec.secondaryColor);
  }

  // Fallback for offscreen AnimateIcons pages during multi-page export in browser
  if (typeof document !== 'undefined') {
    const Comp = await loadAnimateIconComponent(spec.source, spec.packageKey);
    if (Comp) {
      const [{ createElement }, { createRoot }, { flushSync }] = await Promise.all([
        import('react'),
        import('react-dom/client'),
        import('react-dom'),
      ]);
      const host = document.createElement('div');
      const root = createRoot(host);
      try {
        flushSync(() => {
          root.render(
            createElement(Comp, {
              size: safeSize,
              color: primaryColor,
              isAnimated: false,
            })
          );
        });
        const svgEl = host.querySelector('svg');
        if (svgEl) {
          return colorizeSvgMarkup(svgEl.outerHTML, primaryColor, safeSize);
        }
      } finally {
        root.unmount();
      }
    }
  }

  return null;
}
