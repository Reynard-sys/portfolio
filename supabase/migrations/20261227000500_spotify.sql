-- Spotify for the Now page. Rey pastes the app's two keys, then approves access on Spotify's own page.
create or replace function public.save_connection(name text, value text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  if $1 not in ('luma_feed', 'gemini_key', 'spotify_id', 'spotify_secret') then raise invalid_parameter_value; end if;
  if btrim(coalesce($2, '')) = '' then
    -- Leaving Spotify also forgets the access it gave
    delete from private.secrets s where s.name = $1 or ($1 = 'spotify_id' and starts_with(s.name, 'spotify_'));
  else
    insert into private.secrets (name, value) values ($1, btrim($2))
      on conflict on constraint secrets_pkey do update set value = excluded.value;
  end if;
end
$$;

create or replace function public.connections() returns table (name text, detail text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  return query
    select s.name, case when s.name in ('luma_synced_at', 'luma_error', 'spotify_since', 'spotify_error') then s.value else '' end
    from private.secrets s
    where s.name not in ('visitor_salt', 'cron_key', 'spotify_state', 'spotify_refresh', 'spotify_song');
end
$$;

create or replace function public.note_sync(name text, value text) returns void
language sql security definer set search_path = ''
as $$
  insert into private.secrets (name, value)
    select $1, $2 where $1 in ('luma_synced_at', 'luma_error')
      -- Never brings Spotify back after Rey disconnects it
      or ($1 in ('spotify_state', 'spotify_refresh', 'spotify_song', 'spotify_since', 'spotify_error')
        and exists (select from private.secrets s where s.name = 'spotify_id'))
    on conflict on constraint secrets_pkey do update set value = excluded.value
$$;
