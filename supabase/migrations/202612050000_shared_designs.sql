-- Hosted, view-only design links.
--
-- The editor is browser-only, so a shareable link needs the render stored
-- somewhere. The image is kept as base64 text: PostgREST returns bytea as an
-- escaped literal, while base64 survives every transport unchanged. Sizes are
-- capped by the API route before insert.

create table if not exists public.shared_designs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null default 'Untitled design',
  file_name text not null default 'design.png',
  mime_type text not null default 'image/png',
  image_base64 text not null,
  byte_size integer not null,
  workspace text,
  owner_token text not null,
  notify_email text,
  view_count integer not null default 0,
  created_at timestamptz not null default now(),
  last_viewed_at timestamptz,
  last_notified_at timestamptz,
  expires_at timestamptz not null default (now() + interval '30 days')
);

create index if not exists shared_designs_slug_idx on public.shared_designs (slug);
create index if not exists shared_designs_expires_idx on public.shared_designs (expires_at);

create table if not exists public.shared_design_events (
  id bigserial primary key,
  design_id uuid not null references public.shared_designs (id) on delete cascade,
  kind text not null default 'view',
  country_code text,
  referrer text,
  created_at timestamptz not null default now()
);

create index if not exists shared_design_events_design_idx
  on public.shared_design_events (design_id, created_at desc);

alter table public.shared_designs enable row level security;
alter table public.shared_design_events enable row level security;

drop policy if exists "shared_designs_no_direct_access" on public.shared_designs;
create policy "shared_designs_no_direct_access" on public.shared_designs
  for all using (false) with check (false);

drop policy if exists "shared_design_events_no_direct_access" on public.shared_design_events;
create policy "shared_design_events_no_direct_access" on public.shared_design_events
  for all using (false) with check (false);

-- ---------------------------------------------------------------- create
create or replace function public.create_shared_design(
  p_slug text,
  p_title text,
  p_file_name text,
  p_mime_type text,
  p_image_base64 text,
  p_workspace text,
  p_owner_token text,
  p_notify_email text default null,
  p_expires_days integer default 30
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_expires timestamptz;
  v_bytes integer;
begin
  if p_slug is null or length(p_slug) < 8 then
    raise exception 'invalid slug';
  end if;
  if p_image_base64 is null or length(p_image_base64) = 0 then
    raise exception 'missing image';
  end if;

  v_bytes := octet_length(decode(p_image_base64, 'base64'));
  if v_bytes = 0 or v_bytes > 9000000 then
    raise exception 'image too large';
  end if;

  insert into public.shared_designs (
    slug, title, file_name, mime_type, image_base64, byte_size,
    workspace, owner_token, notify_email, expires_at
  ) values (
    p_slug,
    coalesce(nullif(btrim(p_title), ''), 'Untitled design'),
    coalesce(nullif(btrim(p_file_name), ''), 'design.png'),
    coalesce(nullif(btrim(p_mime_type), ''), 'image/png'),
    p_image_base64,
    v_bytes,
    nullif(btrim(coalesce(p_workspace, '')), ''),
    p_owner_token,
    nullif(btrim(lower(coalesce(p_notify_email, ''))), ''),
    now() + make_interval(days => greatest(1, least(coalesce(p_expires_days, 30), 365)))
  )
  returning id, expires_at into v_id, v_expires;

  return jsonb_build_object('id', v_id, 'slug', p_slug, 'expiresAt', v_expires);
end;
$$;

-- ---------------------------------------------------------------- read
create or replace function public.get_shared_design(
  p_slug text,
  p_count_view boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.shared_designs;
begin
  select * into v_row
  from public.shared_designs
  where slug = p_slug and expires_at > now();

  if not found then
    return null;
  end if;

  if p_count_view then
    update public.shared_designs
    set view_count = view_count + 1,
        last_viewed_at = now()
    where id = v_row.id
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'slug', v_row.slug,
    'title', v_row.title,
    'fileName', v_row.file_name,
    'mimeType', v_row.mime_type,
    'workspace', v_row.workspace,
    'viewCount', v_row.view_count,
    'byteSize', v_row.byte_size,
    'createdAt', v_row.created_at,
    'expiresAt', v_row.expires_at,
    'lastViewedAt', v_row.last_viewed_at
  );
end;
$$;

create or replace function public.get_shared_design_image(p_slug text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('imageBase64', d.image_base64, 'mimeType', d.mime_type)
  from public.shared_designs d
  where d.slug = p_slug and d.expires_at > now()
  limit 1;
$$;

-- ---------------------------------------------------------------- view event
-- Records an access and tells the caller whether a notification is due.
create or replace function public.record_shared_view(
  p_slug text,
  p_country_code text default null,
  p_referrer text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.shared_designs;
  v_notify text;
begin
  select * into v_row
  from public.shared_designs
  where slug = p_slug and expires_at > now();

  if not found then
    return null;
  end if;

  insert into public.shared_design_events (design_id, kind, country_code, referrer)
  values (
    v_row.id,
    'view',
    case
      when p_country_code ~ '^[A-Za-z]{2}$' then upper(p_country_code)
      else null
    end,
    left(coalesce(p_referrer, ''), 500)
  );

  if v_row.notify_email is not null
     and (v_row.last_notified_at is null or v_row.last_notified_at < now() - interval '6 hours') then
    v_notify := v_row.notify_email;
    update public.shared_designs set last_notified_at = now() where id = v_row.id;
  end if;

  return jsonb_build_object(
    'viewCount', v_row.view_count,
    'notifyEmail', v_notify,
    'title', v_row.title
  );
end;
$$;

-- ---------------------------------------------------------------- owner stats
create or replace function public.get_shared_design_stats(
  p_slug text,
  p_owner_token text
) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'slug', d.slug,
    'title', d.title,
    'viewCount', d.view_count,
    'lastViewedAt', d.last_viewed_at,
    'createdAt', d.created_at,
    'expiresAt', d.expires_at,
    'notifyEmail', d.notify_email,
    'expired', d.expires_at <= now()
  )
  from public.shared_designs d
  where d.slug = p_slug and d.owner_token = p_owner_token
  limit 1;
$$;

-- ---------------------------------------------------------------- delete
create or replace function public.delete_shared_design(
  p_slug text,
  p_owner_token text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.shared_designs
  where slug = p_slug and owner_token = p_owner_token;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.create_shared_design(text, text, text, text, text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.get_shared_design(text, boolean) from public, anon, authenticated;
revoke all on function public.get_shared_design_image(text) from public, anon, authenticated;
revoke all on function public.record_shared_view(text, text, text) from public, anon, authenticated;
revoke all on function public.get_shared_design_stats(text, text) from public, anon, authenticated;
revoke all on function public.delete_shared_design(text, text) from public, anon, authenticated;

grant execute on function public.create_shared_design(text, text, text, text, text, text, text, text, integer) to service_role;
grant execute on function public.get_shared_design(text, boolean) to service_role;
grant execute on function public.get_shared_design_image(text) to service_role;
grant execute on function public.record_shared_view(text, text, text) to service_role;
grant execute on function public.get_shared_design_stats(text, text) to service_role;
grant execute on function public.delete_shared_design(text, text) to service_role;
