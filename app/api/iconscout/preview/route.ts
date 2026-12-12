import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const MAX_PREVIEW_BYTES = 16 * 1024 * 1024;

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get('url') || '';
  let source: URL;
  try {
    source = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'That IconScout preview URL is invalid.' }, { status: 400 });
  }

  const trustedHost = source.hostname === 'iconscout.com' || source.hostname.endsWith('.iconscout.com');
  if (source.protocol !== 'https:' || !trustedHost) {
    return NextResponse.json({ error: 'Only IconScout preview images can be placed on the canvas.' }, { status: 400 });
  }

  try {
    const range = request.headers.get('range');
    const response = await fetch(source, {
      headers: {
        Accept: 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm',
        ...(range ? { Range: range } : {}),
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: 'IconScout could not load this preview image.' }, { status: 502 });
    }

    const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']);
    if (!allowedTypes.has(contentType)) {
      return NextResponse.json({ error: 'This result does not include a preview format the library can display.' }, { status: 415 });
    }

    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > MAX_PREVIEW_BYTES) {
      return NextResponse.json({ error: 'This preview is empty or exceeds the 16 MB display limit.' }, { status: 413 });
    }

    const headers = new Headers({
      'Content-Type': contentType,
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': 'no-store',
    });
    if (contentType.startsWith('video/')) {
      headers.set('Accept-Ranges', 'bytes');
      const contentRange = response.headers.get('content-range');
      if (contentRange) headers.set('Content-Range', contentRange);
    }
    return new NextResponse(bytes, { status: response.status, headers });
  } catch {
    return NextResponse.json({ error: 'IconScout preview timed out. Try again in a moment.' }, { status: 504 });
  }
}
