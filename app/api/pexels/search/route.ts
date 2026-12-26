import { NextRequest, NextResponse } from 'next/server';
import { BUNDLED_PEXELS_AND_CC0_PHOTOS, filterLocalRealAssets } from '@/lib/studioRealAssets';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = (params.get('query') || '').trim().slice(0, 120);
  const perPage = Math.max(4, Math.min(30, Number.parseInt(params.get('per_page') || '15', 10) || 15));
  const apiKey = process.env.PEXELS_API_KEY;

  if (!apiKey) {
    const local = query ? filterLocalRealAssets(query, 'all') : BUNDLED_PEXELS_AND_CC0_PHOTOS;
    return NextResponse.json({
      provider: 'local-pexels',
      hasApiKey: false,
      items: local.slice(0, perPage),
    });
  }

  try {
    const endpoint = query
      ? `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}`
      : `https://api.pexels.com/v1/curated?per_page=${perPage}`;
    const res = await fetch(endpoint, {
      headers: { Authorization: apiKey },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      throw new Error(`Pexels API returned ${res.status}`);
    }
    const data = (await res.json()) as {
      photos?: Array<{
        id: number;
        width: number;
        height: number;
        url: string;
        alt?: string;
        photographer?: string;
        src: { large2x?: string; large?: string; medium?: string };
      }>;
    };
    const items = (data.photos || []).map((p) => ({
      id: `pexels-${p.id}`,
      title: p.alt || `Pexels Photo #${p.id}`,
      category: 'photo' as const,
      src: p.src.large2x || p.src.large || p.src.medium || '',
      thumb: p.src.medium || p.src.large || '',
      sourceLabel: `Pexels • ${p.photographer || 'Photographer'}`,
      sourceUrl: p.url,
      aspect: p.height ? Math.round((p.width / p.height) * 100) / 100 : 1.5,
      tags: query ? [query.toLowerCase()] : ['pexels'],
    }));
    return NextResponse.json({
      provider: 'pexels-api',
      hasApiKey: true,
      items,
    });
  } catch {
    const local = query ? filterLocalRealAssets(query, 'all') : BUNDLED_PEXELS_AND_CC0_PHOTOS;
    return NextResponse.json({
      provider: 'local-pexels-fallback',
      hasApiKey: true,
      items: local.slice(0, perPage),
    });
  }
}
