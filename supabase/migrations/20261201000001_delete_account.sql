-- "Excluir conta" (section 7.11): she types EXCLUIR, confirms with the code sent to her e-mail, the
-- app removes her stored files (the Storage API: SQL may not delete storage objects) and then calls
-- delete_my_account(), which removes the account. Everything else follows the foreign keys:
--   * her rows go with auth.users (on delete cascade everywhere);
--   * a group or an extension project passes to its oldest member, or goes with the last one
--     (group_members_after_leave, extension_members_after_leave);
--   * the cards and meetings she made in a team's project stay, without author (on delete set null).
-- Errors: LQ030 the e-mail code was not confirmed in the last 10 minutes; LQ031 files left.

/**
 * The stored files that go with her account: everything in her folder of each bucket, and the
 * photos other people left in a project that goes with her (she coordinates it alone; the
 * coordinator may delete those, "extension bucket: coordinator deletes the team's photos").
 */
create or replace function public.my_storage_objects()
returns table (bucket_id text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where o.bucket_id in ('avatars', 'files', 'notebook', 'extension')
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
  union
  select o.bucket_id, o.name
  from storage.objects o
  join public.extension_photos p on p.storage_path = o.name
  join public.extension_projects x on x.id = p.project_id
  where o.bucket_id = 'extension'
    and x.user_id = (select auth.uid())
    and not exists (
      select 1 from public.extension_members m
      where m.project_id = x.id and m.user_id <> (select auth.uid())
    );
$$;
revoke all on function public.my_storage_objects() from public, anon;
grant execute on function public.my_storage_objects() to authenticated;

/**
 * Deletes the caller's account. Only right after the e-mail code: her session must carry an "otp"
 * sign-in from the last 10 minutes (the app asks for a new code just before), so a device left
 * signed in can't delete the account. Her files must be gone first.
 */
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  proven timestamptz;
begin
  if me is null then
    raise exception 'account: not signed in' using errcode = '42501';
  end if;
  select max(to_timestamp((a ->> 'timestamp')::double precision)) into proven
  from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) a
  where a ->> 'method' = 'otp';
  if proven is null or proven < now() - interval '10 minutes' then
    raise exception 'account: confirm with the e-mail code first' using errcode = 'LQ030';
  end if;
  if exists (select 1 from public.my_storage_objects()) then
    raise exception 'account: stored files left' using errcode = 'LQ031';
  end if;
  delete from auth.users where id = me;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
