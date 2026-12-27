-- Run as the migration owner. Only a trusted operator populates the allowlist.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;

-- PUBLIC's built-in EXECUTE default is global. Also remove Supabase's
-- schema-specific defaults for functions created by this migration role.
alter default privileges revoke execute on functions from public, anon, authenticated, service_role;
alter default privileges in schema public, private
  revoke execute on functions from public, anon, authenticated, service_role;

create table private.admins (
  email text primary key check (email <> '' and email = lower(btrim(email)))
);
create table private.secrets (
  name text primary key,
  value text not null
);
alter table private.admins enable row level security;
alter table private.secrets enable row level security;
revoke all on private.admins, private.secrets from public, anon, authenticated, service_role;
grant select, insert, update, delete on private.secrets to service_role;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from private.admins a
    where a.email = lower(auth.jwt() ->> 'email')
      and auth.jwt() -> 'is_anonymous' = 'false'::jsonb
      and auth.jwt() #>> '{app_metadata,provider}' = 'google'
      -- Reject a password session even on an account linked to Google.
      and (not (auth.jwt() ? 'amr') or auth.jwt() -> 'amr' @> '[{"method":"oauth"}]'::jsonb)
  )
$$;
revoke all on function private.is_admin() from public, anon, authenticated, service_role;
grant execute on function private.is_admin() to authenticated;

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
    'project', 'hackathon', 'certificate', 'event', 'goal', 'nakama', 'logbook_page', 'section'
  )),
  position integer not null default 0,
  draft jsonb not null check (jsonb_typeof(draft) = 'object'),
  published jsonb check (jsonb_typeof(published) = 'object'),
  published_at timestamptz,
  hidden boolean not null default false,
  deleted_at timestamptz,
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((published is null) = (published_at is null)),
  -- Allow incomplete drafts. Validate the live snapshot, including offsets,
  -- so public reads never have to parse timestamps from untrusted drafts.
  constraint valid_live_event check (case when kind = 'event' and published is not null then (
    jsonb_typeof(published -> 'city') = 'string'
    and published ->> 'city' ~ '[^[:space:]]'
    and published ->> 'startsAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}([.][0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})$'
    and published ->> 'endsAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}([.][0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})$'
    and (published ->> 'endsAt')::timestamptz >= (published ->> 'startsAt')::timestamptz
  ) is true else true end)
);
create index content_public_order on public.content_items (position, id)
  where published is not null and not hidden and deleted_at is null;
create index content_by_kind on public.content_items (kind, position) where deleted_at is null;
create index content_trash on public.content_items (deleted_at) where deleted_at is not null;

create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.content_items on delete cascade,
  rev bigint not null,
  data jsonb not null,
  published_at timestamptz not null,
  unique (item_id, rev)
);

create table public.luma_events (
  uid text primary key,
  payload jsonb not null,
  status text not null default 'new' check (status in ('new', 'approved', 'ignored')),
  item_id uuid references public.content_items on delete set null,
  edited_fields text[] not null default '{}'
);
create index luma_pending on public.luma_events (uid) where status = 'new';
create index luma_item on public.luma_events (item_id) where item_id is not null;

create table public.push_tokens (
  token text primary key,
  created_at timestamptz not null default now()
);

alter table public.content_items enable row level security;
alter table public.content_versions enable row level security;
alter table public.luma_events enable row level security;
alter table public.push_tokens enable row level security;
revoke all on public.content_items, public.content_versions, public.luma_events, public.push_tokens
  from public, anon, authenticated, service_role;

grant select, update (position, hidden) on public.content_items to authenticated;
grant select on public.content_versions to authenticated;
grant select, insert, update, delete on public.luma_events, public.push_tokens to authenticated;
-- Server jobs only: the import, the Luma sync and push alerts.
grant select, insert, update on public.content_items, public.luma_events to service_role;
grant select, delete on public.push_tokens to service_role;
create policy manage_items on public.content_items to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy read_history on public.content_versions for select to authenticated
  using ((select private.is_admin()));
create policy manage_luma on public.luma_events to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy manage_tokens on public.push_tokens to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create function private.bump_rev() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.rev := old.rev + 1;
  new.updated_at := clock_timestamp();
  return new;
end
$$;
revoke all on function private.bump_rev() from public, anon, authenticated, service_role;
-- Reordering or hiding an item must not make an unsynced edit of it look stale.
create trigger bump_rev before update on public.content_items
  for each row when ((old.draft, old.published, old.published_at, old.deleted_at)
    is distinct from (new.draft, new.published, new.published_at, new.deleted_at))
  execute function private.bump_rev();

