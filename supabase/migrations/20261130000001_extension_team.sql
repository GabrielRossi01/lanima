-- The extension project's team (sections 5 and 7.8): other Lanima accounts join a project with its
-- code or link and work on the same board, schedule, hours and gallery.
--
-- Who can do what:
--   * whoever created the project coordinates it (extension_projects.user_id): name, advisor, due
--     date, required hours, archive, delete, a new code, removing someone. If they leave, the
--     oldest member takes over; the last one to leave takes the project away;
--   * every member reads everything of the project and edits the board and the schedule;
--   * hours and photos are each person's: only who registered them changes or deletes them, and
--     they stay in the project when that person leaves (they are the team's record);
--   * a file of Arquivos tied to the project can be opened by the team, read only.
-- Until now every row of a project had to belong to the project's owner (composite foreign keys);
-- from here `user_id` of a card, an hour, an event or a photo is who made it.

-- ---------------------------------------------------------------------------------------------
-- The project: its code, and a coordinator that can change hands.
-- ---------------------------------------------------------------------------------------------

-- The composite keys tied every row to the project's owner: replaced by plain keys below.
alter table public.extension_tasks drop constraint extension_tasks_project_id_user_id_fkey;
alter table public.extension_hours drop constraint extension_hours_project_id_user_id_fkey;
alter table public.extension_hours drop constraint extension_hours_task_id_user_id_fkey;
alter table public.extension_events drop constraint extension_events_project_id_user_id_fkey;
alter table public.extension_photos drop constraint extension_photos_project_id_user_id_fkey;
alter table public.files drop constraint files_extension_project_fkey;
alter table public.extension_projects drop constraint extension_projects_id_user_id_key;
alter table public.extension_tasks drop constraint extension_tasks_id_user_id_key;

alter table public.extension_tasks
  add constraint extension_tasks_project_id_fkey
  foreign key (project_id) references public.extension_projects (id) on delete cascade;
alter table public.extension_hours
  add constraint extension_hours_project_id_fkey
  foreign key (project_id) references public.extension_projects (id) on delete cascade;
-- Deleting the card keeps the hours.
alter table public.extension_hours
  add constraint extension_hours_task_id_fkey
  foreign key (task_id) references public.extension_tasks (id) on delete set null;
alter table public.extension_events
  add constraint extension_events_project_id_fkey
  foreign key (project_id) references public.extension_projects (id) on delete cascade;
alter table public.extension_photos
  add constraint extension_photos_project_id_fkey
  foreign key (project_id) references public.extension_projects (id) on delete cascade;
-- Deleting the project keeps the file in Arquivos.
alter table public.files
  add constraint files_extension_project_fkey
  foreign key (extension_project_id) references public.extension_projects (id) on delete set null;

-- A deleted account no longer takes the team's project, cards or schedule with it: the project
-- passes to the oldest member (trigger below), and the cards and meetings stay, without author.
-- Hours and photos are the person's own records and go with the account.
alter table public.extension_projects alter column user_id drop not null;
alter table public.extension_projects drop constraint extension_projects_user_id_fkey;
alter table public.extension_projects
  add constraint extension_projects_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
alter table public.extension_tasks alter column user_id drop not null;
alter table public.extension_tasks drop constraint extension_tasks_user_id_fkey;
alter table public.extension_tasks
  add constraint extension_tasks_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
alter table public.extension_events alter column user_id drop not null;
alter table public.extension_events drop constraint extension_events_user_id_fkey;
alter table public.extension_events
  add constraint extension_events_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

create index extension_tasks_user_idx on public.extension_tasks (user_id);
create index extension_hours_user_idx on public.extension_hours (user_id);
create index files_extension_project_user_idx on public.files (user_id) where extension_project_id is not null;

-- The project's code ("HIP-7Q3"), like a group's. Never chosen by the app: set here.
alter table public.extension_projects add column invite_code text;

/** Codes are unique across groups and projects, so a code always says where it leads. */
create or replace function public.new_invite_code(p_name text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  letters text := upper(translate(coalesce(p_name, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC'));
  prefix text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i integer;
begin
  prefix := left(regexp_replace(letters, '[^A-Z]', '', 'g') || 'GRP', 3);
  loop
    code := prefix || '-';
    for i in 1..3 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = code)
      and not exists (select 1 from public.extension_projects where invite_code = code);
  end loop;
  return code;
end;
$$;
revoke all on function public.new_invite_code(text) from public, anon, authenticated;

-- Existing projects get their code now.
update public.extension_projects set invite_code = public.new_invite_code(name || ' EXT') where invite_code is null;
alter table public.extension_projects alter column invite_code set not null;
-- Always replaced by the trigger below (which runs before the check); the default only says the
-- app never sends it.
alter table public.extension_projects alter column invite_code set default '';
alter table public.extension_projects
  add constraint extension_projects_invite_code_key unique (invite_code),
  add constraint extension_projects_invite_code_check check (invite_code ~ '^[A-Z]{3}-[A-HJ-NP-Z2-9]{3}$');

-- Security definer: every code in use must be seen, not only the ones of her projects.
create or replace function public.extension_projects_invite_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.invite_code := public.new_invite_code(new.name || ' EXT');
  return new;
end;
$$;
revoke all on function public.extension_projects_invite_code() from public, anon, authenticated;

create trigger extension_projects_invite_code before insert on public.extension_projects
for each row execute function public.extension_projects_invite_code();

-- ---------------------------------------------------------------------------------------------
-- extension_members: who is in the team (10 at most).
-- ---------------------------------------------------------------------------------------------
create table public.extension_members (
  project_id uuid not null references public.extension_projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index extension_members_user_idx on public.extension_members (user_id);

-- Each project as it was: its owner is its only member and coordinates it.
insert into public.extension_members (project_id, user_id, joined_at)
select id, user_id, created_at from public.extension_projects where user_id is not null
on conflict do nothing;

/** Whether the caller is in this project's team (security definer: policies call it). */
create or replace function public.is_extension_member(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.extension_members
    where project_id = p_project and user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_extension_member(uuid) from public, anon;
grant execute on function public.is_extension_member(uuid) to authenticated;

-- Whoever creates a project is its first member.
create or replace function public.extension_projects_add_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null then
    insert into public.extension_members (project_id, user_id) values (new.id, new.user_id)
    on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public.extension_projects_add_creator() from public, anon, authenticated;

create trigger extension_projects_add_creator after insert on public.extension_projects
for each row execute function public.extension_projects_add_creator();

-- ---------------------------------------------------------------------------------------------
-- extension_task_assignees: the card's "responsáveis", always people of the team.
-- ---------------------------------------------------------------------------------------------
create table public.extension_task_assignees (
  task_id uuid not null references public.extension_tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The card's project, set here: for the policies and for listening to one project live.
  project_id uuid not null references public.extension_projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);
create index extension_task_assignees_project_idx on public.extension_task_assignees (project_id);
create index extension_task_assignees_user_idx on public.extension_task_assignees (user_id);

create or replace function public.extension_task_assignees_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select project_id into new.project_id from public.extension_tasks where id = new.task_id;
  if new.project_id is null then
    raise exception 'extension: no such card' using errcode = '23503';
  end if;
  if not exists (
    select 1 from public.extension_members where project_id = new.project_id and user_id = new.user_id
  ) then
    raise exception 'extension: only people of the team can be responsible' using errcode = 'LQ025';
  end if;
  return new;
end;
$$;
revoke all on function public.extension_task_assignees_check() from public, anon, authenticated;

create trigger extension_task_assignees_check before insert on public.extension_task_assignees
for each row execute function public.extension_task_assignees_check();

-- ---------------------------------------------------------------------------------------------
-- Leaving: the oldest member takes over; the last one takes the project away. What the person
-- registered stays; she stops being responsible for the cards.
-- ---------------------------------------------------------------------------------------------
create or replace function public.extension_members_after_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_lead uuid;
begin
  -- The project itself is being deleted (its members go with it): nothing to hand over.
  if not exists (select 1 from public.extension_projects where id = old.project_id) then return null; end if;
  delete from public.extension_task_assignees where project_id = old.project_id and user_id = old.user_id;
  select user_id into next_lead from public.extension_members
  where project_id = old.project_id
  order by joined_at, user_id
  limit 1;
  if next_lead is null then
    delete from public.extension_projects where id = old.project_id;
  else
    update public.extension_projects set user_id = next_lead
    where id = old.project_id and (user_id is null or user_id = old.user_id);
  end if;
  return null;
end;
$$;
revoke all on function public.extension_members_after_leave() from public, anon, authenticated;

create trigger extension_members_after_leave after delete on public.extension_members
for each row execute function public.extension_members_after_leave();

-- ---------------------------------------------------------------------------------------------
-- Policies: by team instead of by owner.
-- ---------------------------------------------------------------------------------------------
drop policy "extension_projects: owner reads" on public.extension_projects;
drop policy "extension_projects: owner inserts" on public.extension_projects;
drop policy "extension_projects: owner updates" on public.extension_projects;
drop policy "extension_projects: owner deletes" on public.extension_projects;
-- Her own right after creating it too (the member row is added once the insert is done).
create policy "extension_projects: team reads" on public.extension_projects for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_extension_member(id)));
create policy "extension_projects: creator inserts" on public.extension_projects for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "extension_projects: coordinator updates" on public.extension_projects for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "extension_projects: coordinator deletes" on public.extension_projects for delete to authenticated
using (user_id = (select auth.uid()));

alter table public.extension_members enable row level security;
create policy "extension_members: team reads" on public.extension_members for select to authenticated
using ((select public.is_extension_member(project_id)));
-- Joining, leaving and removing only through the functions below.
revoke all on public.extension_members from anon, authenticated;
grant select on public.extension_members to authenticated;
grant all on public.extension_members to service_role;

drop policy "extension_tasks: owner reads" on public.extension_tasks;
drop policy "extension_tasks: owner inserts" on public.extension_tasks;
drop policy "extension_tasks: owner updates" on public.extension_tasks;
drop policy "extension_tasks: owner deletes" on public.extension_tasks;
create policy "extension_tasks: team reads" on public.extension_tasks for select to authenticated
using ((select public.is_extension_member(project_id)));
create policy "extension_tasks: team inserts" on public.extension_tasks for insert to authenticated
with check (user_id = (select auth.uid()) and (select public.is_extension_member(project_id)));
create policy "extension_tasks: team updates" on public.extension_tasks for update to authenticated
using ((select public.is_extension_member(project_id))) with check ((select public.is_extension_member(project_id)));
create policy "extension_tasks: team deletes" on public.extension_tasks for delete to authenticated
using ((select public.is_extension_member(project_id)));

alter table public.extension_task_assignees enable row level security;
create policy "extension_task_assignees: team reads" on public.extension_task_assignees for select to authenticated
using ((select public.is_extension_member(project_id)));
create policy "extension_task_assignees: team inserts" on public.extension_task_assignees for insert to authenticated
with check ((select public.is_extension_member(project_id)));
create policy "extension_task_assignees: team deletes" on public.extension_task_assignees for delete to authenticated
using ((select public.is_extension_member(project_id)));
revoke all on public.extension_task_assignees from anon, authenticated;
grant select, delete on public.extension_task_assignees to authenticated;
grant insert (task_id, user_id) on public.extension_task_assignees to authenticated;
grant all on public.extension_task_assignees to service_role;

drop policy "extension_hours: owner reads" on public.extension_hours;
drop policy "extension_hours: owner inserts" on public.extension_hours;
drop policy "extension_hours: owner updates" on public.extension_hours;
drop policy "extension_hours: owner deletes" on public.extension_hours;
create policy "extension_hours: team reads" on public.extension_hours for select to authenticated
using ((select public.is_extension_member(project_id)));
-- Hers, in a project of hers, tied (if at all) to a card of the same project.
create policy "extension_hours: author inserts" on public.extension_hours for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select public.is_extension_member(project_id))
  and (task_id is null or exists (
    select 1 from public.extension_tasks t where t.id = task_id and t.project_id = extension_hours.project_id
  ))
);
create policy "extension_hours: author updates" on public.extension_hours for update to authenticated
using (user_id = (select auth.uid()) and (select public.is_extension_member(project_id)))
with check (
  user_id = (select auth.uid())
  and (task_id is null or exists (
    select 1 from public.extension_tasks t where t.id = task_id and t.project_id = extension_hours.project_id
  ))
);
create policy "extension_hours: author deletes" on public.extension_hours for delete to authenticated
using (user_id = (select auth.uid()) and (select public.is_extension_member(project_id)));

drop policy "extension_events: owner reads" on public.extension_events;
drop policy "extension_events: owner inserts" on public.extension_events;
drop policy "extension_events: owner updates" on public.extension_events;
drop policy "extension_events: owner deletes" on public.extension_events;
create policy "extension_events: team reads" on public.extension_events for select to authenticated
using ((select public.is_extension_member(project_id)));
create policy "extension_events: team inserts" on public.extension_events for insert to authenticated
with check (user_id = (select auth.uid()) and (select public.is_extension_member(project_id)));
create policy "extension_events: team updates" on public.extension_events for update to authenticated
using ((select public.is_extension_member(project_id))) with check ((select public.is_extension_member(project_id)));
create policy "extension_events: team deletes" on public.extension_events for delete to authenticated
using ((select public.is_extension_member(project_id)));

drop policy "extension_photos: owner reads" on public.extension_photos;
drop policy "extension_photos: owner inserts" on public.extension_photos;
drop policy "extension_photos: owner updates" on public.extension_photos;
drop policy "extension_photos: owner deletes" on public.extension_photos;
create policy "extension_photos: team reads" on public.extension_photos for select to authenticated
using ((select public.is_extension_member(project_id)));
create policy "extension_photos: author inserts" on public.extension_photos for insert to authenticated
with check (user_id = (select auth.uid()) and (select public.is_extension_member(project_id)));
create policy "extension_photos: author updates" on public.extension_photos for update to authenticated
using (user_id = (select auth.uid()) and (select public.is_extension_member(project_id)))
with check (user_id = (select auth.uid()));
-- After leaving she can still take her photo's row away (her space), never someone else's.
create policy "extension_photos: author deletes" on public.extension_photos for delete to authenticated
using (user_id = (select auth.uid()));

-- Files: the team reads a file tied to the project; only its owner ties it, and only to a
-- project of hers.
create policy "files: project team reads" on public.files for select to authenticated
using (extension_project_id is not null and (select public.is_extension_member(extension_project_id)));
create policy "files: tied only to her projects" on public.files as restrictive for insert to authenticated
with check (extension_project_id is null or (select public.is_extension_member(extension_project_id)));
create policy "files: tied only to her projects on update" on public.files as restrictive for update to authenticated
with check (extension_project_id is null or (select public.is_extension_member(extension_project_id)));

-- ---------------------------------------------------------------------------------------------
-- Stored files: the team opens the project's photos and documents.
-- ---------------------------------------------------------------------------------------------
create or replace function public.can_read_extension_object(p_bucket text, p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_bucket
    when 'extension' then exists (
      select 1 from public.extension_photos p
      join public.extension_members m on m.project_id = p.project_id and m.user_id = (select auth.uid())
      where p.storage_path = p_name
    )
    when 'files' then exists (
      select 1 from public.files f
      join public.extension_members m on m.project_id = f.extension_project_id and m.user_id = (select auth.uid())
      where f.storage_path = p_name
    )
    else false
  end;
$$;
revoke all on function public.can_read_extension_object(text, text) from public, anon;
grant execute on function public.can_read_extension_object(text, text) to authenticated;

create policy "extension bucket: team reads"
on storage.objects for select
to authenticated
using (bucket_id = 'extension' and (select public.can_read_extension_object(bucket_id, name)));

create policy "files bucket: project team reads"
on storage.objects for select
to authenticated
using (bucket_id = 'files' and (select public.can_read_extension_object(bucket_id, name)));

-- Deleting the project: the coordinator also takes away the team's photo files, which live in
-- each author's folder (their rows go with the project; their files would be left behind).
create or replace function public.can_delete_extension_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.extension_photos p
    join public.extension_projects x on x.id = p.project_id
    where p.storage_path = p_name and x.user_id = (select auth.uid())
  );
$$;
revoke all on function public.can_delete_extension_photo(text) from public, anon;
grant execute on function public.can_delete_extension_photo(text) to authenticated;

create policy "extension bucket: coordinator deletes the team's photos"
on storage.objects for delete
to authenticated
using (bucket_id = 'extension' and (select public.can_delete_extension_photo(name)));

-- ---------------------------------------------------------------------------------------------
-- Joining, leaving and running the team (errors: LQ023 too many wrong codes, shared with the
-- groups; LQ024 the team is full; LQ025 a responsible person outside the team; 42501 not allowed).
-- ---------------------------------------------------------------------------------------------

/** The invite's page: the project's name, advisor, due date and size (signed in, a few initials). */
create or replace function public.extension_project_preview(p_code text)
returns table (name text, advisor text, due_date date, member_count integer, initials text[], is_member boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    x.name,
    x.advisor,
    x.due_date,
    (select count(*)::integer from public.extension_members m where m.project_id = x.id),
    case when (select auth.uid()) is null then array[]::text[] else array(
      select upper(left(p.name, 2))
      from public.extension_members m join public.profiles p on p.id = m.user_id
      where m.project_id = x.id and p.name <> ''
      order by m.joined_at
      limit 4
    ) end,
    exists (select 1 from public.extension_members m where m.project_id = x.id and m.user_id = (select auth.uid()))
  from public.extension_projects x
  where x.invite_code = public.clean_invite_code(p_code);
$$;
revoke all on function public.extension_project_preview(text) from public;
grant execute on function public.extension_project_preview(text) to anon, authenticated;

/**
 * Joins the project of this code and returns it; null when no project has this code (not an
 * error, so the wrong try is kept and counted with the groups' ones). Already in it: returns it.
 */
create or replace function public.join_extension_project(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target uuid;
begin
  if me is null then raise exception 'extension: sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.group_join_failures where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'extension: too many wrong codes' using errcode = 'LQ023';
  end if;
  select id into target from public.extension_projects where invite_code = public.clean_invite_code(p_code);
  if target is null then
    insert into public.group_join_failures (user_id) values (me);
    return null;
  end if;
  if exists (select 1 from public.extension_members where project_id = target and user_id = me) then
    return target;
  end if;
  -- Two people taking the last place at once: one waits for the other.
  perform 1 from public.extension_projects where id = target for update;
  if (select count(*) from public.extension_members where project_id = target) >= 10 then
    raise exception 'extension: the team is full' using errcode = 'LQ024';
  end if;
  insert into public.extension_members (project_id, user_id) values (target, me);
  return target;
end;
$$;
revoke all on function public.join_extension_project(text) from public, anon;
grant execute on function public.join_extension_project(text) to authenticated;

create or replace function public.leave_extension_project(p_project uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.extension_members where project_id = p_project and user_id = (select auth.uid());
$$;
revoke all on function public.leave_extension_project(uuid) from public, anon;
grant execute on function public.leave_extension_project(uuid) to authenticated;

/** Only the coordinator: a new code (the old one stops working) and removing someone. */
create or replace function public.require_extension_coordinator(p_project uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.extension_projects where id = p_project and user_id = (select auth.uid())
  ) then
    raise exception 'extension: only the coordinator can do this' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.require_extension_coordinator(uuid) from public, anon, authenticated;

create or replace function public.renew_extension_code(p_project uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
begin
  perform public.require_extension_coordinator(p_project);
  update public.extension_projects set invite_code = public.new_invite_code(name || ' EXT')
  where id = p_project
  returning invite_code into code;
  return code;
end;
$$;
revoke all on function public.renew_extension_code(uuid) from public, anon;
grant execute on function public.renew_extension_code(uuid) to authenticated;

create or replace function public.remove_extension_member(p_project uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_extension_coordinator(p_project);
  if p_user = (select auth.uid()) then
    raise exception 'extension: leave instead' using errcode = '42501';
  end if;
  delete from public.extension_members where project_id = p_project and user_id = p_user;
end;
$$;
revoke all on function public.remove_extension_member(uuid, uuid) from public, anon;
grant execute on function public.remove_extension_member(uuid, uuid) to authenticated;

/**
 * The people of a project, for its Equipe tab, the cards and the report: the members (with when
 * they joined) and whoever left something registered there. Name, photo and the hours each one
 * registered in this project; nothing else of their accounts.
 */
create or replace function public.extension_team(p_project uuid)
returns table (
  user_id uuid,
  name text,
  avatar_path text,
  joined_at timestamptz,
  is_member boolean,
  is_coordinator boolean,
  is_me boolean,
  minutes integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_extension_member(p_project) then
    raise exception 'extension: not in this team' using errcode = '42501';
  end if;
  return query
  with people as (
    select m.user_id from public.extension_members m where m.project_id = p_project
    union select h.user_id from public.extension_hours h where h.project_id = p_project
    union select f.user_id from public.extension_photos f where f.project_id = p_project
    union select t.user_id from public.extension_tasks t where t.project_id = p_project and t.user_id is not null
    union select e.user_id from public.extension_events e where e.project_id = p_project and e.user_id is not null
  )
  select
    pe.user_id,
    coalesce(pr.name, ''),
    pr.avatar_path,
    m.joined_at,
    m.user_id is not null,
    x.user_id is not distinct from pe.user_id,
    pe.user_id = (select auth.uid()),
    (select coalesce(sum(h.minutes), 0)::integer from public.extension_hours h
      where h.project_id = p_project and h.user_id = pe.user_id)
  from people pe
  join public.extension_projects x on x.id = p_project
  left join public.extension_members m on m.project_id = p_project and m.user_id = pe.user_id
  left join public.profiles pr on pr.id = pe.user_id
  order by m.joined_at nulls last, pe.user_id;
end;
$$;
revoke all on function public.extension_team(uuid) from public, anon;
grant execute on function public.extension_team(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Live: the board and the team change on every member's screen.
-- ---------------------------------------------------------------------------------------------
alter publication supabase_realtime add table public.extension_tasks;
alter publication supabase_realtime add table public.extension_task_assignees;
alter publication supabase_realtime add table public.extension_members;
