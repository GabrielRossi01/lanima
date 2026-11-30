-- Phase 9: groups, the ranking and its privacy. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;

select plan(59);

-- Privileges: the group's tables are only read; everything else goes through the functions.
select table_privs_are('public', 'groups', 'authenticated', array['SELECT'], 'groups: only read');
select table_privs_are('public', 'group_members', 'authenticated', array['SELECT'], 'group_members: only read');
select table_privs_are('public', 'activity_events', 'authenticated', array['SELECT'], 'activity_events: only read');
select table_privs_are('public', 'groups', 'anon', array[]::text[], 'anon: nothing on groups');
select table_privs_are('public', 'activity_events', 'anon', array[]::text[], 'anon: nothing on the feed');
select table_privs_are('public', 'group_join_failures', 'authenticated', array[]::text[], 'nobody reads the wrong codes');
select function_privs_are('public', 'group_preview', array['text'], 'anon', array['EXECUTE'], 'the invite page works signed out');
select function_privs_are('public', 'join_group', array['text', 'boolean'], 'anon', array[]::text[], 'joining needs an account');
select function_privs_are('public', 'group_leaderboard', array['uuid', 'text'], 'anon', array[]::text[], 'so does the ranking');
select function_privs_are('public', 'refresh_goals_event', array['uuid', 'date'], 'authenticated', array[]::text[], 'nobody writes the feed by hand');

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '{}', now(), now()
from (values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'ana@p9.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'bia@p9.test'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid, 'caio@p9.test'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid, 'duda@p9.test')
) as u (id, email);
update public.profiles set name = 'Ana' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.profiles set name = 'Bia', avatar_path = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/foto.webp'
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set name = 'Caio' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
-- Duda turned "Aparecer no ranking" off.
update public.profiles set name = 'Duda', show_in_ranking = false where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
insert into storage.objects (bucket_id, name, owner_id) values
  ('avatars', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/foto.webp', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.subjects (id, user_id, name, color) values
  ('a5000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Bioquímica', 'rosa');

set local role authenticated;

-- Ana creates the group.
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.create_group('Biomedicina 3º semestre') $$, 'Ana creates a group');
select matches((select invite_code from public.my_group()), '^BIO-[A-HJ-NP-Z2-9]{3}$', 'with a code from its name');
select ok((select is_admin from public.my_group()), 'and runs it');
select throws_ok($$ select public.create_group('Outro') $$, 'LQ020', null, 'one group at a time');
create temporary table codes on commit drop as select id, invite_code from public.my_group();
grant select on codes to authenticated;

-- Caio has his own group, for now.
set local request.jwt.claims = '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select lives_ok($$ select public.create_group('Monitoria de Anatomia') $$, 'Caio creates another group');
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'avatars' and name like 'bbbbbbbb%' $$,
  'Caio does not see the photo of Bia, who is not in his group');

-- Bia joins with the code, typed any way.
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select results_eq(
  $$ select name, member_count from public.group_preview((select lower(replace(invite_code, '-', ' ')) from codes)) $$,
  $$ values ('Biomedicina 3º semestre'::text, 1) $$,
  'the invite shows the group and its size');
select is(
  public.join_group((select lower(replace(invite_code, '-', '')) from codes)), (select id from codes),
  'Bia joins with the code typed in lowercase, without the dash');
select is(public.join_group('ZZZ-222'), null, 'a wrong code joins nothing');
select is(
  (select count(*)::integer from (select public.join_group('ZZZ-' || n) from generate_series(300, 308) n) s), 9,
  'nine more wrong codes');
select throws_ok($$ select public.join_group('ZZZ-999') $$, 'LQ023', null, 'then she has to wait');
select isnt_empty(
  $$ select 1 from storage.objects where bucket_id = 'avatars' and name like 'bbbbbbbb%' $$,
  'the group sees her photo');

-- Caio moves over: without asking it is refused; switching, his old group (only him) goes away.
set local request.jwt.claims = '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select throws_ok($$ select public.join_group((select invite_code from codes)) $$, 'LQ020', null, 'already in a group');
select throws_ok(
  $$ select * from public.group_leaderboard((select id from codes), 'semana') $$,
  '42501', null, 'nor can he see the ranking of a group that is not his');
