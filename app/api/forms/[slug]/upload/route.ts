import { NextRequest, NextResponse } from 'next/server';
import { supabaseRpc, supabaseStorageUpload } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const BUCKET = 'form-uploads';
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/zip': 'zip',
};

const EXTENSION_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  heic: 'image/heic',
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};

function safeFileName(name: string): string {
  const base = (name.split(/[\\/]/).pop() || 'file').trim();
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-80);
  return cleaned || 'file';
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    if (!slug || !/^[a-zA-Z0-9_-]{6,80}$/.test(slug)) {
      return NextResponse.json({ error: 'Invalid form slug.' }, { status: 400 });
    }

    // Only active (non-expired, non-moderated) 24h forms can receive uploads.
    const form = await supabaseRpc<Record<string, unknown> | null>('get_ephemeral_form', {
      p_slug: slug,
    });
    if (!form) {
      return NextResponse.json({ error: 'Form unavailable or 24-hour window expired.' }, { status: 404 });
    }

    const formData = await request.formData().catch(() => null);
    const file = formData?.get('file');
    if (!file || typeof file === 'string' || typeof (file as Blob).arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'No file was provided.' }, { status: 400 });
    }

    const blob = file as File;
    if (blob.size <= 0) {
      return NextResponse.json({ error: 'The selected file is empty.' }, { status: 400 });
    }
    if (blob.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File is too large (max 10 MB).' }, { status: 413 });
    }

    const originalName = blob.name || 'file';
    const extension = (originalName.split('.').pop() || '').toLowerCase();
    const mimeType =
      blob.type && ALLOWED_TYPES[blob.type] ? blob.type : EXTENSION_TYPES[extension] || '';
    if (!mimeType || !ALLOWED_TYPES[mimeType]) {
      return NextResponse.json(
        { error: 'Unsupported file type. Upload an image, PDF, Office document, text/CSV or ZIP file.' },
        { status: 415 }
      );
    }

    const bytes = await blob.arrayBuffer();
    const fileName = safeFileName(originalName);
    const objectPath = `${slug}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${fileName}`;
    const publicUrl = await supabaseStorageUpload(BUCKET, objectPath, bytes, mimeType);

    return NextResponse.json(
      {
        file: {
          name: originalName.slice(0, 160),
          type: mimeType,
          size: blob.size,
          url: publicUrl,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[api/forms/[slug]/upload] Failed:', error);
    return NextResponse.json(
      {
        error:
          'File uploads are unavailable right now. The 24-hour form uploads storage bucket may not be configured yet.',
      },
      { status: 503 }
    );
  }
}
