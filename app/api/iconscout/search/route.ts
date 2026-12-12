import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const ASSET_TYPES = new Set(['icon', 'illustration', '3d', 'lottie', 'ai-image']);

function apiBoolean(value: unknown) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return ['true', '1', 'yes', 'premium'].includes(value.trim().toLowerCase());
  return false;
}

function apiUrl(value: any): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  for (const key of ['url', 'href', 'src', 'preview', 'image', 'thumbnail', 'data']) {
    const nested = value[key];
    if (typeof nested === 'string' && /^https:\/\//i.test(nested)) return nested;
    if (nested && typeof nested === 'object') {
      const resolved = apiUrl(nested);
      if (resolved) return resolved;
    }
  }
  return '';
}

function credentials() {
  return {
    clientId: process.env.CLIENT_ID || process.env.ICONSCOUT_CLIENT_ID || process.env.ICONSCOUT_API_KEY,
    clientSecret:
      process.env.ICONSCOUT_CLIENT_SECRET ||
      process.env.ICONSCOUT_API_SECRET ||
      process.env.CLIENT_SECRET ||
      (process.env.ICONSCOUT_CLIENT_ID || process.env.CLIENT_ID ? process.env.ICONSCOUT_API_KEY : undefined),
  };
}

export async function GET(request: NextRequest) {
  const { clientId, clientSecret } = credentials();
  if (!clientId) {
    return NextResponse.json(
      { error: 'Add ICONSCOUT_API_KEY or ICONSCOUT_CLIENT_ID to the server environment to search IconScout.' },
      { status: 503 }
    );
  }

  const params = request.nextUrl.searchParams;
  const query = (params.get('query') || '').trim().slice(0, 255);
  const asset = params.get('asset') || 'icon';
  const style = params.get('style') || '';
  const sort = params.get('sort') || 'relevant';
  const page = Math.max(1, Math.min(1500, Number.parseInt(params.get('page') || '1', 10) || 1));

  if (!ASSET_TYPES.has(asset)) {
    return NextResponse.json({ error: 'Choose icons, illustrations, 3D, or Lottie.' }, { status: 400 });
  }

  const upstream = new URL('https://api.iconscout.com/v3/search');
  if (query) upstream.searchParams.set('query', query);
  upstream.searchParams.set('asset', asset);
  upstream.searchParams.set('price', 'free');
  upstream.searchParams.set('sort', sort === 'popular' ? 'popular' : 'relevant');
  upstream.searchParams.set('page', String(page));
  upstream.searchParams.set('per_page', '24');
  if (style === 'sticker' && (asset === 'icon' || asset === 'illustration')) {
    upstream.searchParams.append('styles[]', 'sticker');
  }
  if (asset === 'lottie') upstream.searchParams.append('formats[]', 'gif');
  else upstream.searchParams.append('formats[]', 'png');

  try {
    const response = await fetch(upstream, {
      headers: {
        'Client-ID': clientId,
        ...(clientSecret ? { 'Client-Secret': clientSecret } : {}),
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = payload?.message || payload?.error || payload?.data?.message || payload?.response?.message || 'IconScout search could not be completed.';
      if (response.status === 401) {
        return NextResponse.json({ error: 'IconScout rejected the Client ID. Set the app Client ID in CLIENT_ID (or ICONSCOUT_CLIENT_ID) in .env.' }, { status: 401 });
      }
      return NextResponse.json({ error: message }, { status: response.status });
    }

    const root = payload?.response || payload?.data?.response || payload?.data || payload;
    const collections = [
      root?.items,
      root?.results,
      root?.response?.items,
      root?.data?.items,
      payload?.response?.items,
      payload?.data?.items,
      payload?.data?.response?.items,
    ];
    const collection = collections.find((value) =>
      Array.isArray(value) || Array.isArray(value?.data) || Array.isArray(value?.items)
    ) || root;
    const items = Array.isArray(collection)
      ? collection
      : Array.isArray(collection?.data)
        ? collection.data
        : Array.isArray(collection?.items)
          ? collection.items
          : [];
    const normalized = items.map((item: any) => {
      const urls = item.urls && !Array.isArray(item.urls) ? item.urls : {};
      const urlEntries = Array.isArray(item.urls) ? item.urls : [];
      const preview = [
        item.preview,
        item.preview_url,
        item.preview_image,
        item.thumbnail,
        item.thumbnail_url,
        urls.png_512,
        urls.png_256,
        urls.png,
        urls.webp,
        item.image,
        item.image_url,
        urls.preview,
        ...Object.entries(urls)
          .filter(([format]) => /preview|png|jpe?g|webp/i.test(format))
          .map(([, value]) => value),
        ...urlEntries.map((entry: any) => entry?.url),
      ].map(apiUrl).find(Boolean) || '';
      const previewVideo = apiUrl(
        item.preview_video || item.previewVideo || item.preview_mp4 || item.video_preview || urls.mp4 || urls.webm ||
        Object.entries(urls).find(([format]) => /mp4|webm/i.test(format))?.[1]
      );
      const previewAnimated = apiUrl(
        item.preview_gif || item.previewGif || urls.gif || Object.entries(urls).find(([format]) => /gif/i.test(format))?.[1]
      );
      const premium = apiBoolean(item.is_premium ?? item.isPremium ?? item.premium);
      return {
        uuid: String(item.uuid || item.id || ''),
        slug: String(item.slug || ''),
        name: String(item.name || item.title || 'IconScout asset'),
        asset: String(item.asset || asset),
        contributor: String(item.contributor?.name || item.contributor || item.author || 'IconScout creator'),
        preview,
        previewVideo,
        previewAnimated,
        formats: Array.isArray(item.formats)
          ? item.formats.map((format: any) => typeof format === 'string' ? format : format?.format || format?.name || '').filter(Boolean)
          : Object.keys(urls).filter((format) => Boolean(urls[format])),
        dimensions: item.dimensions || { width: item.width || 512, height: item.height || 512 },
        attributionRequired: apiBoolean(item.attribution_required ?? item.attributionRequired),
        isPremium: premium,
      };
    }).filter((item: any) => item.uuid && !item.isPremium);

    const pagination = collection?.pagination || collection?.meta || root?.pagination || {};
    const currentPage = Number(collection?.current_page || pagination.current_page || page);
    const lastPage = Number(collection?.last_page || pagination.last_page || 1);
    const nextPage = collection?.next_page_url || pagination.next_page_url || null;

    return NextResponse.json({
      items: normalized,
      page: currentPage,
      hasMore: Boolean(nextPage) || (lastPage > currentPage && normalized.length > 0),
      total: Number(collection?.total || pagination.total || 0),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'IconScout is taking too long to respond. Try again in a moment.' }, { status: 504 });
  }
}
