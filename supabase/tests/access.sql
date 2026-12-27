-- Run as the migration owner in a Supabase test database. All helpers run
-- with the caller's privileges. A failed assertion aborts the transaction.
begin;

create function pg_temp.check_that(ok boolean, reason text) returns void
language plpgsql as $$
begin
  if ok is not true then raise exception 'Access test failed: %', reason; end if;
end
$$;

create function pg_temp.expect_error(statement text, expected text default '42501') returns void
language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate = expected then return; end if;
    raise;
  end;
  raise exception 'Expected SQLSTATE % for %', expected, statement;
end
$$;

-- Either a privilege error or zero affected/returned rows is a denial.
create function pg_temp.denied(statement text) returns void
language plpgsql as $$
declare
  affected bigint;
begin
  execute statement;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Unexpected access: %', statement; end if;
exception when insufficient_privilege then return;
end
$$;

create function pg_temp.item(n integer) returns uuid language sql immutable as $$
  select ('03acc355-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function pg_temp.live(n integer) returns jsonb language sql stable as $$
  select data from public.public_content() where id = pg_temp.item(n)
$$;
grant execute on function pg_temp.check_that(boolean,text), pg_temp.expect_error(text,text),
  pg_temp.denied(text), pg_temp.item(integer), pg_temp.live(integer) to anon, authenticated, service_role;

-- Verify RLS even on tables that also have no client grants.
do $$
declare
  rel regclass;
  fn regprocedure;
begin
  foreach rel in array array[
    'private.admins', 'private.secrets', 'public.content_items', 'public.content_versions',
    'public.luma_events', 'public.comments', 'public.goal_tips', 'public.cheers',
    'public.push_tokens', 'storage.objects'
  ]::regclass[] loop
    perform pg_temp.check_that((select relrowsecurity from pg_class where oid = rel), 'RLS on ' || rel);
  end loop;
  foreach fn in array array[
    'private.is_admin()', 'private.bump_rev()', 'private.check_post(text,text)',
    'public.save_draft(uuid,text,jsonb,bigint)', 'public.publish_item(uuid)',
    'public.restore_version(uuid,uuid)', 'public.trash_item(uuid)', 'public.untrash_item(uuid)',
    'public.purge_trash()', 'public.public_content()', 'public.public_comments()',
    'public.public_goal_tips(uuid)', 'public.add_comment(text,text,text,text,text,text)',
    'public.add_goal_tip(text,uuid,text,text,text,bigint)', 'public.add_cheer(text,uuid)',
    'public.remove_cheer(text,uuid)'
  ]::regprocedure[] loop
    perform pg_temp.check_that((select not exists (
      select from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      where a.grantee = 0 and a.privilege_type = 'EXECUTE'
    ) and (not p.prosecdef or coalesce('search_path=""' = any(p.proconfig), false))
    from pg_proc p where p.oid = fn), 'function privileges/search path on ' || fn);
  end loop;
  perform pg_temp.check_that((select prosecdef from pg_proc where oid = 'private.is_admin()'::regprocedure),
    'admin check is security definer');
  perform pg_temp.check_that(not exists (
    select from pg_attribute a
    where a.attrelid in ('public.comments'::regclass, 'public.goal_tips'::regclass)
      and a.attnum > 0 and not a.attisdropped
      and has_column_privilege('authenticated', a.attrelid, a.attnum, 'UPDATE')
          <> (a.attname in ('featured', 'removed_at'))
  ), 'moderation is restricted to exactly two columns');
end
$$;

insert into private.admins (email) values ('schema-admin@example.invalid');
select pg_temp.check_that((select public and file_size_limit = 20971520
  and allowed_mime_types = array['image/*', 'application/pdf']
  from storage.buckets where id = 'media'), 'public media size and types');
select set_config('test.admin', '{"role":"authenticated","email":"schema-admin@example.invalid",
  "is_anonymous":false,"app_metadata":{"provider":"google"},"amr":[{"method":"oauth"}]}', true);
select set_config('test.before_removed', removed_count::text, true) from public.public_comments();

set local role authenticated;
select set_config('request.jwt.claims', current_setting('test.admin'), true);
select pg_temp.check_that(private.is_admin(), 'allowlisted Google session');

do $$
declare
  i public.content_items;
  v uuid;
  base jsonb := '{"title":"Upcoming","startsAt":"2099-01-02T00:00:00+08:00",
    "endsAt":"2099-01-01T17:00:00Z","city":"Taguig","venue":"Private Hall",
    "lumaUrl":"private-invite","meetingUrl":"secret-call","showVenue":false,"attendance":"unanswered"}';
  past jsonb := base || '{"startsAt":"2001-01-01T00:00:00Z","endsAt":"2001-01-02T00:00:00Z"}';
  bad jsonb;
  n integer;
