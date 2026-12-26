import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = (await request.json().catch(() => null)) as { answers?: unknown } | null;
    if (!body || !body.answers || typeof body.answers !== 'object') {
      return NextResponse.json({ error: 'Invalid submission answers.' }, { status: 400 });
    }
    const result = await supabaseRpc<{ submissionId: string; expiresAt: string }>(
      'submit_ephemeral_form',
      {
        p_slug: slug,
        p_answers: body.answers,
      }
    );
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/forms/[slug]/submit] Failed:', error);
    return NextResponse.json(
      { error: 'Form unavailable or 24-hour window expired.' },
      { status: 404 }
    );
  }
}
