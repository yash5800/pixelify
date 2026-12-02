-- Extend the reward taxonomy to the three AI Studio tools.
-- Apply after 202611100000_leaderboard_init.sql.

do $$
declare constraint_name text;
begin
  select conname into constraint_name
  from pg_constraint
  where conrelid = 'public.score_transactions'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%action%';

  if constraint_name is not null then
    execute format(
      'alter table public.score_transactions drop constraint %I',
      constraint_name
    );
  end if;
end $$;

alter table public.score_transactions
  add constraint score_transactions_action_check
  check (action in (
    'background_removal',
    'upscale',
    'object_removal',
    'face_enhancement',
    'photo_colorization'
  ));

create or replace function public.award_operation_point(p_visitor_id uuid, p_operation_id uuid, p_action text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare inserted_count integer;
begin
  if p_action not in ('background_removal', 'upscale', 'object_removal', 'face_enhancement', 'photo_colorization') then raise exception 'Invalid score action'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_visitor_id::text));
  if exists (select 1 from public.score_transactions where user_id = p_visitor_id and operation_id = p_operation_id) then
    return false;
  end if;
  if (select count(*) from public.score_transactions where user_id = p_visitor_id and created_at >= now() - interval '1 hour') >= 60 then
    raise exception 'Reward rate limit exceeded';
  end if;
  insert into public.users (id, display_name) values (p_visitor_id, 'Pixelify User') on conflict (id) do nothing;
  insert into public.score_transactions (user_id, operation_id, action, points)
  values (p_visitor_id, p_operation_id, p_action, 1) on conflict (user_id, operation_id) do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then return false; end if;
  insert into public.leaderboard (user_id, score, updated_at) values (p_visitor_id, 1, now())
  on conflict (user_id) do update set score = public.leaderboard.score + 1, updated_at = now();
  return true;
end;
$$;

create or replace function public.get_activity_data(
  p_visitor_id uuid,
  p_type text default 'all',
  p_period text default 'all',
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb language sql stable security definer set search_path = '' as $$
  with windowed as (
    select case p_period
      when 'today' then date_trunc('day', now())
      when 'week' then date_trunc('week', now())
      when 'month' then date_trunc('month', now())
      else '-infinity'::timestamptz
    end as starts_at
  ), all_activity as (
    select st.id, st.user_id as visitor_id, st.action, st.points, st.created_at
    from public.score_transactions st
    where st.user_id = p_visitor_id
  ), filtered as (
    select a.* from all_activity a, windowed w
    where a.created_at >= w.starts_at
      and (p_type = 'all' or a.action = p_type)
  ), summary as (
    select
      coalesce(sum(points), 0)::bigint as points,
      count(*)::bigint as total,
      count(*) filter (where action = 'background_removal')::bigint as backgrounds,
      count(*) filter (where action = 'upscale')::bigint as upscales
    from all_activity
  )
  select jsonb_build_object(
    'activities', coalesce((
      select jsonb_agg(to_jsonb(page_rows) order by page_rows.created_at desc, page_rows.id desc)
      from (select * from filtered order by created_at desc, id desc limit greatest(1, least(p_limit, 50)) offset greatest(0, p_offset)) page_rows
    ), '[]'::jsonb),
    'totalFiltered', (select count(*) from filtered),
    'summary', (select to_jsonb(summary) from summary)
  );
$$;
