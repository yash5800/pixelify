import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const token = request.nextUrl.searchParams.get('token') || '';
    if (!token) {
      return NextResponse.json({ error: 'Missing owner token.' }, { status: 401 });
    }
    const data = await supabaseRpc<Record<string, unknown> | null>(
      'get_ephemeral_form_responses',
      { p_slug: slug, p_owner_token: token }
    );
    if (!data) {
      return NextResponse.json({ error: 'Form not found or expired.' }, { status: 404 });
    }
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/forms/[slug]/responses] Failed:', error);
    return NextResponse.json({ error: 'Could not load responses.' }, { status: 403 });
  }
}
