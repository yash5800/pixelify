export const DEFAULT_ASSETS_CDN_BASE =
  'https://huggingface.co/datasets/Pixelify/assets/resolve/main';

export const ASSETS_CDN_BASE = (
  process.env.NEXT_PUBLIC_ASSETS_CDN_URL || DEFAULT_ASSETS_CDN_BASE
).replace(/\/$/, '');

export function resolveAssetCdnUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return `${ASSETS_CDN_BASE}/${clean}`;
}

export function resolveLocalAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return `/${clean}`;
}

function isLocalhostClient(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    !process.env.NEXT_PUBLIC_ASSETS_CDN_URL
  );
}

/**
 * Primary + fallback URL pair so local dev reads local folders immediately if present,
 * and falls back seamlessly to Hugging Face CDN once local heavy folders are uploaded and removed.
 */
export function getAssetUrlPair(relativePath: string): { primary: string; fallback: string } {
  const localUrl = resolveLocalAssetUrl(relativePath);
  const cdnUrl = resolveAssetCdnUrl(relativePath);
  if (isLocalhostClient()) {
    return { primary: localUrl, fallback: cdnUrl };
  }
  return { primary: cdnUrl, fallback: localUrl };
}