begin
  perform pg_temp.expect_error($q$select public.save_draft(pg_temp.item(1),'other','{}',0)$q$, '23514');
  i := public.save_draft(pg_temp.item(1), 'project', '{"title":"First"}', 0);
  perform pg_temp.check_that(i.rev = 1 and pg_temp.live(1) is null, 'draft is private');
  perform pg_temp.expect_error($q$select public.save_draft(pg_temp.item(1),'project','{}',0)$q$, 'PT409');
  i := public.publish_item(i.id);
  select id into strict v from public.content_versions where item_id = i.id and rev = 2;
  perform pg_temp.check_that(i.rev = 2 and i.published_at is not null, 'publish increments revision');
  i := public.save_draft(i.id, i.kind, '{"title":"Second"}', i.rev);
  perform pg_temp.expect_error($q$select public.save_draft(pg_temp.item(1),'project','{}',2)$q$, 'PT409');
  perform pg_temp.check_that(i.rev = 3 and pg_temp.live(1) = '{"title":"First"}', 'stale save and draft isolation');
  i := public.publish_item(i.id);
  i := public.restore_version(i.id, v);
  perform pg_temp.check_that(i.rev = 5 and i.draft = '{"title":"First"}'
    and pg_temp.live(1) = '{"title":"Second"}' and
    (select count(*) = 2 from public.content_versions where item_id = i.id),
    'restore into draft with both published snapshots preserved');
  update public.content_items set position = 23, hidden = true where id = i.id returning * into strict i;
  perform pg_temp.check_that(i.rev = 5 and i.updated_at >= i.created_at and pg_temp.live(1) is null,
    'hide and reorder leave the revision alone');
  perform public.save_draft(pg_temp.item(2), 'hackathon', jsonb_build_object('projectId', i.id), 0);
  perform public.publish_item(pg_temp.item(2));
  perform pg_temp.check_that(pg_temp.live(2) = '{}', 'hidden project link');
  update public.content_items set hidden = false where id = i.id;
  perform pg_temp.check_that(pg_temp.live(2) ->> 'projectId' = i.id::text, 'public project link');
  perform pg_temp.expect_error(format('select public.restore_version(pg_temp.item(2), %L)', v), 'P0002');
  i := public.trash_item(i.id);
  perform pg_temp.check_that(i.rev = 6 and pg_temp.live(1) is null and pg_temp.live(2) = '{}', 'trashed project');
  perform pg_temp.expect_error('select public.publish_item(pg_temp.item(1))', 'P0002');
  i := public.untrash_item(i.id);
  perform pg_temp.check_that(i.rev = 7 and pg_temp.live(1) = '{"title":"Second"}', 'untrash');

  perform public.save_draft(pg_temp.item(3), 'project', '{"title":"Never published"}', null);
  perform public.save_draft(pg_temp.item(4), 'hackathon', jsonb_build_object('projectId', pg_temp.item(3)), 0);
  perform public.publish_item(pg_temp.item(4));
  perform public.save_draft(pg_temp.item(5), 'goal', '{"title":"Public goal"}', 0);
  perform public.publish_item(pg_temp.item(5));

  i := public.save_draft(pg_temp.item(6), 'event', '{}', 0);
  foreach bad in array array[
    base - 'endsAt', base || '{"endsAt":null}', base - 'startsAt',
    base || '{"endsAt":"2099-01-01T15:59:59Z"}', base - 'city',
    base || '{"city":"   "}', base || '{"city":null}'
  ] loop
    i := public.save_draft(i.id, i.kind, bad, i.rev);
    perform pg_temp.expect_error('select public.publish_item(pg_temp.item(6))', '23514');
  end loop;
  perform pg_temp.check_that(not exists (select from public.content_versions where item_id = i.id),
    'invalid event created no versions');
  perform public.save_draft(i.id, i.kind, base, i.rev);
  perform public.publish_item(i.id);
  perform public.save_draft(pg_temp.item(7), 'event', base || '{"showVenue":true}', 0);
  perform public.save_draft(pg_temp.item(8), 'event', past || '{"attendance":"attended"}', 0);
  perform public.save_draft(pg_temp.item(9), 'event', past, 0);
  perform public.save_draft(pg_temp.item(10), 'event', base || '{"attendance":"missed"}', 0);
  perform public.save_draft(pg_temp.item(11), 'event', past || '{"attendance":"missed"}', 0);
  for n in 7..11 loop perform public.publish_item(pg_temp.item(n)); end loop;

  for n in 12..14 loop
    perform public.save_draft(pg_temp.item(n), 'certificate', '{"title":"Private certificate"}', 0);
    perform public.publish_item(pg_temp.item(n));
    if n = 12 then
      update public.content_items set hidden = true where id = pg_temp.item(n);
    else
      perform public.trash_item(pg_temp.item(n));
    end if;
  end loop;
  perform public.save_draft(pg_temp.item(15), 'nakama', '{}', 0);
  perform public.save_draft(pg_temp.item(16), 'logbook_page', '{}', 0);
  perform public.save_draft(pg_temp.item(17), 'section', '{}', 0);
