-- The extension project's team: joining by code, what each one may do, leaving and the coordinator,
-- and that nobody outside the team sees anything. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;

select plan(70);

-- Privileges.
select table_privs_are('public', 'extension_members', 'authenticated', array['SELECT'], 'the team changes only through the functions');
select table_privs_are('public', 'extension_members', 'anon', array[]::text[], 'anon: nothing on the team');
select table_privs_are('public', 'extension_task_assignees', 'authenticated', array['SELECT', 'DELETE'], 'responsibles: read and remove');
select column_privs_are('public', 'extension_task_assignees', 'project_id', 'authenticated', array['SELECT'], 'the card sets the project');
select column_privs_are('public', 'extension_projects', 'invite_code', 'authenticated', array['SELECT'], 'the code is set by the server');
select function_privs_are('public', 'extension_project_preview', array['text'], 'anon', array['EXECUTE'], 'the invite page works signed out');
select function_privs_are('public', 'join_extension_project', array['text'], 'anon', array[]::text[], 'joining needs an account');
select function_privs_are('public', 'extension_members_after_leave', array[]::text[], 'authenticated', array[]::text[], 'nobody calls the leave trigger');
select is(
  (select count(*)::integer from pg_publication_tables where pubname = 'supabase_realtime'
     and tablename in ('extension_tasks', 'extension_task_assignees', 'extension_members')),
  3, 'the board and the team change live');

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '{}', now(), now()
from (values
  ('d0000000-0000-4000-8000-000000000001'::uuid, 'ana@team.test'),
  ('d0000000-0000-4000-8000-000000000002'::uuid, 'bia@team.test'),
  ('d0000000-0000-4000-8000-000000000003'::uuid, 'caio@team.test'),
  ('d0000000-0000-4000-8000-000000000004'::uuid, 'duda@team.test')
) u (id, email);
update public.profiles set name = 'Ana' where id = 'd0000000-0000-4000-8000-000000000001';
update public.profiles set name = 'Bia' where id = 'd0000000-0000-4000-8000-000000000002';
update public.profiles set name = 'Caio' where id = 'd0000000-0000-4000-8000-000000000003';
update public.profiles set name = 'Duda' where id = 'd0000000-0000-4000-8000-000000000004';
-- Duda has a project of her own, and a file of Bia's is not tied to anything.
insert into public.extension_projects (id, user_id, name) values
  ('e0000000-0000-4000-8000-000000000009', 'd0000000-0000-4000-8000-000000000004', 'Projeto da Duda');
insert into public.extension_tasks (id, user_id, project_id, title) values
  ('e1000000-0000-4000-8000-000000000009', 'd0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000009', 'Cartão da Duda');

set local role authenticated;

-- Ana creates the project: she coordinates it, and it has its code.
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$ insert into public.extension_projects (id, name, advisor) values
     ('e0000000-0000-4000-8000-000000000001', 'Hipertensão na comunidade', 'Profa. Lima') $$,
  'Ana creates a project');
select matches((select invite_code from public.extension_projects where id = 'e0000000-0000-4000-8000-000000000001'),
  '^HIP-[A-HJ-NP-Z2-9]{3}$', 'with a code from its name');
select is((select count(*)::integer from public.extension_members), 1, 'she is its first member');
create temporary table codes on commit drop as
  select invite_code from public.extension_projects where id = 'e0000000-0000-4000-8000-000000000001';
