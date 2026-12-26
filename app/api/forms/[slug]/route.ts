import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc, supabaseStorageRemovePrefix } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const data = await supabaseRpc<Record<string, unknown> | null>('get_ephemeral_form', {
      p_slug: slug,
    });
    if (!data) {
      return NextResponse.json(
        { error: 'This 24-hour hosted form has expired or does not exist.' },
        { status: 404 }
      );
    }
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/forms/[slug]] GET failed:', error);
    return NextResponse.json({ error: 'Form storage unavailable.' }, { status: 503 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const token = request.nextUrl.searchParams.get('token') || '';
    if (!token) {
      return NextResponse.json({ error: 'Missing owner token.' }, { status: 401 });
    }
    const deleted = await supabaseRpc<boolean>('delete_ephemeral_form', {
      p_slug: slug,
      p_owner_token: token,
    });
    if (deleted) {
      // Remove uploaded files through the Storage REST API (non-blocking if bucket is empty/unset).
      try {
        await supabaseStorageRemovePrefix('form-uploads', slug);
      } catch (storageError) {
        console.warn('[api/forms/[slug]] Storage cleanup warning:', storageError);
      }
    }
    return NextResponse.json({ deleted }, { status: deleted ? 200 : 404 });
  } catch (error) {
    console.error('[api/forms/[slug]] DELETE failed:', error);
    return NextResponse.json({ error: 'Could not purge form.' }, { status: 503 });
  }
}
