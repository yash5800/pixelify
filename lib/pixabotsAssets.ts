import { PIXABOTS_IDS } from './pixabotsIds';

export const DEFAULT_PIXABOTS_CDN_URL =
  'https://huggingface.co/datasets/Pixelify/assets/resolve/main/pixabots-pack';

export const PIXABOTS_ASSET_BASE = (
  process.env.NEXT_PUBLIC_PIXABOTS_CDN_URL || DEFAULT_PIXABOTS_CDN_URL
).replace(/\/$/, '');

export interface PixabotsInsertPayload {
  id: string;
  kind: 'gif' | 'png';
  url: string;
  label: string;
  width: number;
  height: number;
}

export function getPixabotsAssetUrl(id: string, kind: 'gif' | 'png'): string {
  return kind === 'gif'
    ? `${PIXABOTS_ASSET_BASE}/gif/480/${id}.gif`
    : `${PIXABOTS_ASSET_BASE}/png/1920/${id}.png`;
}

export function filterPixabotsIds(query: string): readonly string[] {
  const needle = query.trim().toLowerCase().replace(/^(#|pixabot\s*)/, '');
  if (!needle) return PIXABOTS_IDS;
  return PIXABOTS_IDS.filter((id) => id.includes(needle));
}