select is_empty(
  $$ select 1 from public.activity_events where group_id = (select id from codes) $$,
  'nor its feed');
select lives_ok($$ select public.join_group((select invite_code from codes), true) $$, 'he switches');
select is((select name from public.my_group()), 'Biomedicina 3º semestre', 'and is in the new one');

set local request.jwt.claims = '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select lives_ok($$ select public.join_group((select invite_code from codes)) $$, 'Duda joins too');

-- What they did (written by the server, as the app does).
reset role;
-- created_at = now(): only the group made in this test (the local database keeps the E2E ones).
select is((select count(*)::integer from public.groups where name = 'Monitoria de Anatomia' and created_at = now()), 0,
  'his empty group went away');
alter table public.test_attempts disable trigger test_attempts_finish;
create temporary table today on commit drop as select public.sp_day(now()) as d;
grant select on today to authenticated;
-- Ana: 2 h of focus today, 30 min on each of the two days before; 12 goals done today (10 count);
-- two attempts of one test today (only the first counts: 80% → 8) and another test at 50% (5).
-- A session counts on the day it ends: ending now, it is today whatever the hour (now() stands
-- still in this transaction).
insert into public.focus_sessions (user_id, subject_id, started_at, ended_at, planned_min, actual_min)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000001',
  now() - (n * interval '1 second') - interval '60 minutes', now() - (n * interval '1 second'), 60, 60
from generate_series(0, 1) n;
insert into public.focus_sessions (user_id, started_at, ended_at, planned_min, actual_min)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', e - interval '30 minutes', e, 30, 30
from (select (((select d from today) - k)::timestamp + time '12:00') at time zone 'America/Sao_Paulo' as e
      from generate_series(1, 2) k) v;
insert into public.goals (user_id, title, date, completed_at)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Meta secreta ' || n, (select d from today), now() from generate_series(1, 12) n;
insert into public.tests (id, user_id, subject_id, title, question_ids) values
  ('a6000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000001', 'Teste 1', array[gen_random_uuid()]),
  ('a6000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null, 'Teste 2', array[gen_random_uuid()]);
insert into public.test_attempts (user_id, test_id, mode, question_ids, started_at, finished_at, score, completed) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a6000000-0000-4000-8000-000000000001', 'treino', array[gen_random_uuid()], now() - interval '20 minutes', now() - interval '2 seconds', 80, true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a6000000-0000-4000-8000-000000000001', 'treino', array[gen_random_uuid()], now() - interval '10 minutes', now() - interval '1 second', 100, true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a6000000-0000-4000-8000-000000000002', 'prova', array[gen_random_uuid()], now() - interval '4 minutes', now(), 50, true);
-- Bia: 15 h of focus today (12 count).
insert into public.focus_sessions (user_id, started_at, ended_at, planned_min, actual_min)
select 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', now() - (n * interval '1 second') - interval '180 minutes', now() - (n * interval '1 second'), 180, 180
from generate_series(1, 5) n;
-- Duda: a goal done (her feed line must not show).
insert into public.goals (user_id, title, date, completed_at)
values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Meta da Duda', (select d from today), now());

-- The ranking, as Bia sees it.
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
create temporary table week on commit drop as
select * from public.group_leaderboard((select id from codes), 'semana');
select results_eq(
  $$ select name from week order by points desc, name $$,
  $$ values ('Bia'::text), ('Ana'), ('Caio') $$,
  'Duda, hidden, is not in the ranking of the others');
select is(
  (select focus_minutes from week where name = 'Bia'), 720,
  'at most 12 h of focus count in a day');
select is((select points from week where name = 'Bia'), 123, '12 h = 120 points, plus 3 for the day');
select is((select goals from week where name = 'Ana'), 10, 'at most 10 goals count in a day');
select is((select tests from week where name = 'Ana'), 2, 'one test counts once a day');
-- 2 h (20) + 10 goals (50) + tests (8 + 5) + today (3), plus the days before that fall in this week.
select is(
  (select points from week where name = 'Ana'),
  20 + 50 + 13 + 3 + (select 8 * count(*)::integer from generate_series(1, 2) k
    where (select d from today) - k >= public.ranking_period_start('semana', (select d from today))),
  'the points of the section 5 rules');
select is((select streak from week where name = 'Ana'), 3, 'three days in a row');
select is((select bool_or(is_me) from week where name = 'Bia'), true, 'her own line is marked');
select is(
  (select count(*)::integer from public.group_leaderboard((select id from codes), 'semestre')),
  3, 'the semester works too');
select throws_ok(
  $$ select * from public.group_leaderboard((select id from codes), 'ano') $$,
  '22023', null, 'only week, month and semester');

-- The feed: no goal titles, no scores, and nothing of Duda.
select is(
  (select (payload ->> 'count')::integer from public.group_activity(50) where name = 'Ana' and kind = 'metas'), 12,
  'the goals of a day are one line, with how many');
select is(
  (select count(*)::integer from public.group_activity(50)
   where name = 'Ana' and kind = 'foco' and payload ->> 'subject' = 'Bioquímica' and payload ->> 'minutes' = '60'),
  2, 'focus says the minutes and the subject');
select is_empty(
  $$ select 1 from public.group_activity(50) where payload::text ~* 'score|nota|meta secreta|title' $$,
  'never a score or the title of a goal');
-- One line per day: yesterday's (2 days) and today's (3).
select results_eq(
  $$ select (payload ->> 'days')::integer from public.group_activity(50)
     where name = 'Ana' and kind = 'sequencia' order by 1 $$,
  $$ values (2), (3) $$,
  'the streak shows from two days on, a line per day');
select is_empty(
  $$ select 1 from public.group_activity(50) where name = 'Duda' $$,
  'Duda, hidden, is not in the feed');
select is_empty(
  $$ select 1 from public.activity_events where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' $$,
  'not even reading the table');

set local request.jwt.claims = '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select results_eq(
  $$ select hidden, is_me from public.group_leaderboard((select id from codes), 'semana') where name = 'Duda' $$,
  $$ values (true, true) $$,
  'Duda still sees her own line, marked hidden');

