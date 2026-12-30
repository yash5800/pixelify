-- Aggregate all registered users by their IP-derived country code.
-- Used by the leaderboard community globe; no per-user data is exposed.

create or replace function public.get_country_user_counts()
returns table (country_code text, count bigint)
language sql stable security definer set search_path = '' as $$
  select u.country_code, count(*)::bigint as count
  from public.users u
  where u.country_code ~ '^[A-Z]{2}$' and u.country_code <> 'XX'
  group by u.country_code
  order by count desc, u.country_code asc;
$$;

revoke all on function public.get_country_user_counts() from public, anon, authenticated;
grant execute on function public.get_country_user_counts() to service_role;