end
$$;

insert into public.luma_events (uid, payload, item_id, edited_fields)
values ('schema-test', '{"meetingUrl":"private"}', pg_temp.item(6), array['city']);
update public.luma_events set status = 'ignored' where uid = 'schema-test';
update public.luma_events set status = 'approved' where uid = 'schema-test';
select pg_temp.check_that((select status = 'approved' and edited_fields = array['city']
  from public.luma_events where uid = 'schema-test'), 'admin Luma edits');
select pg_temp.expect_error($q$update public.luma_events set status = 'invalid' where uid = 'schema-test'$q$, '23514');
select pg_temp.expect_error($q$insert into public.luma_events(uid,payload) values ('schema-test','{}')$q$, '23505');
insert into public.push_tokens (token) values ('schema-test');
select pg_temp.check_that(exists (select from public.push_tokens where token = 'schema-test'),
  'admin can read tokens');
insert into storage.objects (bucket_id, name) values ('media', 'schema-test/image.jpg');
select pg_temp.check_that((select count(*) = 1 from storage.objects where bucket_id = 'media'), 'admin lists media');

reset role;
update public.content_items set deleted_at = now() - interval '31 days' where id = pg_temp.item(14);
update public.content_items set deleted_at = now() - interval '30 days' where id = pg_temp.item(13);

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select pg_temp.expect_error('select * from private.admins');
select pg_temp.expect_error('update public.comments set message = message');
select pg_temp.expect_error('update public.goal_tips set message = message');
insert into private.secrets (name, value) values ('schema-test', 'test-value');
select pg_temp.check_that((select value = 'test-value' from private.secrets where name = 'schema-test'),
  'service secret access');
select public.purge_trash();
reset role;
select pg_temp.check_that(not exists (select from public.content_items where id = pg_temp.item(14))
  and not exists (select from public.content_versions where item_id = pg_temp.item(14))
  and exists (select from public.content_items where id = pg_temp.item(13)), 'strict 30-day cutoff and cascade');

