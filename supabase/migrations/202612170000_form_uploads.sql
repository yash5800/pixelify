-- 24-hour hosted form file uploads (images / PDF / documents).
-- Files live in the public `form-uploads` bucket under `<slug>/...`, so the
-- public form page can upload with an anonymous visitor and the owner's CSV
-- export can include a durable (24h) link. Cleanup piggybacks on the existing
-- ephemeral-form expiry functions.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'form-uploads',
  'form-uploads',
  true,
  10485760, -- 10 MB
  array[
    'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'image/heic',
    'application/pdf',
    'text/plain', 'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public read is limited to objects inside this bucket by Supabase Storage.
-- Writes are performed server-side with the service role key (RLS bypassed),
-- so no permissive insert policy is required for anonymous visitors.

create or replace function public.purge_expired_ephemeral_forms()
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from storage.objects o
  using public.ephemeral_forms f
  where o.bucket_id = 'form-uploads'
    and split_part(o.name, '/', 1) = f.slug
    and f.expires_at <= now();

  delete from public.ephemeral_forms where expires_at <= now();
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

create or replace function public.get_ephemeral_form(p_slug text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.ephemeral_forms%rowtype;
begin
  select * into v_row from public.ephemeral_forms where slug = p_slug limit 1;
  if not found then
    return null;
  end if;
  if v_row.expires_at <= now() then
    delete from storage.objects
      where bucket_id = 'form-uploads' and split_part(name, '/', 1) = v_row.slug;
    delete from public.ephemeral_forms where id = v_row.id;
    return null;
  end if;
  if v_row.moderation_status <> 'active' then
    return null;
  end if;

  return jsonb_build_object(
    'slug', v_row.slug,
    'title', v_row.title,
    'description', v_row.description,
    'formSpec', v_row.form_spec,
    'submissionCount', v_row.submission_count,
    'createdAt', v_row.created_at,
    'expiresAt', v_row.expires_at
  );
end;
$$;

create or replace function public.delete_ephemeral_form(
  p_slug text,
  p_owner_token text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from storage.objects
    where bucket_id = 'form-uploads'
      and split_part(name, '/', 1) = p_slug
      and exists (
        select 1 from public.ephemeral_forms
        where slug = p_slug and owner_token = p_owner_token
      );

  delete from public.ephemeral_forms
  where slug = p_slug and owner_token = p_owner_token;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;
