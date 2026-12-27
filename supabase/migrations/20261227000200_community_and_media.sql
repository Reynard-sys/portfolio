-- The edge function supplies a stable, keyed digest as 64 lowercase hex digits.
-- Do not forward addresses or accept a visitor key from a browser.
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  author text not null check (char_length(btrim(author)) between 1 and 60),
  role text not null default '' check (char_length(role) <= 80),
  message text not null check (char_length(message) <= 240 and btrim(message) <> ''),
  project_mention text check (char_length(project_mention) <= 80),
  accent text not null check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default clock_timestamp(),
  featured boolean not null default false,
  removed_at timestamptz
);
create table public.goal_tips (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.content_items on delete cascade,
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  author text not null check (char_length(btrim(author)) between 1 and 60),
  kind text not null check (char_length(kind) between 1 and 40),
  message text not null check (char_length(message) <= 240 and btrim(message) <> ''),
  raised_amount bigint not null default 50000000 check (raised_amount between 1 and 1000000000),
  created_at timestamptz not null default clock_timestamp(),
  featured boolean not null default false,
  removed_at timestamptz
);
create table public.cheers (
  comment_id uuid not null references public.comments on delete cascade,
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default clock_timestamp(),
  primary key (comment_id, visitor_hash)
);
create index comments_recent on public.comments (created_at desc);
create index tips_by_goal on public.goal_tips (goal_id, created_at desc);
create index comments_by_visitor on public.comments (visitor_hash, created_at);
create index tips_by_visitor on public.goal_tips (visitor_hash, created_at);
create index cheers_by_visitor on public.cheers (visitor_hash, created_at);

alter table public.comments enable row level security;
alter table public.goal_tips enable row level security;
alter table public.cheers enable row level security;
revoke all on public.comments, public.goal_tips, public.cheers
  from public, anon, authenticated, service_role;

-- Only moderators see removed messages. Even they cannot read visitor hashes.
grant select (id, author, role, message, project_mention, accent, created_at, featured, removed_at),
  update (featured, removed_at) on public.comments to authenticated;
grant select (id, goal_id, author, kind, message, raised_amount, created_at, featured, removed_at),
  update (featured, removed_at) on public.goal_tips to authenticated;
create policy moderate_comments on public.comments to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy moderate_tips on public.goal_tips to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- A single aggregate row preserves the count even when every post was removed.
create function public.public_comments() returns table (comments jsonb, removed_count bigint)
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'author', c.author, 'role', c.role, 'message', c.message,
      'project_mention', c.project_mention, 'accent', c.accent, 'created_at', c.created_at,
      'featured', c.featured, 'cheers', (select count(*) from public.cheers h where h.comment_id = c.id)
    ) order by c.created_at desc, c.id) filter (where c.removed_at is null), '[]'::jsonb),
    count(*) filter (where c.removed_at is not null)
  from public.comments c
$$;

create function public.public_goal_tips(goal_id uuid) returns table (tips jsonb, removed_count bigint)
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'goal_id', t.goal_id, 'author', t.author, 'kind', t.kind,
      'message', t.message, 'raised_amount', t.raised_amount,
      'created_at', t.created_at, 'featured', t.featured
    ) order by t.created_at desc, t.id) filter (where t.removed_at is null), '[]'::jsonb),
    count(*) filter (where t.removed_at is not null)
  from public.goal_tips t
  join public.content_items g on g.id = t.goal_id
  where g.id = $1 and g.kind = 'goal' and g.published is not null
    and not g.hidden and g.deleted_at is null
$$;

-- Serialize concurrent submissions for one visitor. Removed posts still count
-- toward the shared five posts per ten minutes and the repeated-text check.
create function private.check_post(visitor_hash text, message text) returns void
language plpgsql set search_path = ''
as $$
declare
  recent integer;
  repeated boolean;
  since timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended($1, 0));
  since := clock_timestamp() - interval '10 minutes';
  select count(*), bool_or(lower(btrim(p.message)) = lower(btrim($2)))
    into recent, repeated
  from (
    select c.message from public.comments c where c.visitor_hash = $1 and c.created_at >= since
    union all
    select t.message from public.goal_tips t where t.visitor_hash = $1 and t.created_at >= since
  ) p;
  if recent >= 5 or repeated then
    raise exception using errcode = 'PT429', message = 'post_limit';
  end if;
end
$$;

create function public.add_comment(visitor_hash text, author text, role text, message text,
  project_mention text default null, accent text default '#7C3AED') returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  perform private.check_post($1, $4);
  insert into public.comments (visitor_hash, author, role, message, project_mention, accent)
    values ($1, $2, $3, $4, $5, $6) returning id into new_id;
  return new_id;
end
$$;

create function public.add_goal_tip(visitor_hash text, goal_id uuid, author text, kind text,
  message text, raised_amount bigint default 50000000) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  perform private.check_post($1, $5);
  perform from public.content_items g where g.id = $2 and g.kind = 'goal'
    and g.published is not null and not g.hidden and g.deleted_at is null for share;
  if not found then raise no_data_found; end if;
  insert into public.goal_tips (visitor_hash, goal_id, author, kind, message, raised_amount)
    values ($1, $2, $3, $4, $5, $6) returning id into new_id;
  return new_id;
end
$$;

create function public.add_cheer(visitor_hash text, comment_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  since timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended($1, 0));
  since := clock_timestamp() - interval '1 minute';
  if (select count(*) from public.cheers h where h.visitor_hash = $1
        and h.created_at >= since) >= 30 then
    raise exception using errcode = 'PT429', message = 'cheer_limit';
  end if;
  perform from public.comments c where c.id = $2 and c.removed_at is null for share;
  if not found then raise no_data_found; end if;
  insert into public.cheers (visitor_hash, comment_id) values ($1, $2);
end
$$;

create function public.remove_cheer(visitor_hash text, comment_id uuid) returns void
language sql security definer set search_path = ''
as $$
  delete from public.cheers h where h.visitor_hash = $1 and h.comment_id = $2
$$;

revoke all on function public.remove_cheer(text, uuid), private.check_post(text, text), public.public_comments(),
  public.public_goal_tips(uuid), public.add_comment(text, text, text, text, text, text),
  public.add_goal_tip(text, uuid, text, text, text, bigint), public.add_cheer(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.public_comments(), public.public_goal_tips(uuid) to anon, authenticated;
grant execute on function public.add_comment(text, text, text, text, text, text),
  public.add_goal_tip(text, uuid, text, text, text, bigint), public.add_cheer(text, uuid),
  public.remove_cheer(text, uuid) to service_role;

-- Public URLs work by path. Only the admin can list, so nobody can browse unpublished files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 20971520, array['image/*', 'application/pdf']);

create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select private.is_admin()));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select private.is_admin()));
create policy media_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select private.is_admin()))
  with check (bucket_id = 'media' and (select private.is_admin()));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select private.is_admin()));