set local role service_role;
do $$
declare
  c uuid;
  n integer;
  key_a text := repeat('a',64);
  key_b text := repeat('b',64);
begin
  perform pg_temp.expect_error($q$select public.add_comment('192.0.2.1','A','','invalid')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('a',64),'A','','')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('a',64),'A','',repeat('x',241))$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('a',64),pg_temp.item(5),'A','Tool Rec','')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('a',64),pg_temp.item(5),'A','Tool Rec',repeat('x',241))$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('a',64),pg_temp.item(3),'A','Tool Rec','idea')$q$, 'P0002');
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('a',64),pg_temp.item(5),'A','Tool Rec','idea',-1)$q$, '23514');

  c := public.add_comment(key_a,'Alice','Designer','A','Mention','#0290AB');
  perform set_config('test.comment', c::text, true);
  perform set_config('test.removed_comment', public.add_comment(key_a,'Bob','','removed-comment')::text, true);
  perform set_config('test.pending_comment', public.add_comment(key_a,'Cy','',repeat('c',240))::text, true);
  perform pg_temp.expect_error($q$select public.add_comment(repeat('a',64),'A','',' a ')$q$, 'PT429');
  perform set_config('test.removed_tip',
    public.add_goal_tip(key_a,pg_temp.item(5),'Dan','Resource','removed-tip')::text, true);
  perform set_config('test.tip',
    public.add_goal_tip(key_a,pg_temp.item(5),'Elle','Study Tip',repeat('z',240))::text, true);
  perform pg_temp.expect_error($q$select public.add_comment(repeat('a',64),'A','','sixth')$q$, 'PT429');
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('a',64),pg_temp.item(5),'A','Resource','sixth')$q$, 'PT429');
  perform set_config('test.pending_tip',
    public.add_goal_tip(key_b,pg_temp.item(5),'Finn','Resource','B',123)::text, true);

  perform public.add_cheer(key_a, c);
  perform pg_temp.expect_error($q$select public.add_cheer(repeat('a',64),current_setting('test.comment')::uuid)$q$, '23505');
  perform public.add_cheer(key_b, c);
  for n in 1..30 loop
    c := public.add_comment(lpad(n::text,64,'0'),'Tester','','Cheer target');
    perform public.add_cheer(repeat('f',64), c);
  end loop;
  perform pg_temp.expect_error($q$select public.add_cheer(repeat('f',64),current_setting('test.comment')::uuid)$q$, 'PT429');
end
$$;

reset role;
-- Move only the synthetic visitor's activity outside both rate windows.
update public.comments set created_at = now() - interval '11 minutes'
  where id = current_setting('test.comment')::uuid;
update public.cheers set created_at = now() - interval '2 minutes'
  where visitor_hash = repeat('f',64) and comment_id in
    (select id from public.comments where message = 'Cheer target');
