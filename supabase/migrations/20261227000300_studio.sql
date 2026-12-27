-- What Rey has already looked at, so Today only lists new notes.
alter table public.comments add column reviewed_at timestamptz;
alter table public.goal_tips add column reviewed_at timestamptz;
grant select (reviewed_at), update (reviewed_at) on public.comments, public.goal_tips to authenticated;
create index comments_unreviewed on public.comments (created_at) where reviewed_at is null and removed_at is null;
create index tips_unreviewed on public.goal_tips (created_at) where reviewed_at is null and removed_at is null;

-- Keys and private links can be written from the app but never read back.
create function public.save_connection(name text, value text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  if $1 not in ('luma_feed', 'gemini_key') then raise invalid_parameter_value; end if;
  if btrim(coalesce($2, '')) = '' then
    delete from private.secrets s where s.name = $1;
  else
    insert into private.secrets (name, value) values ($1, btrim($2))
      on conflict on constraint secrets_pkey do update set value = excluded.value;
  end if;
end
$$;

create function public.connections() returns table (name text, detail text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  return query
    select s.name, case when s.name in ('luma_synced_at', 'luma_error') then s.value else '' end
    from private.secrets s where s.name <> 'visitor_salt' and s.name <> 'cron_key';
end
$$;

-- The server functions read these through the service role only.
create function public.studio_secret(name text) returns text
language sql stable security definer set search_path = ''
as $$ select s.value from private.secrets s where s.name = $1 $$;
create function public.note_sync(name text, value text) returns void
language sql security definer set search_path = ''
as $$
  insert into private.secrets (name, value) select $1, $2 where $1 in ('luma_synced_at', 'luma_error')
    on conflict on constraint secrets_pkey do update set value = excluded.value
$$;

revoke all on function public.save_connection(text, text), public.connections(),
  public.studio_secret(text), public.note_sync(text, text) from public, anon, authenticated, service_role;
grant execute on function public.save_connection(text, text), public.connections() to authenticated;
grant execute on function public.studio_secret(text), public.note_sync(text, text) to service_role;

insert into private.secrets (name, value) values
  ('visitor_salt', encode(extensions.gen_random_bytes(32), 'hex')),
  ('cron_key', encode(extensions.gen_random_bytes(32), 'hex'));

-- Free on every plan: the database's own scheduler.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('luma-sync', '17 * * * *', $$
  select net.http_post(
    url := 'https://ssboxlznybwhxtpkhdfl.supabase.co/functions/v1/studio',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-cron-key', (select value from private.secrets where name = 'cron_key')),
    body := '{"action":"luma-sync"}'::jsonb, timeout_milliseconds := 20000)
  where exists (select from private.secrets where name = 'luma_feed')
$$);
select cron.schedule('empty-trash', '40 19 * * *', $$ select public.purge_trash() $$);
