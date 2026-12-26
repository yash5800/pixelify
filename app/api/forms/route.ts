import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';
import { createOwnerToken, createSlug, isValidEmail } from '@/lib/share';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || !body.spec || typeof body.spec !== 'object') {
      return NextResponse.json({ error: 'Invalid form specification.' }, { status: 400 });
    }
    if (body.guidelinesAccepted !== true) {
      return NextResponse.json(
        { error: 'Please accept the 24-hour data retention & acceptable-use guidelines.' },
        { status: 400 }
      );
    }

    const notifyEmail =
      typeof body.notifyEmail === 'string' && body.notifyEmail.trim()
        ? body.notifyEmail.trim()
        : null;
    if (notifyEmail && !isValidEmail(notifyEmail)) {
      return NextResponse.json({ error: 'Invalid notification email address.' }, { status: 400 });
    }

    const spec = body.spec as { title?: string; description?: string };
    const slug = createSlug();
    const ownerToken = createOwnerToken();

    const result = await supabaseRpc<{ id: string; slug: string; expiresAt: string }>(
      'create_ephemeral_form',
      {
        p_slug: slug,
        p_title: typeof spec.title === 'string' ? spec.title.slice(0, 140) : 'Untitled Form',
        p_description:
          typeof spec.description === 'string' ? spec.description.slice(0, 500) : null,
        p_form_spec: spec,
        p_owner_token: ownerToken,
        p_notify_email: notifyEmail,
      }
    );

    return NextResponse.json(
      {
        slug: result.slug,
        expiresAt: result.expiresAt,
        ownerToken,
        path: `/f/${result.slug}`,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[api/forms] Failed to publish 24h form:', error);
    return NextResponse.json(
      {
        error:
          '24-hour live forms are temporarily unavailable because form storage is not configured. You can still download the JSON schema and visual exports.',
      },
      { status: 503 }
    );
  }
}
