const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

export async function supabaseRpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabaseUrl || !serviceKey) throw new Error('Supabase server environment is not configured.');
  const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Supabase request failed (${response.status})${detail ? `: ${detail}` : '.'}`);
  }
  return response.json() as Promise<T>;
}

export async function supabaseGet<T>(resource: string): Promise<T> {
  if (!supabaseUrl || !serviceKey) throw new Error('Supabase server environment is not configured.');
  const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/${resource}`, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Supabase request failed (${response.status})${detail ? `: ${detail}` : '.'}`);
  }
  return response.json() as Promise<T>;
}

export function getSupabaseStorageConfig(): { url: string; key: string } {
  if (!supabaseUrl || !serviceKey) throw new Error('Supabase server environment is not configured.');
  return { url: supabaseUrl.replace(/\/$/, ''), key: serviceKey };
}

/**
 * Uploads a file to a public Supabase Storage bucket using the service role.
 * Returns the public URL that can be embedded in form responses/CSV exports.
 */
export async function supabaseStorageUpload(
  bucket: string,
  objectPath: string,
  body: Blob | ArrayBuffer,
  contentType: string
): Promise<string> {
  const { url, key } = getSupabaseStorageConfig();
  const encodedPath = objectPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const response = await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': contentType || 'application/octet-stream',
      'cache-control': '3600',
      'x-upsert': 'false',
    },
    body: body as BodyInit,
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Supabase storage upload failed (${response.status})${detail ? `: ${detail}` : '.'}`);
  }
  return `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
}

/**
 * Lists and removes all objects under a folder prefix via the official
 * Supabase Storage REST API (direct SQL deletes on storage.objects are
 * blocked by Supabase's protect_delete trigger).
 */
export async function supabaseStorageRemovePrefix(bucket: string, prefix: string): Promise<number> {
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, '');
  if (!cleanPrefix) return 0;
  const { url, key } = getSupabaseStorageConfig();
  const listRes = await fetch(`${url}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefix: cleanPrefix, limit: 1000, offset: 0 }),
    cache: 'no-store',
  });
  if (!listRes.ok) {
    const detail = await listRes.text().catch(() => '');
    throw new Error(`Supabase storage list failed (${listRes.status})${detail ? `: ${detail}` : '.'}`);
  }
  const items = (await listRes.json()) as Array<{ name?: string }>;
  const prefixes = items
    .map((item) => item?.name)
    .filter((name): name is string => Boolean(name))
    .map((name) => `${cleanPrefix}/${name}`);
  if (prefixes.length === 0) return 0;

  const delRes = await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefixes }),
    cache: 'no-store',
  });
  if (!delRes.ok) {
    const detail = await delRes.text().catch(() => '');
    throw new Error(`Supabase storage delete failed (${delRes.status})${detail ? `: ${detail}` : '.'}`);
  }
  return prefixes.length;
}

export async function supabaseUpsert(resource: string, row: Record<string, unknown>, conflictColumn: string): Promise<void> {
  if (!supabaseUrl || !serviceKey) throw new Error('Supabase server environment is not configured.');
  const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/${resource}?on_conflict=${encodeURIComponent(conflictColumn)}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(row),
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Supabase request failed (${response.status})${detail ? `: ${detail}` : '.'}`);
  }
}
