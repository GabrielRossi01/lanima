-- Phase 8: extension projects, board, hours, schedule, photos and project files. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;

select plan(62);

-- Privileges: table-wide, then the only columns she may write.
select table_privs_are('public', 'extension_projects', 'authenticated', array['SELECT', 'DELETE'], 'authenticated: reads and deletes projects');
select table_privs_are('public', 'extension_tasks', 'authenticated', array['SELECT', 'DELETE'], 'authenticated: reads and deletes cards');
select table_privs_are('public', 'extension_hours', 'authenticated', array['SELECT', 'DELETE'], 'authenticated: reads and deletes hours');
select table_privs_are('public', 'extension_events', 'authenticated', array['SELECT', 'DELETE'], 'authenticated: reads and deletes events');
select table_privs_are('public', 'extension_photos', 'authenticated', array['SELECT', 'DELETE'], 'authenticated: reads and deletes photos');
select table_privs_are('public', 'extension_projects', 'anon', array[]::text[], 'anon: nothing on projects');
select table_privs_are('public', 'extension_tasks', 'anon', array[]::text[], 'anon: nothing on cards');
select table_privs_are('public', 'extension_hours', 'anon', array[]::text[], 'anon: nothing on hours');
select table_privs_are('public', 'extension_events', 'anon', array[]::text[], 'anon: nothing on events');
select table_privs_are('public', 'extension_photos', 'anon', array[]::text[], 'anon: nothing on photos');
select column_privs_are('public', 'extension_tasks', 'done_at', 'authenticated', array['SELECT'], 'done_at is kept by the server');
select column_privs_are('public', 'extension_tasks', 'user_id', 'authenticated', array['SELECT'], 'nor the owner of a card');
select column_privs_are('public', 'extension_photos', 'size_bytes', 'authenticated', array['INSERT', 'SELECT'], 'the size of a photo never changes');
select column_privs_are('public', 'files', 'extension_project_id', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'a file can be tied to a project');
select function_privs_are('public', 'extension_tasks_done_at', array[]::text[], 'authenticated', array[]::text[], 'nobody calls the done_at trigger');

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'authenticated', 'authenticated', 'ana@p8.test', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'bia@p8.test', '{}', now(), now());
-- Bia's project, with a card, hours, a meeting, a photo and a file.
insert into public.extension_projects (id, user_id, name) values
  ('b0000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Saúde na praça');
insert into public.extension_tasks (id, user_id, project_id, title) values
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b0000000-0000-4000-8000-000000000001', 'Folder');
insert into public.extension_hours (id, user_id, project_id, worked_on, minutes, activity) values
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b0000000-0000-4000-8000-000000000001', '2026-11-20', 60, 'Reunião');
insert into public.extension_events (id, user_id, project_id, title, starts_at) values
  ('b3000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b0000000-0000-4000-8000-000000000001', 'Visita', '2026-11-30 19:00:00+00');
