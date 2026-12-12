import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const ADDABLE_TYPES = new Set(['icon', 'illustration', '3d', 'ai-image']);

function credentials() {
  const clientId = process.env.CLIENT_ID || process.env.ICONSCOUT_CLIENT_ID || process.env.ICONSCOUT_API_KEY;
  const clientSecret =
    process.env.ICONSCOUT_CLIENT_SECRET ||
    process.env.ICONSCOUT_API_SECRET ||
    process.env.CLIENT_SECRET ||
    (process.env.CLIENT_ID || process.env.ICONSCOUT_CLIENT_ID ? process.env.ICONSCOUT_API_KEY : undefined);
  return { clientId, clientSecret };
}

export async function POST(request: NextRequest) {
  const { clientId, clientSecret } = credentials();
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: 'High-quality placement needs both IconScout Client ID and Client Secret in the server environment.' },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const uuid = typeof body?.uuid === 'string' ? body.uuid : '';
  const asset = typeof body?.asset === 'string' ? body.asset : '';
  if (!/^[a-f0-9-]{20,40}$/i.test(uuid) || !ADDABLE_TYPES.has(asset)) {
    return NextResponse.json({ error: 'That asset cannot be placed on the canvas as a still image.' }, { status: 400 });
  }

  const headers = { 'Client-ID': clientId, 'Client-Secret': clientSecret };

  try {
    const detailsResponse = await fetch(`https://api.iconscout.com/v3/items/${encodeURIComponent(uuid)}`, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
    const details = await detailsResponse.json().catch(() => null);
    const item = details?.response?.item || details?.item || details?.data?.item;
    if (!detailsResponse.ok || !item) {
      return NextResponse.json({ error: details?.message || 'Could not load this asset’s details.' }, { status: detailsResponse.ok ? 502 : detailsResponse.status });
    }
    const isPremium = item.is_premium === true || item.is_premium === 1 || ['true', '1', 'yes'].includes(String(item.is_premium).toLowerCase());
    if (isPremium) {
      return NextResponse.json({ error: 'This result is not free, so it cannot be placed from the free library.' }, { status: 403 });
    }

    const downloadResponse = await fetch(`https://api.iconscout.com/v3/items/${encodeURIComponent(uuid)}/api-download`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: 'png', width: 0, height: 0 }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    const downloadPayload = await downloadResponse.json().catch(() => null);
    if (!downloadResponse.ok) {
      const message = downloadPayload?.message || downloadPayload?.data?.message || downloadPayload?.response?.message || 'IconScout could not prepare the high-quality image.';
      return NextResponse.json({ error: message }, { status: downloadResponse.status });
    }

    const downloadUrl = downloadPayload?.response?.download?.download_url || downloadPayload?.download?.download_url;
    if (!downloadUrl) {
      return NextResponse.json({ error: 'IconScout returned no image file for this asset.' }, { status: 502 });
    }
    const signed = new URL(downloadUrl);
    if (signed.protocol !== 'https:' || !(signed.hostname === 'iconscout.com' || signed.hostname.endsWith('.iconscout.com'))) {
      return NextResponse.json({ error: 'IconScout returned an unexpected download host.' }, { status: 502 });
    }

    const fileResponse = await fetch(signed, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
    if (!fileResponse.ok) {
      return NextResponse.json({ error: 'The prepared asset image could not be fetched.' }, { status: 502 });
    }
    const bytes = await fileResponse.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 24 * 1024 * 1024) {
      return NextResponse.json({ error: 'This image is empty or larger than the 24 MB canvas limit.' }, { status: 413 });
    }

    const contributor = item.contributor?.name || item.contributor || item.author || 'IconScout creator';
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'private, no-store',
        'X-IconScout-Creator': encodeURIComponent(String(contributor)),
        'X-IconScout-Attribution': String(item.attribution_required === true || item.attribution_required === 1 || ['true', '1', 'yes'].includes(String(item.attribution_required).toLowerCase())),
      },
    });
  } catch {
    return NextResponse.json({ error: 'IconScout’s high-quality image download timed out. Please try again.' }, { status: 504 });
  }
}