set local role service_role;
select public.add_comment(repeat('a',64),'Alice','Designer','A');
select public.add_cheer(repeat('f',64),current_setting('test.pending_comment')::uuid);
reset role;
-- Admin and ordinary callers alike must go through the service to post.
create function pg_temp.client_limits() returns void language plpgsql as $$
begin
  perform pg_temp.expect_error('select * from private.admins');
  perform pg_temp.expect_error('select * from private.secrets');
  perform pg_temp.expect_error($q$insert into private.admins values ('outsider@example.invalid')$q$);
  perform pg_temp.expect_error($q$insert into private.secrets values ('bad','bad')$q$);
  perform pg_temp.expect_error('select public.purge_trash()');
  perform pg_temp.expect_error('delete from public.content_items');
  perform pg_temp.expect_error($q$insert into public.content_items(kind,draft) values ('event','{}')$q$);
  perform pg_temp.expect_error($q$update public.content_items set published = '{}'$q$);
  perform pg_temp.expect_error($q$update public.content_items set draft = '{}'$q$);
  perform pg_temp.expect_error('update public.content_items set rev = 1');
  perform pg_temp.expect_error('update public.content_items set deleted_at = null');
  perform pg_temp.expect_error('delete from public.content_versions');
  perform pg_temp.expect_error($q$update public.content_versions set data = '{}'$q$);
  perform pg_temp.expect_error('select visitor_hash from public.comments');
  perform pg_temp.expect_error('select visitor_hash from public.goal_tips');
  perform pg_temp.expect_error('select * from public.cheers');
  perform pg_temp.expect_error($q$insert into public.comments(visitor_hash,author,message,accent)
    values (repeat('c',64),'A','spoof','#fff')$q$);
  perform pg_temp.expect_error($q$insert into public.goal_tips(visitor_hash,goal_id,author,kind,message)
    values (repeat('c',64),pg_temp.item(5),'A','Resource','spoof')$q$);
  perform pg_temp.expect_error($q$insert into public.cheers(comment_id,visitor_hash)
    values (current_setting('test.comment')::uuid,repeat('c',64))$q$);
  perform pg_temp.expect_error($q$update public.comments set message = 'changed'$q$);
  perform pg_temp.expect_error($q$update public.comments set author = 'changed'$q$);
  perform pg_temp.expect_error($q$update public.goal_tips set message = 'changed'$q$);
  perform pg_temp.expect_error('update public.goal_tips set raised_amount = 1');
  perform pg_temp.expect_error('delete from public.comments');
  perform pg_temp.expect_error('delete from public.goal_tips');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('c',64),'A','','spoof')$q$);
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('c',64),pg_temp.item(5),'A','Resource','spoof')$q$);
  perform pg_temp.expect_error($q$select public.add_cheer(repeat('c',64),current_setting('test.comment')::uuid)$q$);
end
$$;
grant execute on function pg_temp.client_limits() to anon, authenticated;

set local role authenticated;
select set_config('request.jwt.claims', current_setting('test.admin'), true);
select pg_temp.client_limits();
update public.comments set featured = true where id = current_setting('test.comment')::uuid;
update public.comments set removed_at = now() where id = current_setting('test.removed_comment')::uuid;
update public.goal_tips set removed_at = now() where goal_id = pg_temp.item(5);
select pg_temp.check_that((select tips = '[]' and removed_count = 3
  from public.public_goal_tips(pg_temp.item(5))), 'all tips removed');
update public.goal_tips set removed_at = null, featured = (id = current_setting('test.tip')::uuid)
  where goal_id = pg_temp.item(5) and id <> current_setting('test.removed_tip')::uuid;
update public.content_items set hidden = true where id = pg_temp.item(5);
select pg_temp.check_that((select tips = '[]' and removed_count = 0
  from public.public_goal_tips(pg_temp.item(5))), 'private goal leaks no tip count');

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select pg_temp.expect_error($q$select public.add_cheer(repeat('c',64),current_setting('test.removed_comment')::uuid)$q$, 'P0002');
select pg_temp.expect_error($q$select public.add_goal_tip(repeat('c',64),pg_temp.item(5),'A','Resource','hidden goal')$q$, 'P0002');

set local role authenticated;
select set_config('request.jwt.claims', current_setting('test.admin'), true);
update public.content_items set hidden = false where id = pg_temp.item(5);

reset role;
create function pg_temp.visitor_checks() returns void language plpgsql as $$
declare
  feed jsonb;
  removed bigint;
