import type { StudioLayer, StudioPage } from './studioTypes';

export interface UserKitLogo {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
}

export interface UserKit {
  id: string;
  /** Optional custom name (e.g. "Acme Rebrand 2026"); empty defaults to "Your Kit". */
  name: string;
  primaryColor: string | null;
  accentColor: string | null;
  /** Custom saved color swatches ("Add your colors") for fonts, borders, and shapes. */
  colors: string[];
  backgroundColor: string | null;
  headingFont: string | null;
  bodyFont: string | null;
  logos: UserKitLogo[];
  updatedAt: number | null;
}

export interface UserKitCollection {
  activeKitId: string;
  kits: UserKit[];
}

export const USER_KIT_STORAGE_KEY = 'pixelify.studio.your_kit.v1';
export const USER_KITS_COLLECTION_KEY = 'pixelify.studio.your_kits.v2';

export function createKitId(): string {
  return `kit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_USER_KIT: UserKit = {
  id: 'default-kit',
  name: '',
  primaryColor: null,
  accentColor: null,
  colors: [],
  backgroundColor: null,
  headingFont: null,
  bodyFont: null,
  logos: [],
  updatedAt: null,
};

function sanitizeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^#[0-9a-f]{3,8}$/i.test(trimmed) ? trimmed : null;
}

function sanitizeFont(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 80 ? trimmed : null;
}

function sanitizeLogos(raw: unknown): UserKitLogo[] {
  if (!Array.isArray(raw)) return [];
  const out: UserKitLogo[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.dataUrl !== 'string' || !obj.dataUrl.startsWith('data:image/')) continue;
    out.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : createKitId(),
      name: typeof obj.name === 'string' ? obj.name.slice(0, 60) : 'Logo',
      dataUrl: obj.dataUrl,
      mimeType: typeof obj.mimeType === 'string' ? obj.mimeType : 'image/png',
    });
    if (out.length >= 12) break;
  }
  return out;
}

export function normalizeUserKit(raw: unknown, fallbackId?: string): UserKit {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_KIT, id: fallbackId || 'default-kit' };
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallbackId || createKitId();
  const name = typeof obj.name === 'string' ? obj.name.replace(/\s+/g, ' ').slice(0, 36) : '';
  const rawColors = Array.isArray(obj.colors) ? obj.colors : [];
  const colors = Array.from(
    new Set(rawColors.map(sanitizeHex).filter((c): c is string => Boolean(c)))
  ).slice(0, 16);

  return {
    id,
    name,
    primaryColor: sanitizeHex(obj.primaryColor),
    accentColor: sanitizeHex(obj.accentColor),
    colors,
    backgroundColor: sanitizeHex(obj.backgroundColor),
    headingFont: sanitizeFont(obj.headingFont),
    bodyFont: sanitizeFont(obj.bodyFont),
    logos: sanitizeLogos(obj.logos),
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : null,
  };
}

export function createNewKit(name = 'New Kit'): UserKit {
  return {
    ...DEFAULT_USER_KIT,
    id: createKitId(),
    name: name.replace(/\s+/g, ' ').trim().slice(0, 36),
    colors: [],
    logos: [],
    updatedAt: Date.now(),
  };
}

export function loadUserKitCollection(): UserKitCollection {
  if (typeof window === 'undefined') {
    return { activeKitId: DEFAULT_USER_KIT.id, kits: [{ ...DEFAULT_USER_KIT }] };
  }
  try {
    const rawV2 = window.localStorage.getItem(USER_KITS_COLLECTION_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as { activeKitId?: unknown; kits?: unknown };
      const kits = Array.isArray(parsed.kits)
        ? parsed.kits.map((k, idx) => normalizeUserKit(k, idx === 0 ? 'default-kit' : undefined))
        : [];
      if (kits.length > 0) {
        const activeKitId =
          typeof parsed.activeKitId === 'string' && kits.some((k) => k.id === parsed.activeKitId)
            ? parsed.activeKitId
            : kits[0].id;
        return { activeKitId, kits };
      }
    }

    // One-time seamless migration from legacy single-kit v1 storage
    const rawV1 = window.localStorage.getItem(USER_KIT_STORAGE_KEY);
    if (rawV1) {
      const migrated = normalizeUserKit(JSON.parse(rawV1), 'default-kit');
      const col: UserKitCollection = { activeKitId: migrated.id, kits: [migrated] };
      saveUserKitCollection(col);
      return col;
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { activeKitId: DEFAULT_USER_KIT.id, kits: [{ ...DEFAULT_USER_KIT }] };
}

export function saveUserKitCollection(collection: UserKitCollection): UserKitCollection {
  const kits =
    collection.kits.length > 0
      ? collection.kits.map((k, idx) => normalizeUserKit(k, idx === 0 ? 'default-kit' : undefined))
      : [{ ...DEFAULT_USER_KIT }];
  const activeKitId = kits.some((k) => k.id === collection.activeKitId)
    ? collection.activeKitId
    : kits[0].id;
  const normalized: UserKitCollection = { activeKitId, kits };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(USER_KITS_COLLECTION_KEY, JSON.stringify(normalized));
      // Mirror active kit to v1 key for any legacy readers
      const active = kits.find((k) => k.id === activeKitId) || kits[0];
      window.localStorage.setItem(USER_KIT_STORAGE_KEY, JSON.stringify(active));
    } catch {
      /* quota/privacy mode */
    }
  }
  return normalized;
}

export function getActiveKit(collection: UserKitCollection): UserKit {
  return (
    collection.kits.find((k) => k.id === collection.activeKitId) ||
    collection.kits[0] ||
    DEFAULT_USER_KIT
  );
}

export function deleteKitFromCollection(
  collection: UserKitCollection,
  kitId: string
): UserKitCollection {
  if (collection.kits.length <= 1) {
    const fresh: UserKit = { ...DEFAULT_USER_KIT, id: collection.kits[0]?.id || 'default-kit' };
    return saveUserKitCollection({ activeKitId: fresh.id, kits: [fresh] });
  }
  const remaining = collection.kits.filter((k) => k.id !== kitId);
  const activeKitId =
    collection.activeKitId === kitId ? remaining[0].id : collection.activeKitId;
  return saveUserKitCollection({ activeKitId, kits: remaining });
}

export function loadUserKit(): UserKit {
  return getActiveKit(loadUserKitCollection());
}

export function saveUserKit(kit: UserKit): UserKit {
  const col = loadUserKitCollection();
  const normalized = normalizeUserKit(kit, kit.id || col.activeKitId);
  const exists = col.kits.some((k) => k.id === normalized.id);
  const nextKits = exists
    ? col.kits.map((k) => (k.id === normalized.id ? normalized : k))
    : [...col.kits, normalized];
  saveUserKitCollection({ activeKitId: normalized.id, kits: nextKits });
  return normalized;
}

export function exportKitToJson(kit: UserKit): string {
  return JSON.stringify(
    {
      schema: 'pixelify.brand-kit.v1',
      exportedAt: new Date().toISOString(),
      kit: normalizeUserKit(kit, kit.id),
    },
    null,
    2
  );
}

export function importKitFromJson(jsonText: string): UserKit | null {
  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const candidate = parsed && typeof parsed.kit === 'object' ? parsed.kit : parsed;
    const normalized = normalizeUserKit(candidate, createKitId());
    return { ...normalized, id: createKitId(), updatedAt: Date.now() };
  } catch {
    return null;
  }
}

export function getKitDisplayName(kit: Pick<UserKit, 'name'>, fallbackIndex?: number): string {
  const custom = kit.name.trim();
  if (custom) return custom;
  return fallbackIndex !== undefined && fallbackIndex > 0
    ? `Kit ${fallbackIndex + 1}`
    : 'Your Kit';
}

export function hasAnyKitChoice(kit: UserKit): boolean {
  return Boolean(
    kit.primaryColor ||
      kit.accentColor ||
      kit.backgroundColor ||
      kit.headingFont ||
      kit.bodyFont ||
      kit.colors.length > 0 ||
      kit.logos.length > 0
  );
}

export function isHeadingTextLayer(layer: StudioLayer): boolean {
  if (layer.kind !== 'text') return false;
  if ((layer.fontSize ?? 24) >= 32) return true;
  if (layer.bold) return true;
  return ['700', '800', 'bold', '900'].includes(String(layer.fontWeight || '').toLowerCase());
}

/**
 * Updates only the active page's background color — never touches fonts,
 * icons, graphics, or shapes.
 */
export function propagateKitBackgroundToPages(
  pages: StudioPage[],
  pageIndex: number,
  backgroundColor: string
): StudioPage[] {
  return pages.map((page, idx) =>
    idx === pageIndex ? { ...page, background: backgroundColor } : page
  );
}

/**
 * Propagates heading/body font selections live across text layers in the current project.
 */
export function propagateKitFontToPages(
  pages: StudioPage[],
  role: 'heading' | 'body',
  fontFamily: string,
  hasSeparateBodyFont: boolean
): StudioPage[] {
  return pages.map((page) => ({
    ...page,
    layers: page.layers.map((layer) => {
      if (layer.kind !== 'text') return layer;
      if (role === 'heading') {
        if (!hasSeparateBodyFont || isHeadingTextLayer(layer)) {
          return { ...layer, fontFamily };
        }
        return layer;
      }
      if (!isHeadingTextLayer(layer)) {
        return { ...layer, fontFamily };
      }
      return layer;
    }),
  }));
}

/**
 * Updates solid primitive shapes/lines/badges when primary color changes.
 */
export function propagateKitPrimaryColorToPages(
  pages: StudioPage[],
  nextColor: string,
  prevColor: string | null
): StudioPage[] {
  const prevLower = prevColor?.toLowerCase() ?? null;
  return pages.map((page) => ({
    ...page,
    layers: page.layers.map((layer) => {
      const isSolidPrimitive =
        layer.kind === 'rect' ||
        layer.kind === 'circle' ||
        layer.kind === 'line' ||
        (layer.kind === 'element' && layer.elementType === 'badge');
      if (!isSolidPrimitive) return layer;
      if (prevLower && layer.color.toLowerCase() !== prevLower) return layer;
      return { ...layer, color: nextColor };
    }),
  }));
}

/**
 * One-click apply of an entire kit to the current page.
 */
export function applyKitToPage(
  pages: StudioPage[],
  pageIndex: number,
  kit: UserKit
): StudioPage[] {
  return pages.map((page, idx) => {
    if (idx !== pageIndex) return page;
    const nextBg = kit.backgroundColor || page.background;
    const nextLayers = page.layers.map((layer) => {
      if (layer.kind === 'text') {
        const heading = isHeadingTextLayer(layer);
        const fontFamily = heading
          ? kit.headingFont || kit.bodyFont || layer.fontFamily
          : kit.bodyFont || kit.headingFont || layer.fontFamily;
        const color =
          heading && kit.primaryColor ? kit.primaryColor : layer.color;
        return { ...layer, fontFamily, color };
      }
      if (
        kit.primaryColor &&
        (layer.kind === 'rect' ||
          layer.kind === 'circle' ||
          layer.kind === 'line' ||
          (layer.kind === 'element' && layer.elementType === 'badge'))
      ) {
        return { ...layer, color: kit.primaryColor };
      }
      return layer;
    });
    return { ...page, background: nextBg, layers: nextLayers };
  });
}
