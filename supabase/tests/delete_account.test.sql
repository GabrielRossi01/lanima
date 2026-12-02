-- "Excluir conta": only right after the e-mail code, only with her files gone, and then her data
-- goes while the team's project and the group stay with the oldest member. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

select function_privs_are('public', 'delete_my_account', array[]::text[], 'anon', array[]::text[], 'anon: no deleting');
select function_privs_are('public', 'delete_my_account', array[]::text[], 'authenticated', array['EXECUTE'], 'she deletes her own');
select function_privs_are('public', 'my_storage_objects', array[]::text[], 'anon', array[]::text[], 'anon: no listing');

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '{}', now(), now()
from (values
  ('f0000000-0000-4000-8000-000000000001'::uuid, 'ana@del.test'),
  ('f0000000-0000-4000-8000-000000000002'::uuid, 'bia@del.test'),
  ('f0000000-0000-4000-8000-000000000003'::uuid, 'caio@del.test')
) u (id, email);

-- Ana: a subject, a project with Bia (Ana coordinates), a project of her own where Caio left a
-- photo, and a group with Bia where Ana is the admin.
insert into public.subjects (id, user_id, name, color) values
  ('f1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Anatomia', 'celeste');
insert into public.extension_projects (id, user_id, name) values
  ('f2000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Com a Bia'),
  ('f2000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'Só da Ana');
insert into public.extension_members (project_id, user_id, joined_at) values
  ('f2000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', now() + interval '1 second');
insert into public.extension_tasks (id, user_id, project_id, title) values
  ('f3000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000001', 'Folder');
insert into public.extension_hours (user_id, project_id, worked_on, minutes, activity) values
  ('f0000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000001', '2026-11-20', 60, 'Da Ana'),
  ('f0000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-000000000001', '2026-11-21', 90, 'Da Bia');
-- Caio was in Ana's own project and left; his photo stayed with it.
insert into public.extension_photos (id, user_id, project_id, mime_type, size_bytes, storage_path) values
  ('f5000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000003',
   'f2000000-0000-4000-8000-000000000002', 'image/png', 10,
   'f0000000-0000-4000-8000-000000000003/f5000000-0000-4000-8000-000000000001'),
  ('f5000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000002',
   'f2000000-0000-4000-8000-000000000001', 'image/png', 10,
   'f0000000-0000-4000-8000-000000000002/f5000000-0000-4000-8000-000000000002');
insert into public.groups (id, name, invite_code, admin_id) values
  ('f4000000-0000-4000-8000-000000000001', 'Turma', 'TUR-D3L', 'f0000000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, joined_at) values
  ('f4000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', now()),
  ('f4000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', now() + interval '1 second');
insert into storage.objects (bucket_id, name) values
  ('files', 'f0000000-0000-4000-8000-000000000001/aula.pdf'),
  ('avatars', 'f0000000-0000-4000-8000-000000000001/foto.webp'),
  ('extension', 'f0000000-0000-4000-8000-000000000003/f5000000-0000-4000-8000-000000000001'),
  ('extension', 'f0000000-0000-4000-8000-000000000002/f5000000-0000-4000-8000-000000000002'),
  ('files', 'f0000000-0000-4000-8000-000000000002/da-bia.pdf');

set local role authenticated;

-- Signed in long ago (no e-mail code now): refused.
set local request.jwt.claims = '{"sub": "f0000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok($$ select public.delete_my_account() $$, 'LQ030', null, 'without the e-mail code: refused');
select set_config('request.jwt.claims', json_build_object(
  'sub', 'f0000000-0000-4000-8000-000000000001', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'otp', 'timestamp', extract(epoch from now() - interval '20 minutes')::bigint))
)::text, true);
select throws_ok($$ select public.delete_my_account() $$, 'LQ030', null, 'a code from 20 minutes ago: refused');
select set_config('request.jwt.claims', json_build_object(
  'sub', 'f0000000-0000-4000-8000-000000000001', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'oauth', 'timestamp', extract(epoch from now())::bigint))
)::text, true);
select throws_ok($$ select public.delete_my_account() $$, 'LQ030', null, 'a fresh Google sign-in is not the code');

-- Right after the code.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'f0000000-0000-4000-8000-000000000001', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'otp', 'timestamp', extract(epoch from now() - interval '1 minute')::bigint))
)::text, true);
select results_eq(
  $$ select bucket_id || ':' || name from public.my_storage_objects() order by 1 $$,
  array[
    'avatars:f0000000-0000-4000-8000-000000000001/foto.webp',
    'extension:f0000000-0000-4000-8000-000000000003/f5000000-0000-4000-8000-000000000001',
    'files:f0000000-0000-4000-8000-000000000001/aula.pdf'
  ],
  'her files, and the photo left in the project that goes with her; not Bia''s');
select throws_ok($$ select public.delete_my_account() $$, 'LQ031', null, 'with her files still stored: refused');
reset role;
select is((select count(*)::integer from auth.users where id = 'f0000000-0000-4000-8000-000000000001'), 1, 'nothing deleted yet');

-- The app removes them (here as the Storage API would).
set local storage.allow_delete_query = 'true';
delete from storage.objects where name in (
  'f0000000-0000-4000-8000-000000000001/aula.pdf',
  'f0000000-0000-4000-8000-000000000001/foto.webp',
  'f0000000-0000-4000-8000-000000000003/f5000000-0000-4000-8000-000000000001');
set local role authenticated;
select lives_ok($$ select public.delete_my_account() $$, 'with the code and no files: deleted');

reset role;
select is((select count(*)::integer from auth.users where id = 'f0000000-0000-4000-8000-000000000001'), 0, 'the account is gone');
select is((select count(*)::integer from public.profiles where id = 'f0000000-0000-4000-8000-000000000001'), 0, 'her profile too');
select is((select count(*)::integer from public.subjects where user_id = 'f0000000-0000-4000-8000-000000000001'), 0, 'and her subjects');
select is((select user_id from public.extension_projects where id = 'f2000000-0000-4000-8000-000000000001'),
  'f0000000-0000-4000-8000-000000000002'::uuid, 'Bia coordinates the shared project now');
select is((select count(*)::integer from public.extension_projects where id = 'f2000000-0000-4000-8000-000000000002'), 0,
  'the project only she was in is gone');
select is((select count(*)::integer from public.extension_photos where project_id = 'f2000000-0000-4000-8000-000000000002'), 0,
  'with the photo left in it');
select is((select user_id from public.extension_tasks where id = 'f3000000-0000-4000-8000-000000000001'), null,
  'her card stays on the team''s board, without author');
select results_eq($$ select activity from public.extension_hours where project_id = 'f2000000-0000-4000-8000-000000000001' $$,
  array['Da Bia'], 'her hours go, Bia''s stay');
select is((select admin_id from public.groups where id = 'f4000000-0000-4000-8000-000000000001'),
  'f0000000-0000-4000-8000-000000000002'::uuid, 'Bia runs the group now');
select results_eq($$ select name from storage.objects where name like 'f0000000-%' order by 1 $$,
  array['f0000000-0000-4000-8000-000000000002/da-bia.pdf',
        'f0000000-0000-4000-8000-000000000002/f5000000-0000-4000-8000-000000000002'],
  'Bia''s files are untouched');
select is((select count(*)::integer from auth.users where id = 'f0000000-0000-4000-8000-000000000002'), 1, 'and so is her account');

select * from finish();
rollback;