begin
  perform pg_temp.client_limits();
  perform pg_temp.denied('select id from public.content_items');
  perform pg_temp.denied('select id from public.content_versions');
  perform pg_temp.denied('select uid from public.luma_events');
  perform pg_temp.denied('select token from public.push_tokens');
  perform pg_temp.denied('select id from public.comments');
  perform pg_temp.denied('select id from public.goal_tips');
  perform pg_temp.denied('update public.content_items set hidden = true');
  perform pg_temp.denied('update public.comments set featured = false, removed_at = null');
  perform pg_temp.denied('update public.goal_tips set featured = false, removed_at = null');
  perform pg_temp.denied('delete from public.luma_events');
  perform pg_temp.denied('delete from public.push_tokens');
  perform pg_temp.expect_error($q$insert into public.push_tokens(token) values ('unwanted')$q$);
  perform pg_temp.expect_error($q$insert into public.luma_events(uid,payload) values ('unwanted','{}')$q$);
  perform set_config('storage.operation', 'object.list', true);
  perform pg_temp.denied($q$select name from storage.objects where bucket_id = 'media'$q$);
  perform set_config('storage.operation', 'object.list_v2', true);
  perform pg_temp.denied($q$select name from storage.objects where bucket_id = 'media'$q$);
  perform set_config('storage.operation', 'object.upload', true);
  perform pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values ('media','spoof.jpg')$q$);
  perform pg_temp.denied($q$update storage.objects set name = 'spoof.jpg' where bucket_id = 'media'$q$);
  perform pg_temp.expect_error($q$select public.save_draft(pg_temp.item(1),'project','{}',9)$q$);
  perform pg_temp.expect_error('select public.publish_item(pg_temp.item(1))');
  perform pg_temp.expect_error('select public.restore_version(pg_temp.item(1),pg_temp.item(2))');
  perform pg_temp.expect_error('select public.trash_item(pg_temp.item(1))');
  perform pg_temp.expect_error('select public.untrash_item(pg_temp.item(13))');

  perform pg_temp.check_that((select array_agg(id order by id) = array[
    pg_temp.item(1),pg_temp.item(2),pg_temp.item(4),pg_temp.item(5),
    pg_temp.item(6),pg_temp.item(7),pg_temp.item(8)]
    from public.public_content() where id between pg_temp.item(1) and pg_temp.item(17)),
    'public IDs and count exclude drafts, trash, hidden, missed and unanswered past events');
  perform pg_temp.check_that((select position = 23 and kind = 'project' and data = '{"title":"Second"}'
    from public.public_content() where id = pg_temp.item(1)), 'only live project fields');
  perform pg_temp.check_that(pg_temp.live(4) = '{}' and pg_temp.live(2) ->> 'projectId' = pg_temp.item(1)::text,
    'draft project reference removed, live reference kept');
  perform pg_temp.check_that(pg_temp.live(6) @> '{"city":"Taguig","venue":"","lumaUrl":""}'
    and not (pg_temp.live(6) ? 'meetingUrl'), 'upcoming venue, invite and call private');
  perform pg_temp.check_that(pg_temp.live(7) @> '{"venue":"Private Hall","lumaUrl":"private-invite"}'
    and not (pg_temp.live(7) ? 'meetingUrl'), 'showVenue does not reveal call');
  perform pg_temp.check_that(pg_temp.live(8) @> '{"venue":"Private Hall","lumaUrl":"private-invite"}'
    and not (pg_temp.live(8) ? 'meetingUrl'), 'attended event does not reveal call');

  select comments, removed_count into strict feed, removed from public.public_comments();
  perform pg_temp.check_that(removed = current_setting('test.before_removed')::bigint + 1
    and not (feed @> jsonb_build_array(jsonb_build_object('id',current_setting('test.removed_comment'))))
    and not exists (select from jsonb_array_elements(feed) e where e ? 'visitor_hash' or e ? 'removed_at'),
    'comment removal count and privacy');
  perform pg_temp.check_that(feed @> jsonb_build_array(
    jsonb_build_object('id',current_setting('test.comment'),'author','Alice','role','Designer',
      'message','A','project_mention','Mention','accent','#0290AB','featured',true,'cheers',2),
    jsonb_build_object('id',current_setting('test.pending_comment'),'featured',false,'message',repeat('c',240))
  ), 'featured and pending comments with shared cheers');
  select tips, removed_count into strict feed, removed from public.public_goal_tips(pg_temp.item(5));
  perform pg_temp.check_that(removed = 1 and jsonb_array_length(feed) = 2
    and not exists (select from jsonb_array_elements(feed) e where e ? 'visitor_hash' or e ? 'removed_at')
    and feed @> jsonb_build_array(
      jsonb_build_object('id',current_setting('test.tip'),'featured',true,'raised_amount',50000000),
      jsonb_build_object('id',current_setting('test.pending_tip'),'featured',false,'raised_amount',123)
    ), 'visible tips, bounty amounts and removed count');
