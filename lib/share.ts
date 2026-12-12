/**
 * Server helpers for hosted, view-only design links.
 *
 * The render is stored by the share API (see supabase/migrations), so these
 * helpers stay transport-agnostic: validation, slug minting and the optional
 * "tell me when it is opened" email.
 */

export interface SharedDesignMeta {
  id: string;
  slug: string;
  title: string;
  fileName: string;
  mimeType: string;
  workspace: string | null;
  viewCount: number;
  byteSize: number;
  createdAt: string;
  expiresAt: string;
  lastViewedAt: string | null;
}

export interface SharedDesignStats {
  slug: string;
  title: string;
  viewCount: number;
  lastViewedAt: string | null;
  createdAt: string;
  expiresAt: string;
  notifyEmail: string | null;
  expired: boolean;
}

export const SHARE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Absolute decoded-size ceiling for a stored render (bytes). */
export const MAX_SHARE_BYTES = 8 * 1024 * 1024;

const SLUG_ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789';

export function createSlug(length = 12): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => SLUG_ALPHABET[byte % SLUG_ALPHABET.length]).join('');
}

export function createOwnerToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function isValidSlug(value: string): boolean {
  return /^[a-z0-9]{8,40}$/.test(value);
}

/**
 * Splits a `data:` URL into its mime type and base64 payload, rejecting
 * anything that is not a supported raster image.
 */
export function parseImageDataUrl(
  dataUrl: string
): { mimeType: string; base64: string; byteSize: number } | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const [, mimeType, base64] = match;
  const byteSize = Math.floor((base64.replace(/=+$/, '').length * 3) / 4);
  if (!byteSize || byteSize > MAX_SHARE_BYTES) return null;
  return { mimeType, base64, byteSize };
}

export function sharePagePath(slug: string): string {
  return `/share/${slug}/`;
}

export function sharePageUrl(slug: string, origin?: string | null): string {
  const base =
    origin || process.env.NEXT_PUBLIC_SITE_URL || 'https://pixelify.app';
  return `${base.replace(/\/$/, '')}${sharePagePath(slug)}`;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 200;
}

/**
 * Optional access notification, using the EmailJS account the rest of the site
 * already uses. Unconfigured projects simply skip the send.
 */
export async function notifyShareAccess(input: {
  to: string;
  title: string;
  url: string;
  viewCount: number;
}): Promise<void> {
  const serviceId =
    process.env.EMAILJS_SERVICE_ID || process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
  const templateId =
    process.env.EMAILJS_TEMPLATE_ID || process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
  const publicKey =
    process.env.EMAILJS_PUBLIC_KEY || process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;
  if (!serviceId || !templateId || !publicKey) return;

  try {
    await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_email: input.to,
          subject: `Your shared design was opened · ${input.title}`,
          design_title: input.title,
          design_url: input.url,
          view_count: String(input.viewCount),
          message: `${input.title} has been opened ${input.viewCount} ${
            input.viewCount === 1 ? 'time' : 'times'
          }.`,
        },
      }),
    });
  } catch {
    // A failed notification must never break the view itself.
  }
}
