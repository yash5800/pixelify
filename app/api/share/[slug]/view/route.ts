import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';
import { isValidSlug, notifyShareAccess, sharePageUrl } from '@/lib/share';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Records an access to a shared link and fires the owner's "notice me" email
 * when one was requested (at most once every six hours per link).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: 'Unknown link.' }, { status: 404 });
  }
  try {
    const country =
      request.headers.get('x-vercel-ip-country')?.toUpperCase() ?? null;
    const referrer = request.headers.get('referer') ?? null;
    const result = await supabaseRpc<{
      viewCount: number;
      notifyEmail: string | null;
      title: string;
    } | null>('record_shared_view', {
      p_slug: slug,
      p_country_code: country,
      p_referrer: referrer,
    });
    if (!result) {
      return NextResponse.json({ error: 'Unknown link.' }, { status: 404 });
    }
    if (result.notifyEmail) {
      await notifyShareAccess({
        to: result.notifyEmail,
        title: result.title,
        url: sharePageUrl(slug, request.headers.get('origin')),
        viewCount: result.viewCount + 1,
      });
    }
    return NextResponse.json(
      { viewCount: result.viewCount },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[api/share/:slug/view] Failed to record view:', error);
    return NextResponse.json({ error: 'Could not record the view.' }, { status: 503 });
  }
}
