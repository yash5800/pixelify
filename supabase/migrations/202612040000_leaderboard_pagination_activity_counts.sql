-- Add server-side leaderboard pagination and activity totals for all tools.

create or replace function public.get_leaderboard_page_data(
  p_visitor_id uuid,
  p_period text,
  p_page integer,
  p_page_size integer
)
returns jsonb language sql stable security definer set search_path = '' as $$
  with windowed as (
    select case p_period
      when 'week' then date_trunc('week', now())
      when 'month' then date_trunc('month', now())
      else '-infinity'::timestamptz
    end as starts_at
  ), scores as (
    select l.user_id, l.score::bigint as score
    from public.leaderboard l, windowed w
    where p_period = 'all' and l.score > 0
    union all
    select st.user_id, sum(st.points)::bigint as score
    from public.score_transactions st, windowed w
    where p_period in ('week', 'month') and st.created_at >= w.starts_at
    group by st.user_id
  ), ranked as (
    select u.id, u.username, u.display_name, u.avatar_url, u.country_code, u.created_at, s.score,
      rank() over (order by s.score desc, u.created_at asc, u.id asc) as rank
    from scores s join public.users u on u.id = s.user_id
    where s.score > 0
  ), page_settings as (
    select greatest(1, least(p_page_size, 100)) as page_size,
      greatest(1, p_page) as page
  ), page_rows as (
    select r.*
    from ranked r, page_settings ps
    order by r.score desc, r.created_at asc, r.id asc
    limit (select page_size from page_settings)
    offset (((select page from page_settings)::bigint - 1) * (select page_size from page_settings)::bigint)
  ), counts as (
    select count(*)::bigint as total_players from ranked
  ), participants as (
    select count(*)::bigint as count from public.leaderboard where score > 0
  )
  select jsonb_build_object(
    'top', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.rank, r.created_at asc, r.id)
      from page_rows r
    ), '[]'::jsonb),
    'position', (select to_jsonb(r) from ranked r where r.id = p_visitor_id),
    'stats', jsonb_build_object('participants', (select count from participants)),
    'page', (select page from page_settings),
    'pageSize', (select page_size from page_settings),
    'totalPlayers', (select total_players from counts),
    'totalPages', greatest(1, ceil((select total_players from counts)::numeric / (select page_size from page_settings))::integer)
  );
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
      count(*) filter (where action = 'upscale')::bigint as upscales,
      count(*) filter (where action = 'object_removal')::bigint as object_removals,
      count(*) filter (where action = 'face_enhancement')::bigint as face_enhancements,
      count(*) filter (where action = 'photo_colorization')::bigint as photo_colorizations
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

revoke all on function public.get_leaderboard_page_data(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.get_leaderboard_page_data(uuid, text, integer, integer) to service_role;
