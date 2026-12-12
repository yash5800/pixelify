import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';
import {
  createOwnerToken,
  createSlug,
  isValidEmail,
  parseImageDataUrl,
  sharePageUrl,
} from '@/lib/share';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type CreateResult = { id: string; slug: string; expiresAt: string };

/**
 * Stores a finished render and returns a public, view-only link.
 *
 * Accepted body: { dataUrl, title?, fileName?, workspace?, notifyEmail?, expiresInDays? }
 */
export async function POST(request: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Expected a JSON body.' }, { status: 400 });
    }

    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const parsed = parseImageDataUrl(dataUrl);
    if (!parsed) {
      return NextResponse.json(
        { error: 'Attach a PNG, JPEG or WebP image under 8 MB.' },
        { status: 413 }
      );
    }

    const notifyEmail =
      typeof body.notifyEmail === 'string' && body.notifyEmail.trim()
        ? body.notifyEmail.trim()
        : null;
    if (notifyEmail && !isValidEmail(notifyEmail)) {
      return NextResponse.json({ error: 'That email address is not valid.' }, { status: 400 });
    }

    const requestedDays = Number(body.expiresInDays);
    const expiresInDays = Number.isFinite(requestedDays)
      ? Math.max(1, Math.min(365, Math.floor(requestedDays)))
      : 30;

    const slug = createSlug();
    const ownerToken = createOwnerToken();
    const fileName =
      typeof body.fileName === 'string' && body.fileName.trim()
        ? body.fileName.trim().slice(0, 120)
        : `pixelify-${slug}.${parsed.mimeType === 'image/jpeg' ? 'jpg' : parsed.mimeType.split('/')[1]}`;

    const result = await supabaseRpc<CreateResult>('create_shared_design', {
      p_slug: slug,
      p_title: typeof body.title === 'string' ? body.title.slice(0, 120) : 'Untitled design',
      p_file_name: fileName,
      p_mime_type: parsed.mimeType,
      p_image_base64: parsed.base64,
      p_workspace: typeof body.workspace === 'string' ? body.workspace.slice(0, 40) : null,
      p_owner_token: ownerToken,
      p_notify_email: notifyEmail,
      p_expires_days: expiresInDays,
    });

    const origin = request.headers.get('origin');
    return NextResponse.json(
      {
        slug: result.slug,
        url: sharePageUrl(result.slug, origin),
        expiresAt: result.expiresAt,
        ownerToken,
        byteSize: parsed.byteSize,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[api/share] Could not store design:', error);
    return NextResponse.json(
      { error: 'Sharing is temporarily unavailable. Download the image and send it instead.' },
      { status: 503 }
    );
  }
}