-- Unchecking goals takes their points and the feed line back.
reset role;
update public.goals set completed_at = null
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and title in ('Meta secreta 1', 'Meta secreta 2', 'Meta secreta 3');
select is(
  (select (payload ->> 'count')::integer from public.activity_events
   where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and kind = 'metas'), 9,
  'unchecking updates the line');
update public.goals set completed_at = null where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is_empty(
  $$ select 1 from public.activity_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and kind = 'metas' $$,
  'and none done: no line');

-- Running the group.
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok($$ select public.rename_group('Meu') $$, '42501', null, 'only the admin renames');
select throws_ok($$ select public.remove_group_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$, '42501', null, 'or removes');

set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.rename_group('Bio 3º semestre') $$, 'Ana renames it');
select isnt(public.renew_invite_code(), (select invite_code from codes), 'and gets a new code');
create temporary table new_code on commit drop as select invite_code from public.my_group();
grant select on new_code to authenticated;
select is_empty(
  $$ select * from public.group_preview((select invite_code from codes)) $$,
  'the old code no longer works');
select lives_ok(
  $$ select public.remove_group_member('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$,
  'Ana removes Bia');
select throws_ok(
  $$ select public.remove_group_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'but not herself: she leaves instead');
select lives_ok($$ select public.leave_group() $$, 'Ana leaves');

set local request.jwt.claims = '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select ok((select is_admin from public.my_group()), 'Caio, the oldest left, runs it now');
select is_empty(
  $$ select 1 from public.activity_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'and the group no longer sees what Ana did');

-- Thirty at most.
reset role;
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'p9-' || n || '@p9.test', '{}', now(), now()
from generate_series(1, 28) n;
insert into public.group_members (group_id, user_id)
select (select id from codes), id from auth.users where email like 'p9-%@p9.test';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $$ select public.join_group((select invite_code from new_code)) $$,
  'LQ022', null, 'a group of 30 is full');

select * from finish();
rollback;
