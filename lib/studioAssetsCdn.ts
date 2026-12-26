export const DEFAULT_ASSETS_CDN_BASE =
  'https://huggingface.co/datasets/Pixelify/assets/resolve/main';

export const ASSETS_CDN_BASE = (
  process.env.NEXT_PUBLIC_ASSETS_CDN_URL || DEFAULT_ASSETS_CDN_BASE
).replace(/\/$/, '');

/**
 * Encode each path segment individually so spaces and @2x suffixes resolve
 * reliably against both local dev (/api/local-assets/...) and Hugging Face Datasets.
 */
export function encodeAssetSegments(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return clean
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function resolveAssetCdnUrl(relativePath: string): string {
  return `${ASSETS_CDN_BASE}/${encodeAssetSegments(relativePath)}`;
}

export function resolveLocalAssetUrl(relativePath: string): string {
  return `/${encodeAssetSegments(relativePath)}`;
}

export function shouldPreferLocalDevAssets(): boolean {
  return (
    typeof window !== 'undefined' &&
    process.env.NEXT_PUBLIC_USE_LOCAL_ASSETS === '1' &&
    !process.env.NEXT_PUBLIC_ASSETS_CDN_URL &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  );
}

/**
 * Resolve an HF-hosted asset path to /api/local-assets/... during localhost dev
 * (when NEXT_PUBLIC_ASSETS_CDN_URL is unset) and directly to HF Datasets in production.
 */
export function resolveHfAssetUrl(relativePath: string): string {
  if (shouldPreferLocalDevAssets()) {
    return `/api/local-assets/${encodeAssetSegments(relativePath)}`;
  }
  return resolveAssetCdnUrl(relativePath);
}

/**
 * Primary + fallback URL pair so local dev reads local folders immediately if present,
 * and falls back seamlessly to Hugging Face CDN once local heavy folders are moved/deleted.
 */
export function getAssetUrlPair(relativePath: string): { primary: string; fallback: string } {
  const localDevUrl = `/api/local-assets/${encodeAssetSegments(relativePath)}`;
  const cdnUrl = resolveAssetCdnUrl(relativePath);
  if (shouldPreferLocalDevAssets()) {
    return { primary: localDevUrl, fallback: cdnUrl };
  }
  return { primary: cdnUrl, fallback: resolveLocalAssetUrl(relativePath) };
}

export async function fetchAssetWithFallback(
  relativePath: string,
  init?: RequestInit
): Promise<Response> {
  const { primary, fallback } = getAssetUrlPair(relativePath);
  const first = await fetch(primary, init).catch(() => null);
  if (first && first.ok) return first;
  const second = await fetch(fallback, init);
  return second;
}

const LEGACY_PREFIX_MAP: readonly [string, string][] = [
  ['/packs/audio/canvix-sfx/', 'packs/canvix-sfx/'],
  ['/packs/audio/doory-audio-library/', 'packs/doory-audio-library/'],
  ['/packs/photos/', 'packs/doory-photos/'],
  ['/bgremove/stock/', 'bgremove/stock/'],
  ['/template-assets/', 'template-assets/'],
  ['/mockup-photos/', 'mockup-photos/'],
  ['/model3d/', 'model3d/'],
  ['/illustrations/', 'illustrations/'],
  ['/icon-library/', 'icon-library/'],
  ['/shapes/', 'shapes-packs/'],
  ['/meteocons/', 'meteocons/'],
  ['/kubai-icons/', 'kubai-icons/'],
  ['/kineticons/', 'kineticons/'],
  ['/useanimations/', 'useanimations/'],
  ['/pixabots-pack/', 'pixabots-pack/'],
];

/** Map legacy root-relative asset paths (e.g. from saved projects or templates) to their HF dataset paths. */
export function mapLegacyLocalAssetToHfPath(rawUrl: string): string | null {
  if (!rawUrl || !rawUrl.startsWith('/')) return null;
  if (rawUrl.startsWith('/api/local-assets/')) {
    const rest = rawUrl.slice('/api/local-assets/'.length);
    const decoded = rest
      .split('/')
      .map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return s;
        }
      })
      .join('/');
    if (decoded.startsWith('3dicons/')) return `3dicons.co/${decoded.slice('3dicons/'.length)}`;
    if (decoded.startsWith('kitbitz/')) return `kitbitz.art/${decoded.slice('kitbitz/'.length)}`;
    return decoded;
  }
  for (const [legacyPrefix, hfPrefix] of LEGACY_PREFIX_MAP) {
    if (rawUrl.startsWith(legacyPrefix)) {
      return `${hfPrefix}${rawUrl.slice(legacyPrefix.length)}`;
    }
  }
  return null;
}

/** Rewrite legacy local asset URLs to HF (or dev /api/local-assets/...), leaving other URLs untouched. */
export function resolveMigratedAssetUrl(rawUrl: string): string {
  const hfPath = mapLegacyLocalAssetToHfPath(rawUrl);
  if (!hfPath) return rawUrl;
  return resolveHfAssetUrl(hfPath);
}
