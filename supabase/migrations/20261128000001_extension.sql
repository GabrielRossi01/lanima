-- Phase 8: the extension project (sections 5 and 7.8). One account owns each project; a shared
-- team (members who are other Lanima accounts) comes after phase 9, so `extension_members` isn't
-- here yet. Hours and photos can be made offline and sent later: their ids come from the device,
-- so sending the same one twice changes nothing.

-- ---------------------------------------------------------------------------------------------
-- extension_projects
-- ---------------------------------------------------------------------------------------------
create table public.extension_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  -- The professor who supervises it ("orientação").
  advisor text check (advisor is null or char_length(btrim(advisor)) between 1 and 120),
  due_date date,
  required_hours integer not null default 60 check (required_hours between 1 and 2000),
  -- Archived projects leave the switcher's main list; nothing is deleted.
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index extension_projects_user_idx on public.extension_projects (user_id, created_at desc);

create trigger extension_projects_set_updated_at before update on public.extension_projects
for each row execute function public.set_updated_at();

alter table public.extension_projects enable row level security;
create policy "extension_projects: owner reads" on public.extension_projects for select to authenticated
using (user_id = (select auth.uid()));
create policy "extension_projects: owner inserts" on public.extension_projects for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "extension_projects: owner updates" on public.extension_projects for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "extension_projects: owner deletes" on public.extension_projects for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.extension_projects from anon, authenticated;
grant select, delete on public.extension_projects to authenticated;
grant insert (id, name, advisor, due_date, required_hours) on public.extension_projects to authenticated;
grant update (name, advisor, due_date, required_hours, archived_at) on public.extension_projects to authenticated;
grant all on public.extension_projects to service_role;

-- ---------------------------------------------------------------------------------------------
-- extension_tasks: the board. `position` orders a column (fractional, like the topics of a
-- subject: a card dropped between two takes the middle). `done_at` is set by the server when a
-- card reaches "feito", for the report.
-- ---------------------------------------------------------------------------------------------
create table public.extension_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'a_fazer' check (status in ('a_fazer', 'fazendo', 'feito')),
  position double precision not null default 0,
  label text check (label is null or char_length(btrim(label)) between 1 and 40),
  label_color text check (label_color in ('amarelo', 'rosa', 'verde', 'celeste', 'lilas')),
  due_date date,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- A label has its color, and a color needs a label.
  check ((label is null) = (label_color is null)),
  foreign key (project_id, user_id) references public.extension_projects (id, user_id) on delete cascade
);
create index extension_tasks_project_idx on public.extension_tasks (project_id, status, position);

create trigger extension_tasks_set_updated_at before update on public.extension_tasks
for each row execute function public.set_updated_at();

create or replace function public.extension_tasks_done_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'feito' then
    if tg_op = 'INSERT' or old.status <> 'feito' then
      new.done_at := now();
    else
      new.done_at := old.done_at;
    end if;
  else
    new.done_at := null;
  end if;
  return new;
end;
$$;
revoke all on function public.extension_tasks_done_at() from public, anon, authenticated;

create trigger extension_tasks_done_at before insert or update on public.extension_tasks
for each row execute function public.extension_tasks_done_at();

alter table public.extension_tasks enable row level security;
create policy "extension_tasks: owner reads" on public.extension_tasks for select to authenticated
using (user_id = (select auth.uid()));
create policy "extension_tasks: owner inserts" on public.extension_tasks for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "extension_tasks: owner updates" on public.extension_tasks for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "extension_tasks: owner deletes" on public.extension_tasks for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.extension_tasks from anon, authenticated;
grant select, delete on public.extension_tasks to authenticated;
grant insert (id, project_id, title, notes, status, position, label, label_color, due_date) on public.extension_tasks to authenticated;
-- Never done_at: the trigger above keeps it.
grant update (title, notes, status, position, label, label_color, due_date) on public.extension_tasks to authenticated;
grant all on public.extension_tasks to service_role;

-- ---------------------------------------------------------------------------------------------
-- extension_hours: what she did and for how long. Optionally tied to a card of the board.
-- ---------------------------------------------------------------------------------------------
create table public.extension_hours (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  task_id uuid,
  worked_on date not null,
  minutes integer not null check (minutes between 1 and 1440),
  activity text not null check (char_length(btrim(activity)) between 1 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, user_id) references public.extension_projects (id, user_id) on delete cascade,
  -- Deleting the card keeps the hours.
  foreign key (task_id, user_id) references public.extension_tasks (id, user_id) on delete set null (task_id)
);
create index extension_hours_project_idx on public.extension_hours (project_id, worked_on desc);
create index extension_hours_task_idx on public.extension_hours (task_id);

create trigger extension_hours_set_updated_at before update on public.extension_hours
for each row execute function public.set_updated_at();

alter table public.extension_hours enable row level security;
create policy "extension_hours: owner reads" on public.extension_hours for select to authenticated
using (user_id = (select auth.uid()));
create policy "extension_hours: owner inserts" on public.extension_hours for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "extension_hours: owner updates" on public.extension_hours for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "extension_hours: owner deletes" on public.extension_hours for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.extension_hours from anon, authenticated;
grant select, delete on public.extension_hours to authenticated;
grant insert (id, project_id, task_id, worked_on, minutes, activity) on public.extension_hours to authenticated;
grant update (task_id, worked_on, minutes, activity) on public.extension_hours to authenticated;
grant all on public.extension_hours to service_role;