select lives_ok(
  $$ insert into public.extension_tasks (id, project_id, title) values
     ('e1000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'Folder');
     insert into public.extension_events (id, project_id, title, starts_at) values
     ('e3000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'Visita', now());
     insert into public.extension_hours (id, project_id, worked_on, minutes, activity) values
     ('e2000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', '2026-11-20', 120, 'Reunião') $$,
  'a card, a meeting and 2h of Ana');
select lives_ok(
  $$ insert into public.extension_photos (id, project_id, mime_type, size_bytes, storage_path) values
     ('e4000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'image/webp', 1000,
      'd0000000-0000-4000-8000-000000000001/e4000000-0000-4000-8000-000000000001');
     insert into storage.objects (bucket_id, name, owner_id) values
     ('extension', 'd0000000-0000-4000-8000-000000000001/e4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001');
     insert into public.files (id, name, kind, mime_type, size_bytes, storage_path, sha256, extension_project_id) values
     ('e5000000-0000-4000-8000-000000000001', 'Roteiro.pdf', 'pdf', 'application/pdf', 1000,
      'd0000000-0000-4000-8000-000000000001/e5000000-0000-4000-8000-000000000001', repeat('e', 64), 'e0000000-0000-4000-8000-000000000001');
     insert into storage.objects (bucket_id, name, owner_id) values
     ('files', 'd0000000-0000-4000-8000-000000000001/e5000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001');
     insert into public.files (id, name, kind, mime_type, size_bytes, storage_path, sha256) values
     ('e5000000-0000-4000-8000-000000000002', 'Prova.pdf', 'pdf', 'application/pdf', 1000,
      'd0000000-0000-4000-8000-000000000001/e5000000-0000-4000-8000-000000000002', repeat('f', 64)) $$,
  'a photo, a document of the project and a file of Arquivos that is not');
select throws_ok(
  $$ update public.files set extension_project_id = 'e0000000-0000-4000-8000-000000000009'
     where id = 'e5000000-0000-4000-8000-000000000002' $$,
  '42501', null, 'a file is tied only to a project of hers');

-- Bia, before joining: only the invite page.
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select is_empty('select 1 from public.extension_projects', 'Bia does not see the project yet');
select results_eq(
  $$ select name, advisor, member_count, initials, is_member
     from public.extension_project_preview((select lower(replace(invite_code, '-', ' ')) from codes)) $$,
  $$ values ('Hipertensão na comunidade'::text, 'Profa. Lima'::text, 1, array['AN']::text[], false) $$,
  'the invite shows the project, typed any way');
select is(public.join_extension_project('ZZZ-222'), null, 'a wrong code joins nothing');
select is(public.join_extension_project((select invite_code from codes)), 'e0000000-0000-4000-8000-000000000001'::uuid,
  'Bia joins with the code');
select is(public.join_extension_project((select invite_code from codes)), 'e0000000-0000-4000-8000-000000000001'::uuid,
  'joining again changes nothing');
select is((select count(*)::integer from public.extension_members), 2, 'the team has two people');

-- Bia works on the board and the schedule like Ana.
select is((select count(*)::integer from public.extension_tasks), 1, 'she sees the board');
select lives_ok(
  $$ update public.extension_tasks set status = 'fazendo', title = 'Folder educativo' where id = 'e1000000-0000-4000-8000-000000000001' $$,
  'she moves and edits a card of Ana');
select is((select title from public.extension_tasks where id = 'e1000000-0000-4000-8000-000000000001'), 'Folder educativo', 'changed');
select lives_ok(
  $$ insert into public.extension_tasks (id, project_id, title) values
     ('e1000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Cartaz');
     update public.extension_events set place = 'UBS' where id = 'e3000000-0000-4000-8000-000000000001' $$,
  'adds a card and changes the meeting');
select is((select user_id from public.extension_tasks where id = 'e1000000-0000-4000-8000-000000000002'),
  'd0000000-0000-4000-8000-000000000002'::uuid, 'her card says she made it');

-- Hours: hers, tied to a card of the project only.
select lives_ok(
  $$ insert into public.extension_hours (id, project_id, task_id, worked_on, minutes, activity) values
     ('e2000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
      '2026-11-21', 90, 'Folder') $$,
  'Bia registers 1h30 on the card of Ana');
select throws_ok(
  $$ insert into public.extension_hours (project_id, task_id, worked_on, minutes, activity) values
     ('e0000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000009', '2026-11-21', 30, 'X') $$,
  '42501', null, 'not on a card of another project');
select is((select sum(minutes)::integer from public.extension_hours), 210, 'she sees the hours of the team');
select is_empty(
  $$ update public.extension_hours set minutes = 600 where id = 'e2000000-0000-4000-8000-000000000001' returning 1 $$,
  'she cannot change the hours of Ana');
select is_empty(
  $$ delete from public.extension_hours where id = 'e2000000-0000-4000-8000-000000000001' returning 1 $$,
  'nor delete them');

-- Photos and documents: she opens them; the photo of Ana stays Ana's.
select is((select count(*)::integer from storage.objects where bucket_id = 'extension'), 1, 'she opens the photo of Ana');
select is((select count(*)::integer from storage.objects where bucket_id = 'files'), 1, 'and the document of the project');
select results_eq('select name from public.files', $$ values ('Roteiro.pdf'::text) $$, 'never a file of Ana that is not of the project');
select is_empty(
  $$ delete from public.extension_photos where id = 'e4000000-0000-4000-8000-000000000001' returning 1 $$,
  'she cannot delete the photo of Ana');
select is_empty(
  $$ update public.files set name = 'X.pdf' where id = 'e5000000-0000-4000-8000-000000000001' returning 1 $$,
  'nor change the document');

-- What only the coordinator does.
select is_empty(
  $$ update public.extension_projects set name = 'Outro', required_hours = 10 returning 1 $$,
  'Bia cannot change the project');
select is_empty($$ delete from public.extension_projects returning 1 $$, 'nor delete it');
select throws_ok($$ select public.renew_extension_code('e0000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'nor make a new code');
select throws_ok($$ select public.remove_extension_member('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'nor remove anyone');

-- Responsibles: only people of the team.
select lives_ok(
  $$ insert into public.extension_task_assignees (task_id, user_id) values
     ('e1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001'),
     ('e1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002') $$,
  'Ana and Bia are responsible for the folder');
select is((select count(*)::integer from public.extension_task_assignees where project_id = 'e0000000-0000-4000-8000-000000000001'), 2,
  'the server ties them to the project');
select throws_ok(
  $$ insert into public.extension_task_assignees (task_id, user_id) values
     ('e1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004') $$,
  'LQ025', null, 'Duda is not of the team');
select throws_ok(
  $$ insert into public.extension_task_assignees (task_id, user_id) values
     ('e1000000-0000-4000-8000-000000000009', 'd0000000-0000-4000-8000-000000000002') $$,
  'LQ025', null, 'nor is Bia of the project of Duda');

-- The team, as the Equipe tab shows it.
select results_eq(
  $$ select name, is_coordinator, is_me, minutes from public.extension_team('e0000000-0000-4000-8000-000000000001') $$,
  $$ values ('Ana'::text, true, false, 120), ('Bia'::text, false, true, 90) $$,
  'the team: who coordinates, who is she, and the hours of each one');

-- Duda, outside: nothing at all.
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000004", "role": "authenticated"}';
select results_eq('select name from public.extension_projects', $$ values ('Projeto da Duda'::text) $$, 'Duda sees only her project');
select is_empty(
  $$ select 1 from public.extension_tasks where project_id = 'e0000000-0000-4000-8000-000000000001'
     union all select 1 from public.extension_hours union all select 1 from public.extension_events
     union all select 1 from public.extension_photos union all select 1 from public.extension_task_assignees
     union all select 1 from public.extension_members where project_id = 'e0000000-0000-4000-8000-000000000001' $$,
  'nor the cards, hours, schedule, photos, responsibles or people of the team');
select is_empty(
  $$ select 1 from storage.objects where bucket_id in ('extension', 'files')
     union all select 1 from public.files $$,
  'nor its files');
select throws_ok($$ select * from public.extension_team('e0000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'nor who is in it');
select throws_ok(
  $$ insert into public.extension_tasks (project_id, title) values ('e0000000-0000-4000-8000-000000000001', 'Intrusa') $$,
  '42501', null, 'nor add a card to it');
select is_empty(
  $$ update public.extension_tasks set title = 'X' where project_id = 'e0000000-0000-4000-8000-000000000001' returning 1 $$,
  'nor change one');

-- A full team (10): Caio cannot join; wrong codes are counted with the groups' ones.
reset role;
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('d0000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid,
  'authenticated', 'authenticated', 'extra' || n || '@team.test', '{}', now(), now()
from generate_series(1, 8) n;
insert into public.extension_members (project_id, user_id, joined_at)
select 'e0000000-0000-4000-8000-000000000001', ('d0000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, now() + n * interval '1 second'
from generate_series(1, 8) n;
insert into public.group_join_failures (user_id) select 'd0000000-0000-4000-8000-000000000004' from generate_series(1, 10);
set local role authenticated;
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000003", "role": "authenticated"}';
select throws_ok($$ select public.join_extension_project((select invite_code from codes)) $$, 'LQ024', null, 'a team has 10 people at most');
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000004", "role": "authenticated"}';
select throws_ok($$ select public.join_extension_project('ZZZ-333') $$, 'LQ023', null, 'ten wrong codes in an hour (groups too): she waits');

-- Ana makes a new code: the old one stops working.
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select isnt(public.renew_extension_code('e0000000-0000-4000-8000-000000000001'), (select invite_code from codes), 'a new code');
select is_empty($$ select 1 from public.extension_project_preview((select invite_code from codes)) $$, 'the old one leads nowhere');

-- Ana removes Bia: Bia no longer sees it, is no longer responsible, and her hours stay.
select lives_ok($$ select public.remove_extension_member('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002') $$,
  'Ana removes Bia');
select throws_ok($$ select public.remove_extension_member('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'she cannot remove herself (she leaves instead)');
select results_eq('select user_id from public.extension_task_assignees', $$ values ('d0000000-0000-4000-8000-000000000001'::uuid) $$,
  'Bia is no longer responsible for the folder');
select is((select sum(minutes)::integer from public.extension_hours), 210, 'her hours stay in the project');
select results_eq(
  $$ select name, is_member, minutes from public.extension_team('e0000000-0000-4000-8000-000000000001') where name = 'Bia' $$,
  $$ values ('Bia'::text, false, 90) $$,
  'and the team still names her, for the report');
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select is_empty('select 1 from public.extension_projects', 'Bia no longer sees the project');
select is_empty($$ select 1 from storage.objects where bucket_id = 'extension' $$, 'nor its photos');

-- Ana leaves: the oldest member coordinates now.
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select lives_ok($$ select public.leave_extension_project('e0000000-0000-4000-8000-000000000001') $$, 'Ana leaves');
reset role;
select is((select user_id from public.extension_projects where id = 'e0000000-0000-4000-8000-000000000001'),
  'd0000000-0000-4000-8000-000000000101'::uuid, 'the oldest member coordinates now');
select is((select count(*)::integer from public.extension_photos where id = 'e4000000-0000-4000-8000-000000000001'), 1,
  'the photo of Ana stays in the project');

-- The new coordinator may take the team's photo files away (deleting the project), through the
-- Storage API, which checks this rule (the database refuses deleting stored files directly).
set local role authenticated;
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000101", "role": "authenticated"}';
select ok(public.can_delete_extension_photo('d0000000-0000-4000-8000-000000000001/e4000000-0000-4000-8000-000000000001'),
  'the coordinator may remove the photo files of the team');
set local request.jwt.claims = '{"sub": "d0000000-0000-4000-8000-000000000102", "role": "authenticated"}';
select ok(not public.can_delete_extension_photo('d0000000-0000-4000-8000-000000000001/e4000000-0000-4000-8000-000000000001'),
  'another member may not');

-- Everyone leaves: the last one takes the project away.
reset role;
delete from public.extension_members where project_id = 'e0000000-0000-4000-8000-000000000001';
select is_empty(
  $$ select 1 from public.extension_projects where id = 'e0000000-0000-4000-8000-000000000001'
     union all select 1 from public.extension_hours where project_id = 'e0000000-0000-4000-8000-000000000001'
     union all select 1 from public.extension_photos where project_id = 'e0000000-0000-4000-8000-000000000001' $$,
  'the last one to leave takes the project, its hours and photos');
select is((select extension_project_id from public.files where id = 'e5000000-0000-4000-8000-000000000001'), null,
  'the document stays in Arquivos of Ana');

-- A deleted account: alone in a project, the project goes with it.
delete from auth.users where id = 'd0000000-0000-4000-8000-000000000004';
select is_empty($$ select 1 from public.extension_projects where id = 'e0000000-0000-4000-8000-000000000009' $$,
  'Duda was alone: her project went with her account');

select * from finish();
rollback;
