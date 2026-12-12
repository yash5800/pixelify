import type { StudioLayer, StudioPage } from './studioTypes';

export interface UserKit {
  /** Optional custom name (e.g. "Acme Rebrand 2026"); empty defaults to "Your Kit". */
  name: string;
  primaryColor: string | null;
  accentColor: string | null;
  /** Custom saved color swatches ("Add your colors") for fonts, borders, and shapes. */
  colors: string[];
  backgroundColor: string | null;
  headingFont: string | null;
  bodyFont: string | null;
  updatedAt: number | null;
}

export const USER_KIT_STORAGE_KEY = 'pixelify.studio.your_kit.v1';

export const DEFAULT_USER_KIT: UserKit = {
  name: '',
  primaryColor: null,
  accentColor: null,
  colors: [],
  backgroundColor: null,
  headingFont: null,
  bodyFont: null,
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

export function normalizeUserKit(raw: unknown): UserKit {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_USER_KIT };
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.replace(/\s+/g, ' ').slice(0, 36) : '';
  const rawColors = Array.isArray(obj.colors) ? obj.colors : [];
  const colors = Array.from(
    new Set(rawColors.map(sanitizeHex).filter((c): c is string => Boolean(c)))
  ).slice(0, 16);

  return {
    name,
    primaryColor: sanitizeHex(obj.primaryColor),
    accentColor: sanitizeHex(obj.accentColor),
    colors,
    backgroundColor: sanitizeHex(obj.backgroundColor),
    headingFont: sanitizeFont(obj.headingFont),
    bodyFont: sanitizeFont(obj.bodyFont),
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : null,
  };
}

export function loadUserKit(): UserKit {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_KIT };
  try {
    const raw = window.localStorage.getItem(USER_KIT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_KIT };
    return normalizeUserKit(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_USER_KIT };
  }
}

export function saveUserKit(kit: UserKit): UserKit {
  const normalized = normalizeUserKit(kit);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(USER_KIT_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      /* localStorage quota/privacy mode is optional */
    }
  }
  return normalized;
}

export function getKitDisplayName(kit: Pick<UserKit, 'name'>): string {
  const custom = kit.name.trim();
  return custom || 'Your Kit';
}

export function hasAnyKitChoice(kit: UserKit): boolean {
  return Boolean(
    kit.primaryColor ||
      kit.accentColor ||
      kit.backgroundColor ||
      kit.headingFont ||
      kit.bodyFont ||
      kit.colors.length > 0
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
 * If only a heading font is chosen (no separate body font yet), all text layers shift.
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
 * Updates solid primitive shapes/lines/badges when primary color changes,
 * leaving icons, graphics/images, and text untouched unless changed separately.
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
