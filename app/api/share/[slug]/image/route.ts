import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';
import { isValidSlug } from '@/lib/share';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Streams the stored render. This is the only route that returns image bytes. */
export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  if (!isValidSlug(slug)) {
    return new NextResponse('Not found', { status: 404 });
  }
  try {
    const row = await supabaseRpc<{ imageBase64: string; mimeType: string } | null>(
      'get_shared_design_image',
      { p_slug: slug }
    );
    if (!row?.imageBase64) {
      return new NextResponse('Not found', { status: 404 });
    }
    const bytes = Buffer.from(row.imageBase64, 'base64');
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': row.mimeType || 'image/png',
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=3600, s-maxage=86400',
        'Content-Disposition': 'inline',
      },
    });
  } catch (error) {
    console.error('[api/share/:slug/image] Failed to load image:', error);
    return new NextResponse('Temporarily unavailable', { status: 503 });
  }
}
