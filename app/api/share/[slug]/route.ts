import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';
import { isValidSlug, type SharedDesignMeta, type SharedDesignStats } from '@/lib/share';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: 'Unknown link.' }, { status: 404 });
  }
  try {
    const design = await supabaseRpc<SharedDesignMeta | null>('get_shared_design', {
      p_slug: slug,
      p_count_view: false,
    });
    if (!design) {
      return NextResponse.json({ error: 'This link is missing or has expired.' }, { status: 404 });
    }
    return NextResponse.json(design, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/share/:slug] Failed to load design:', error);
    return NextResponse.json({ error: 'This link is temporarily unavailable.' }, { status: 503 });
  }
}

/** Owner-only stats; the token is issued once when the link is created. */
export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: 'Unknown link.' }, { status: 404 });
  }
  try {
    const body = (await request.json().catch(() => ({}))) as { ownerToken?: string };
    if (!body.ownerToken) {
      return NextResponse.json({ error: 'Owner token required.' }, { status: 401 });
    }
    const stats = await supabaseRpc<SharedDesignStats | null>('get_shared_design_stats', {
      p_slug: slug,
      p_owner_token: body.ownerToken,
    });
    if (!stats) {
      return NextResponse.json({ error: 'Link not found for this owner.' }, { status: 404 });
    }
    return NextResponse.json(stats, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/share/:slug] Failed to load stats:', error);
    return NextResponse.json({ error: 'Stats are temporarily unavailable.' }, { status: 503 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: 'Unknown link.' }, { status: 404 });
  }
  try {
    const body = (await request.json().catch(() => ({}))) as { ownerToken?: string };
    if (!body.ownerToken) {
      return NextResponse.json({ error: 'Owner token required.' }, { status: 401 });
    }
    const deleted = await supabaseRpc<boolean>('delete_shared_design', {
      p_slug: slug,
      p_owner_token: body.ownerToken,
    });
    if (!deleted) {
      return NextResponse.json({ error: 'Link not found for this owner.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[api/share/:slug] Failed to delete link:', error);
    return NextResponse.json({ error: 'Could not remove the link.' }, { status: 503 });
  }
}
