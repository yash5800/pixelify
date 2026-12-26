-- Fix ephemeral form purge/expiry failing on Supabase:
-- Supabase blocks direct SQL `DELETE FROM storage.objects` via the built-in
-- `storage.protect_delete()` trigger ("Direct deletion from storage tables is not allowed").
-- Storage object cleanup is now performed via the official Storage REST API in
-- `app/api/forms/[slug]/route.ts` after `delete_ephemeral_form` succeeds.

create or replace function public.purge_expired_ephemeral_forms()
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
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
  delete from public.ephemeral_forms
  where slug = p_slug and owner_token = p_owner_token;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;
