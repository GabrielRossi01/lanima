-- Push notifications: her choices, a device's subscription, what only the server sees, and who
-- passed whom in this week's ranking. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

select table_privs_are('public', 'push_subscriptions', 'authenticated', array['SELECT', 'DELETE'], 'subscriptions: saved only through the function');
select table_privs_are('public', 'push_sent', 'authenticated', array[]::text[], 'what was sent: only the server');
select table_privs_are('public', 'push_rank_snapshots', 'authenticated', array[]::text[], 'the ranking snapshots: only the server');
select function_privs_are('public', 'push_rank_overtakes', array[]::text[], 'authenticated', array[]::text[], 'nobody signed in reads the others'' places');
select function_privs_are('public', 'save_push_subscription', array['text', 'text', 'text'], 'anon', array[]::text[], 'anon: no subscription');

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '{}', now(), now()
from (values
  ('a7000000-0000-4000-8000-000000000001'::uuid, 'ana@push.test'),
  ('a7000000-0000-4000-8000-000000000002'::uuid, 'bia@push.test'),
  ('a7000000-0000-4000-8000-000000000003'::uuid, 'caio@push.test')
) u (id, email);
update public.profiles set name = 'Ana' where id = 'a7000000-0000-4000-8000-000000000001';
update public.profiles set name = 'Bia' where id = 'a7000000-0000-4000-8000-000000000002';
update public.profiles set name = 'Caio', show_in_ranking = false where id = 'a7000000-0000-4000-8000-000000000003';

select results_eq(
  $$ select notify_study, notify_assessments, notify_group from public.profiles where id = 'a7000000-0000-4000-8000-000000000001' $$,
  $$ values (true, true, false) $$,
  'study and assessments on, the group off, until she chooses');

-- A shared tablet: Ana turns them on, then Bia on the same browser.
set local role authenticated;
set local request.jwt.claims = '{"sub": "a7000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$ select public.save_push_subscription('https://push.example.test/tablet', repeat('k', 87), repeat('a', 22)) $$,
  'Ana saves this device');
select is((select count(*)::integer from public.push_subscriptions), 1, 'and sees it');
select throws_ok(
  $$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
     values ('a7000000-0000-4000-8000-000000000001', 'https://x.test/a', repeat('k', 87), repeat('a', 22)) $$,
  '42501', null, 'never written directly');
select throws_ok(
  $$ select public.save_push_subscription('http://push.example.test/plain', repeat('k', 87), repeat('a', 22)) $$,
  '23514', null, 'only https endpoints');
set local request.jwt.claims = '{"sub": "a7000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select lives_ok(
  $$ select public.save_push_subscription('https://push.example.test/tablet', repeat('b', 87), repeat('c', 22)) $$,
  'Bia turns them on in the same browser');
select is((select count(*)::integer from public.push_subscriptions), 1, 'the device is hers now');
set local request.jwt.claims = '{"sub": "a7000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select is((select count(*)::integer from public.push_subscriptions), 0, 'and no longer Ana''s');
select lives_ok(
  $$ select public.save_push_subscription('https://push.example.test/' || n, repeat('k', 87), repeat('a', 22))
     from generate_series(1, 12) n $$,
  'Ana on 12 devices');
select is((select count(*)::integer from public.push_subscriptions), 10, 'only the 10 newest stay');

-- The week's ranking: Ana 10 pts, Bia 5, Caio hides. Only the server reads it.
reset role;
delete from public.group_members where user_id in (select id from auth.users where email like '%@push.test');
insert into public.groups (id, name, invite_code, admin_id) values
  ('a8000000-0000-4000-8000-000000000001', 'Turma', 'PSH-T3S', 'a7000000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id) values
  ('a8000000-0000-4000-8000-000000000001', 'a7000000-0000-4000-8000-000000000001'),
  ('a8000000-0000-4000-8000-000000000001', 'a7000000-0000-4000-8000-000000000002'),
  ('a8000000-0000-4000-8000-000000000001', 'a7000000-0000-4000-8000-000000000003');
insert into public.focus_sessions (user_id, kind, planned_min, actual_min, completed, started_at, ended_at) values
  ('a7000000-0000-4000-8000-000000000001', 'foco', 60, 60, true, now() - interval '2 hours', now() - interval '1 hour'),
  ('a7000000-0000-4000-8000-000000000002', 'foco', 30, 30, true, now() - interval '2 hours', now() - interval '90 minutes');

set local role service_role;
select is_empty($$ select * from public.push_rank_overtakes() $$, 'the first look only remembers the places');
reset role;
select results_eq(
  $$ select user_id::text, position from public.push_rank_snapshots
     where user_id in (select id from auth.users where email like '%@push.test') order by position $$,
  $$ values ('a7000000-0000-4000-8000-000000000001', 1), ('a7000000-0000-4000-8000-000000000002', 2) $$,
  'Ana 1st, Bia 2nd; Caio hides from the ranking and is not followed');

-- Bia studies 2 h more: 25 pts, past Ana.
insert into public.focus_sessions (user_id, kind, planned_min, actual_min, completed, started_at, ended_at) values
  ('a7000000-0000-4000-8000-000000000002', 'foco', 120, 120, true, now() - interval '125 minutes', now() - interval '1 minute');
set local role service_role;
select results_eq(
  $$ select user_id::text, passer, missing, back_to from public.push_rank_overtakes() $$,
  $$ values ('a7000000-0000-4000-8000-000000000001', 'Bia', 16, 1) $$,
  'Ana hears that Bia passed her: 16 pts to get the 1st place back');
select is_empty($$ select * from public.push_rank_overtakes() $$, 'once: the new places are remembered');

select * from finish();
rollback;
