-- When a Luma event was first seen or last changed, for the phone's alerts.
alter table public.luma_events add column noticed_at timestamptz not null default now();

-- Anything that arrives between 11 PM and 6 AM in Manila is held until 3 PM.
create function private.alert_time(arrived timestamptz) returns timestamptz
language sql immutable set search_path = ''
as $$
  select case
    when extract(hour from arrived at time zone 'Asia/Manila') >= 23
      then (date_trunc('day', arrived at time zone 'Asia/Manila') + interval '1 day 15 hours') at time zone 'Asia/Manila'
    when extract(hour from arrived at time zone 'Asia/Manila') < 6
      then (date_trunc('day', arrived at time zone 'Asia/Manila') + interval '15 hours') at time zone 'Asia/Manila'
    else arrived end
$$;

-- The phone asks this in the background, with a random key it registered while Rey was signed in.
-- It only ever learns how many things are waiting, never what they say.
create function public.phone_alerts(device text, since timestamptz)
returns table (luma bigint, notes bigint, checked_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  with asked as (select greatest($2, now() - interval '3 days') as since)
  select
    (select count(*) from public.luma_events l where l.status <> 'ignored'
      and private.alert_time(l.noticed_at) > a.since and private.alert_time(l.noticed_at) <= now()),
    (select count(*) from (
        select created_at from public.comments where reviewed_at is null and removed_at is null
        union all
        select created_at from public.goal_tips where reviewed_at is null and removed_at is null
      ) n where private.alert_time(n.created_at) > a.since and private.alert_time(n.created_at) <= now()),
    now()
  from asked a
  where length($1) >= 64 and exists (select from public.push_tokens t where t.token = $1)
$$;
revoke all on function private.alert_time(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.phone_alerts(text, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.phone_alerts(text, timestamptz) to anon, authenticated;