-- ---------------------------------------------------------------------------------------------
-- extension_events: the schedule (meetings, visits, actions, deliveries). The project's own
-- due date is shown as the final milestone; it isn't an event.
-- ---------------------------------------------------------------------------------------------
create table public.extension_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  kind text not null default 'reuniao' check (kind in ('reuniao', 'visita', 'acao', 'entrega')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  place text check (place is null or char_length(btrim(place)) between 1 and 200),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  foreign key (project_id, user_id) references public.extension_projects (id, user_id) on delete cascade
);
create index extension_events_project_idx on public.extension_events (project_id, starts_at);
create index extension_events_user_starts_idx on public.extension_events (user_id, starts_at);

create trigger extension_events_set_updated_at before update on public.extension_events
for each row execute function public.set_updated_at();

alter table public.extension_events enable row level security;
create policy "extension_events: owner reads" on public.extension_events for select to authenticated
using (user_id = (select auth.uid()));
create policy "extension_events: owner inserts" on public.extension_events for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "extension_events: owner updates" on public.extension_events for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "extension_events: owner deletes" on public.extension_events for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.extension_events from anon, authenticated;
grant select, delete on public.extension_events to authenticated;
grant insert (id, project_id, title, kind, starts_at, ends_at, place, notes) on public.extension_events to authenticated;
grant update (title, kind, starts_at, ends_at, place, notes) on public.extension_events to authenticated;
grant all on public.extension_events to service_role;

-- ---------------------------------------------------------------------------------------------
-- extension_photos: the gallery, compressed on the device. The file is in the private
-- "extension" bucket at "<user id>/<photo id>", and counts in the account's 250 MB.
-- ---------------------------------------------------------------------------------------------
create table public.extension_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg', 'image/png')),
  -- 5 MB per photo (the bucket refuses more too).
  size_bytes bigint not null check (size_bytes between 1 and 5242880),
  storage_path text not null unique,
  caption text check (caption is null or char_length(btrim(caption)) between 1 and 300),
  -- When the photo was taken (or picked), for the gallery's days.
  taken_at timestamptz not null default now(),
  -- Set by the app once the upload finished.
  uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (storage_path = user_id::text || '/' || id::text),
  foreign key (project_id, user_id) references public.extension_projects (id, user_id) on delete cascade
);
create index extension_photos_project_idx on public.extension_photos (project_id, taken_at desc);
create index extension_photos_user_idx on public.extension_photos (user_id);

create trigger extension_photos_set_updated_at before update on public.extension_photos
for each row execute function public.set_updated_at();

alter table public.extension_photos enable row level security;
create policy "extension_photos: owner reads" on public.extension_photos for select to authenticated
using (user_id = (select auth.uid()));
create policy "extension_photos: owner inserts" on public.extension_photos for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "extension_photos: owner updates" on public.extension_photos for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "extension_photos: owner deletes" on public.extension_photos for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.extension_photos from anon, authenticated;
grant select, delete on public.extension_photos to authenticated;
grant insert (id, project_id, mime_type, size_bytes, storage_path, caption, taken_at) on public.extension_photos to authenticated;
grant update (caption, taken_at, uploaded_at) on public.extension_photos to authenticated;
grant all on public.extension_photos to service_role;

-- The 250 MB of the account: files, notebook images and extension photos together (LQ001).
create or replace function public.files_check_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  used bigint;
begin
  -- Two uploads at the same time can't both squeeze under the limit.
  perform pg_advisory_xact_lock(hashtextextended('files_quota:' || new.user_id::text, 0));
  select coalesce(sum(size_bytes), 0) into used
  from public.files
  where user_id = new.user_id and (tg_table_name <> 'files' or id <> new.id);
  used := used + (
    select coalesce(sum(size_bytes), 0)
    from public.notebook_images
    where user_id = new.user_id and (tg_table_name <> 'notebook_images' or id <> new.id)
  );
  used := used + (
    select coalesce(sum(size_bytes), 0)
    from public.extension_photos
    where user_id = new.user_id and (tg_table_name <> 'extension_photos' or id <> new.id)
  );
  if used + new.size_bytes > 262144000 then
    raise exception 'files: storage quota exceeded' using errcode = 'LQ001',
      hint = 'Each account has 250 MB.';
  end if;
  return new;
end;
$$;
revoke all on function public.files_check_quota() from public, anon, authenticated;

create trigger extension_photos_check_quota before insert or update of size_bytes on public.extension_photos
for each row execute function public.files_check_quota();

create or replace function public.storage_used()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select coalesce(sum(size_bytes), 0) from public.files where user_id = (select auth.uid()))
    + (select coalesce(sum(size_bytes), 0) from public.notebook_images where user_id = (select auth.uid()))
    + (select coalesce(sum(size_bytes), 0) from public.extension_photos where user_id = (select auth.uid()));
$$;
revoke all on function public.storage_used() from public, anon;
grant execute on function public.storage_used() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('extension', 'extension', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "extension bucket: owner reads"
on storage.objects for select
to authenticated
using (bucket_id = 'extension' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Only a photo that was registered first (its row counts in the quota), and never over another.
create policy "extension bucket: owner uploads registered photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'extension'
  and (storage.foldername(objects.name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.extension_photos p
    where p.storage_path = objects.name and p.user_id = (select auth.uid())
  )
);

create policy "extension bucket: owner deletes"
on storage.objects for delete
to authenticated
using (bucket_id = 'extension' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------------------------
-- files: a file can belong to a project ("Documentos"). It stays in Arquivos too; deleting the
-- project keeps the file.
-- ---------------------------------------------------------------------------------------------
alter table public.files add column extension_project_id uuid;
alter table public.files
  add constraint files_extension_project_fkey
  foreign key (extension_project_id, user_id) references public.extension_projects (id, user_id)
  on delete set null (extension_project_id);
create index files_extension_project_idx on public.files (extension_project_id);
grant insert (extension_project_id) on public.files to authenticated;
grant update (extension_project_id) on public.files to authenticated;
