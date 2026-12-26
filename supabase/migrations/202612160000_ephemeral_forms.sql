-- Ephemeral 24-hour hosted forms ("Design once, use anywhere" + Instant 24h Live Form).
-- Forms and submissions auto-expire after 24 hours and are purged lazily and via scheduled cleanup
-- so PostgreSQL storage stays minimal and no sensitive submissions are retained long-term.

create table if not exists public.ephemeral_forms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null default 'Untitled Form',
  description text,
  form_spec jsonb not null,
  owner_token text not null,
  notify_email text,
  guidelines_accepted boolean not null default true,
  moderation_status text not null default 'active',
  submission_count integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists ephemeral_forms_slug_idx on public.ephemeral_forms (slug);
create index if not exists ephemeral_forms_expires_idx on public.ephemeral_forms (expires_at);

create table if not exists public.ephemeral_form_submissions (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.ephemeral_forms (id) on delete cascade,
  answers jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ephemeral_form_submissions_form_idx
  on public.ephemeral_form_submissions (form_id, created_at desc);

alter table public.ephemeral_forms enable row level security;
alter table public.ephemeral_form_submissions enable row level security;

drop policy if exists "ephemeral_forms_no_direct_access" on public.ephemeral_forms;
create policy "ephemeral_forms_no_direct_access" on public.ephemeral_forms
  for all using (false) with check (false);

drop policy if exists "ephemeral_form_submissions_no_direct_access" on public.ephemeral_form_submissions;
create policy "ephemeral_form_submissions_no_direct_access" on public.ephemeral_form_submissions
  for all using (false) with check (false);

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

create or replace function public.create_ephemeral_form(
  p_slug text,
  p_title text,
  p_description text,
  p_form_spec jsonb,
  p_owner_token text,
  p_notify_email text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_expires timestamptz;
begin
  if p_slug is null or length(p_slug) < 8 then
    raise exception 'invalid slug';
  end if;
  if p_form_spec is null or octet_length(p_form_spec::text) > 128000 then
    raise exception 'invalid or oversized form schema';
  end if;

  -- Lazy cleanup of expired 24h forms to minimize DB storage
  delete from public.ephemeral_forms where expires_at <= now();

  insert into public.ephemeral_forms (
    slug, title, description, form_spec, owner_token, notify_email, guidelines_accepted, expires_at
  ) values (
    p_slug,
    coalesce(nullif(btrim(p_title), ''), 'Untitled Form'),
    p_description,
    p_form_spec,
    p_owner_token,
    p_notify_email,
    true,
    now() + interval '24 hours'
  ) returning id, expires_at into v_id, v_expires;

  return jsonb_build_object('id', v_id, 'slug', p_slug, 'expiresAt', v_expires);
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

create or replace function public.submit_ephemeral_form(
  p_slug text,
  p_answers jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.ephemeral_forms%rowtype;
  v_sub_id uuid;
begin
  select * into v_row from public.ephemeral_forms where slug = p_slug limit 1;
  if not found or v_row.expires_at <= now() or v_row.moderation_status <> 'active' then
    raise exception 'form unavailable or expired';
  end if;
  if p_answers is null or octet_length(p_answers::text) > 64000 then
    raise exception 'invalid answers payload';
  end if;

  insert into public.ephemeral_form_submissions (form_id, answers)
  values (v_row.id, p_answers)
  returning id into v_sub_id;

  update public.ephemeral_forms
  set submission_count = submission_count + 1
  where id = v_row.id;

  return jsonb_build_object('submissionId', v_sub_id, 'expiresAt', v_row.expires_at);
end;
$$;

create or replace function public.get_ephemeral_form_responses(
  p_slug text,
  p_owner_token text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.ephemeral_forms%rowtype;
  v_list jsonb;
begin
  select * into v_row from public.ephemeral_forms where slug = p_slug limit 1;
  if not found or v_row.expires_at <= now() then
    return null;
  end if;
  if v_row.owner_token <> p_owner_token then
    raise exception 'unauthorized';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', s.id, 'submittedAt', s.created_at, 'answers', s.answers)
      order by s.created_at desc
    ),
    '[]'::jsonb
  ) into v_list
  from public.ephemeral_form_submissions s
  where s.form_id = v_row.id;

  return jsonb_build_object(
    'slug', v_row.slug,
    'expiresAt', v_row.expires_at,
    'submissions', v_list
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