-- Supply a client UUID and expected_rev = 0 (or null) to create offline.
-- A missing row on update and a duplicate on create are both conflicts.
create function public.save_draft(id uuid, kind text, draft jsonb, expected_rev bigint)
returns public.content_items
language plpgsql security definer set search_path = ''
as $$
declare
  item public.content_items;
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  if coalesce(expected_rev, 0) = 0 then
    insert into public.content_items (id, kind, draft)
      values (coalesce($1, gen_random_uuid()), $2, $3)
      on conflict do nothing returning * into item;
  else
    update public.content_items i set draft = $3
      where i.id = $1 and i.kind = $2 and i.rev = $4 and i.deleted_at is null
      returning i.* into item;
  end if;
  if not found then
    raise exception using errcode = 'PT409', message = 'stale_revision';
  end if;
  return item;
end
$$;

create function public.publish_item(id uuid) returns public.content_items
language plpgsql security definer set search_path = ''
as $$
declare
  item public.content_items;
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  update public.content_items i set published = i.draft, published_at = clock_timestamp()
    where i.id = $1 and i.deleted_at is null returning i.* into strict item;
  insert into public.content_versions (item_id, rev, data, published_at)
    values (item.id, item.rev, item.published, item.published_at);
  return item;
end
$$;

-- Restoring is an edit. It takes a separate Publish to change the live copy.
create function public.restore_version(id uuid, version_id uuid) returns public.content_items
language plpgsql security definer set search_path = ''
as $$
declare
  item public.content_items;
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  update public.content_items i set draft = v.data
    from public.content_versions v
    where i.id = $1 and i.deleted_at is null and v.item_id = i.id and v.id = $2
    returning i.* into strict item;
  return item;
end
$$;

create function public.trash_item(id uuid) returns public.content_items
language plpgsql security definer set search_path = ''
as $$
declare
  item public.content_items;
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  update public.content_items i set deleted_at = clock_timestamp()
    where i.id = $1 and i.deleted_at is null returning i.* into strict item;
  return item;
end
$$;

create function public.untrash_item(id uuid) returns public.content_items
language plpgsql security definer set search_path = ''
as $$
declare
  item public.content_items;
begin
  if not private.is_admin() then raise insufficient_privilege; end if;
  update public.content_items i set deleted_at = null
    where i.id = $1 and i.deleted_at is not null returning i.* into strict item;
  return item;
end
$$;

create function public.purge_trash() returns bigint
language sql security definer set search_path = ''
as $$
  with purged as (
    delete from public.content_items where deleted_at < now() - interval '30 days' returning 1
  )
  select count(*) from purged
$$;

create function public.public_content()
returns table (id uuid, kind text, "position" integer, data jsonb)
language sql stable security definer set search_path = ''
as $$
  with live as (
    select i.id, i.kind, i.position, i.published as data,
           case when i.kind = 'event' then (i.published ->> 'endsAt')::timestamptz <= now() end as ended
    from public.content_items i
    where i.published is not null and not i.hidden and i.deleted_at is null
  )
  select l.id, l.kind, l.position,
    case
      when l.kind = 'event' then
        (l.data - 'meetingUrl') || case
          when l.ended or l.data -> 'showVenue' = 'true'::jsonb then '{}'::jsonb
          else '{"venue":"","lumaUrl":""}'::jsonb end
      when l.kind = 'hackathon' and not exists (
        select from live p where p.kind = 'project' and p.id::text = l.data ->> 'projectId'
      ) then l.data - 'projectId'
      else l.data
    end
  from live l
  where l.kind <> 'event' or l.data ->> 'attendance' = 'attended'
    or (not l.ended and coalesce(l.data ->> 'attendance', 'unanswered') = 'unanswered')
  order by l.position, l.id
$$;

revoke all on function public.save_draft(uuid, text, jsonb, bigint), public.publish_item(uuid),
  public.restore_version(uuid, uuid), public.trash_item(uuid), public.untrash_item(uuid),
  public.purge_trash(), public.public_content() from public, anon, authenticated, service_role;
grant execute on function public.save_draft(uuid, text, jsonb, bigint), public.publish_item(uuid),
  public.restore_version(uuid, uuid), public.trash_item(uuid), public.untrash_item(uuid) to authenticated;
grant execute on function public.purge_trash() to service_role;
grant execute on function public.public_content() to anon, authenticated;