end
$$;
grant execute on function pg_temp.visitor_checks() to anon, authenticated;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.expect_error('select private.is_admin()');
select pg_temp.visitor_checks();

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","email":"stranger@example.invalid",
  "is_anonymous":false,"app_metadata":{"provider":"google"},"user_metadata":{"email":"schema-admin@example.invalid"}}', true);
select pg_temp.check_that(not private.is_admin(), 'stranger with spoofed metadata');
select pg_temp.visitor_checks();

do $$
declare
  claims jsonb;
  admin_claims jsonb := current_setting('test.admin')::jsonb;
begin
  foreach claims in array array[
    admin_claims || '{"is_anonymous":true}',
    admin_claims - 'is_anonymous',
    admin_claims - 'email',
    admin_claims || '{"app_metadata":{"provider":"email","providers":["google"]},"user_metadata":{"provider":"google"}}',
    admin_claims || '{"amr":[{"method":"password"}]}',
    admin_claims - 'app_metadata' || '{"user_metadata":{"provider":"google"}}'
  ] loop
    perform set_config('request.jwt.claims', claims::text, true);
    perform pg_temp.check_that(not private.is_admin(), 'invalid admin claims');
    perform pg_temp.denied('select id from public.content_items');
    perform pg_temp.expect_error('select public.publish_item(pg_temp.item(1))');
  end loop;
end
$$;

-- Server jobs, size limits, taking back a cheer, and reordering without conflicts
reset role;
do $$
declare
  c uuid := current_setting('test.comment')::uuid;
  before bigint;
  key text := repeat('9', 64);
begin
  set local role service_role;
  insert into public.luma_events (uid, payload) values ('sync-test', '{}');
  update public.luma_events set payload = '{"a":1}' where uid = 'sync-test';
  perform token from public.push_tokens;
  perform pg_temp.expect_error($q$select public.add_comment(repeat('9',64), repeat('a',61), '', 'hi')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('9',64), '  ', '', 'hi')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('9',64), 'A', repeat('r',81), 'hi')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('9',64), 'A', '', '   ')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_comment(repeat('9',64), 'A', '', 'hi', null, 'url(x)')$q$, '23514');
  perform pg_temp.expect_error($q$select public.add_goal_tip(repeat('9',64), pg_temp.item(5), 'A', 'Tip', 'hi', 1000000001)$q$, '23514');
  perform public.add_cheer(key, c);
  perform public.remove_cheer(key, c);
  perform public.add_cheer(key, c);
  perform public.remove_cheer(key, c);
  reset role;
  perform pg_temp.check_that(not exists (select from public.cheers where visitor_hash = key), 'cheer taken back');

  select rev into before from public.content_items where id = pg_temp.item(1);
  update public.content_items set position = position + 1 where id = pg_temp.item(1);
  perform pg_temp.check_that((select rev = before from public.content_items where id = pg_temp.item(1)), 'reordering keeps rev');
  update public.content_items set draft = draft || '{"touched":true}' where id = pg_temp.item(1);
  perform pg_temp.check_that((select rev = before + 1 from public.content_items where id = pg_temp.item(1)), 'editing raises rev');
end
$$;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.expect_error($q$select public.remove_cheer(repeat('9',64), current_setting('test.comment')::uuid)$q$);

reset role;
rollback;