insert into public.extension_photos (id, user_id, project_id, mime_type, size_bytes, storage_path) values
  ('b4000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b0000000-0000-4000-8000-000000000001',
   'image/webp', 1000, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b4000000-0000-4000-8000-000000000001');
insert into storage.objects (bucket_id, name, owner_id) values
  ('extension', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b4000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Ana sees nothing of Bia.
select is_empty('select 1 from public.extension_projects', 'Ana does not see the projects of Bia');
select is_empty('select 1 from public.extension_tasks', 'nor the cards');
select is_empty('select 1 from public.extension_hours', 'nor the hours');
select is_empty('select 1 from public.extension_events', 'nor the schedule');
select is_empty('select 1 from public.extension_photos', 'nor the photos');
select is_empty($$ select 1 from storage.objects where bucket_id = 'extension' $$, 'nor the stored photos');

-- Her own project.
select lives_ok(
  $$ insert into public.extension_projects (id, name, advisor, due_date) values
     ('a0000000-0000-4000-8000-000000000001', 'Hipertensão na comunidade', 'Profa. Lima', '2026-12-15') $$,
  'Ana creates a project');
select is((select required_hours from public.extension_projects), 60, 'that asks for 60 hours unless she says otherwise');
select throws_ok(
  $$ insert into public.extension_projects (name) values ('   ') $$,
  '23514', null, 'a project has a name');

-- Nothing of hers can point at Bia's (since the team: refused by the team's policies, 42501).
select throws_ok(
  $$ insert into public.extension_tasks (project_id, title) values ('b0000000-0000-4000-8000-000000000001', 'Intrusa') $$,
  '42501', null, 'Ana cannot add a card to the project of Bia');
select throws_ok(
  $$ insert into public.extension_hours (project_id, worked_on, minutes, activity) values
     ('b0000000-0000-4000-8000-000000000001', '2026-11-28', 60, 'X') $$,
  '42501', null, 'nor hours');
select throws_ok(
  $$ insert into public.extension_hours (project_id, task_id, worked_on, minutes, activity) values
     ('a0000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '2026-11-28', 60, 'X') $$,
  '42501', null, 'nor tie her hours to a card of Bia');
select throws_ok(
  $$ insert into public.extension_events (project_id, title, starts_at) values
     ('b0000000-0000-4000-8000-000000000001', 'X', now()) $$,
  '42501', null, 'nor add to the schedule of Bia');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
     ('extension', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/novo', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'nor upload into the folder of Bia');

-- The board.
select lives_ok(
  $$ insert into public.extension_tasks (id, project_id, title, label, label_color, due_date, position) values
     ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Preparar folder', 'Material', 'celeste', '2026-11-28', 1) $$,
  'a card with label and date');
select is((select done_at from public.extension_tasks where id = 'a1000000-0000-4000-8000-000000000001'), null, 'not done yet');
select throws_ok(
  $$ insert into public.extension_tasks (project_id, title, label) values ('a0000000-0000-4000-8000-000000000001', 'X', 'Ética') $$,
  '23514', null, 'a label has its color');
select throws_ok(
  $$ insert into public.extension_tasks (project_id, title, status) values ('a0000000-0000-4000-8000-000000000001', 'X', 'pronto') $$,
  '23514', null, 'only the three columns');
select lives_ok(
  $$ update public.extension_tasks set status = 'feito', position = 0.5 where id = 'a1000000-0000-4000-8000-000000000001' $$,
  'moved to Feito');
select isnt((select done_at from public.extension_tasks where id = 'a1000000-0000-4000-8000-000000000001'), null, 'the server notes when');
select lives_ok(
  $$ update public.extension_tasks set status = 'fazendo' where id = 'a1000000-0000-4000-8000-000000000001' $$,
  'moved back');
select is((select done_at from public.extension_tasks where id = 'a1000000-0000-4000-8000-000000000001'), null, 'is not done anymore');
select throws_ok(
  $$ update public.extension_tasks set done_at = now() $$,
  '42501', null, 'done_at cannot be written');

-- Hours: made offline, sent twice, counted once.
select lives_ok(
  $$ insert into public.extension_hours (id, project_id, task_id, worked_on, minutes, activity) values
     ('a2000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
      '2026-11-28', 210, 'Aferição de pressão na feira de saúde') $$,
  'Ana registers 3h30');
select lives_ok(
  $$ insert into public.extension_hours (id, project_id, task_id, worked_on, minutes, activity) values
     ('a2000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
      '2026-11-28', 210, 'Aferição de pressão na feira de saúde')
     on conflict (id) do nothing $$,
  'the same registration sent again (it was offline)');
select is((select sum(minutes)::integer from public.extension_hours), 210, 'counts once');
select throws_ok(
  $$ insert into public.extension_hours (project_id, worked_on, minutes, activity) values
     ('a0000000-0000-4000-8000-000000000001', '2026-11-28', 0, 'X') $$,
  '23514', null, 'at least a minute');
select throws_ok(
  $$ insert into public.extension_hours (project_id, worked_on, minutes, activity) values
     ('a0000000-0000-4000-8000-000000000001', '2026-11-28', 1441, 'X') $$,
  '23514', null, 'at most a day');

-- Schedule.
select lives_ok(
  $$ insert into public.extension_events (id, project_id, title, kind, starts_at, ends_at, place) values
     ('a3000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Feira de saúde', 'acao',
      '2026-11-28 11:00:00+00', '2026-11-28 15:00:00+00', 'Praça central') $$,
  'an action with start, end and place');
select throws_ok(
  $$ insert into public.extension_events (project_id, title, starts_at, ends_at) values
     ('a0000000-0000-4000-8000-000000000001', 'X', '2026-11-28 15:00:00+00', '2026-11-28 11:00:00+00') $$,
  '23514', null, 'it cannot end before it starts');
select throws_ok(
  $$ insert into public.extension_events (project_id, title, kind, starts_at) values
     ('a0000000-0000-4000-8000-000000000001', 'X', 'festa', now()) $$,
  '23514', null, 'only the four kinds');

-- Photos: registered first, then uploaded; files, notebook pictures and photos share the 250 MB.
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
     ('extension', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a4000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'a photo that was not registered cannot be uploaded');
select lives_ok(
  $$ insert into public.extension_photos (id, project_id, mime_type, size_bytes, storage_path, caption, taken_at) values
     ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'image/webp', 5000000,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a4000000-0000-4000-8000-000000000001', 'Barraca de aferição', '2026-11-28 11:12:00+00') $$,
  'Ana registers a photo of 5 MB');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
     ('extension', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a4000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  'and uploads it');
select throws_ok(
  $$ insert into public.extension_photos (id, project_id, mime_type, size_bytes, storage_path) values
     ('a4000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'image/webp', 10,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/qualquer') $$,
  '23514', null, 'the path is always <owner>/<photo id>');
select throws_ok(
  $$ insert into public.extension_photos (id, project_id, mime_type, size_bytes, storage_path) values
     ('a4000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'image/heic', 10,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a4000000-0000-4000-8000-000000000003') $$,
  '23514', null, 'only the compressed kinds');
select lives_ok(
  $$ insert into public.files (id, name, kind, mime_type, size_bytes, storage_path, sha256)
     select id, 'Parte ' || n || '.pdf', 'pdf', 'application/pdf', 20000000, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/' || id, lpad(n::text, 64, '0')
     from (select n, ('a5000000-0000-4000-8000-1000000000' || lpad(n::text, 2, '0'))::uuid as id from generate_series(1, 12) n) s $$,
  '240 MB of files fit with the photo');
select throws_ok(
  $$ insert into public.files (id, name, kind, mime_type, size_bytes, storage_path, sha256) values
     ('a5000000-0000-4000-8000-000000000001', 'Grande.pdf', 'pdf', 'application/pdf', 18000000,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a5000000-0000-4000-8000-000000000001', repeat('1', 64)) $$,
  'LQ001', null, 'a file over the 250 MB counts the photos');
select lives_ok(
  $$ insert into public.files (id, name, kind, mime_type, size_bytes, storage_path, sha256, extension_project_id) values
     ('a5000000-0000-4000-8000-000000000002', 'Roteiro.pdf', 'pdf', 'application/pdf', 15000000,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a5000000-0000-4000-8000-000000000002', repeat('2', 64),
      'a0000000-0000-4000-8000-000000000001') $$,
  'a smaller one fits, sent from the project');
select throws_ok(
  $$ insert into public.extension_photos (id, project_id, mime_type, size_bytes, storage_path) values
     ('a4000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'image/webp', 5000000,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a4000000-0000-4000-8000-000000000004') $$,
  'LQ001', null, 'and a photo over the 250 MB counts the files');
select is(public.storage_used(), 260000000::bigint, 'the space used counts the photos');

-- Project documents: files of Arquivos tied to it, never to a project of Bia.
select lives_ok(
  $$ update public.files set extension_project_id = 'a0000000-0000-4000-8000-000000000001'
     where id = 'a5000000-0000-4000-8000-100000000001' $$,
  'a file of Arquivos is tied to the project');
select throws_ok(
  $$ update public.files set extension_project_id = 'b0000000-0000-4000-8000-000000000001'
     where id = 'a5000000-0000-4000-8000-100000000002' $$,
  '42501', null, 'but not to a project of Bia');
select is(
  (select count(*)::integer from public.files where extension_project_id is not null), 2,
  'the project has two documents');

-- Deleting a card keeps its hours; deleting the project takes the rest and keeps the files.
delete from public.extension_tasks where id = 'a1000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select task_id, minutes from public.extension_hours $$,
  $$ values (null::uuid, 210) $$,
  'deleting a card keeps its hours');
delete from public.extension_projects where id = 'a0000000-0000-4000-8000-000000000001';
select is_empty(
  $$ select 1 from public.extension_tasks union all select 1 from public.extension_hours
     union all select 1 from public.extension_events union all select 1 from public.extension_photos $$,
  'deleting the project deletes its cards, hours, schedule and photos');
select is(
  (select count(*)::integer from public.files where id in ('a5000000-0000-4000-8000-000000000002', 'a5000000-0000-4000-8000-100000000001')
     and extension_project_id is null), 2,
  'and keeps its documents in Arquivos');

select * from finish();
rollback;
