-- Phase 9: study groups and the ranking (sections 5 and 7.10). Members of a group read only what the
-- ranking shows: name, photo, points, focus hours, how many goals and tests were done, and the
-- streak. Never notes, summaries, questions, files, test scores or goal titles: everything the group
-- sees goes through the functions below (security definer, fixed columns), and nobody reads another
-- account's tables. Whoever turns off "Aparecer no ranking" leaves the list and the feed.

-- ---------------------------------------------------------------------------------------------
-- groups and group_members: one group at a time, up to 30 people.
-- ---------------------------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- "BIO-4K2": three letters of the name and three of chance (no 0/O, 1/I).
  invite_code text not null unique check (invite_code ~ '^[A-Z]{3}-[A-HJ-NP-Z2-9]{3}$'),
  admin_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger groups_set_updated_at before update on public.groups
for each row execute function public.set_updated_at();

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  -- One group at a time.
  unique (user_id)
);
create index group_members_group_idx on public.group_members (group_id, joined_at);

/** The caller's group, or null. */
create or replace function public.my_group_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select group_id from public.group_members where user_id = (select auth.uid());
$$;
revoke all on function public.my_group_id() from public, anon;
grant execute on function public.my_group_id() to authenticated;

/** Whether this person shows in the ranking and the feed ("Aparecer no ranking"). */
create or replace function public.shows_in_ranking(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select show_in_ranking from public.profiles where id = p_user), false);
$$;
revoke all on function public.shows_in_ranking(uuid) from public, anon;
-- The feed's access rule calls it as the person reading.
grant execute on function public.shows_in_ranking(uuid) to authenticated;

alter table public.groups enable row level security;
create policy "groups: members read" on public.groups for select to authenticated
using (id = (select public.my_group_id()));

alter table public.group_members enable row level security;
create policy "group_members: members read" on public.group_members for select to authenticated
using (group_id = (select public.my_group_id()));

-- Changes only through the functions below.
revoke all on public.groups from anon, authenticated;
revoke all on public.group_members from anon, authenticated;
grant select on public.groups to authenticated;
grant select on public.group_members to authenticated;
grant all on public.groups to service_role;
grant all on public.group_members to service_role;

-- When someone leaves (or the account is deleted): the oldest member takes over the group, and
-- the last one to leave takes it away.
create or replace function public.group_members_after_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_admin uuid;
begin
  -- The group itself is being deleted (its members go with it): nothing to hand over.
  if not exists (select 1 from public.groups where id = old.group_id) then return null; end if;
  -- What she did stays hers; the group she left no longer sees it.
  delete from public.activity_events where user_id = old.user_id and group_id = old.group_id;
  select user_id into next_admin from public.group_members
  where group_id = old.group_id
  order by joined_at, user_id
  limit 1;
  if next_admin is null then
    delete from public.groups where id = old.group_id;
  else
    update public.groups set admin_id = next_admin
    where id = old.group_id and (admin_id is null or admin_id = old.user_id);
  end if;
  return null;
end;
$$;
revoke all on function public.group_members_after_leave() from public, anon, authenticated;

create trigger group_members_after_leave after delete on public.group_members
for each row execute function public.group_members_after_leave();

-- ---------------------------------------------------------------------------------------------
-- Invite codes
-- ---------------------------------------------------------------------------------------------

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
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;
  return code;
end;
$$;
revoke all on function public.new_invite_code(text) from public, anon, authenticated;

/** "bio 4k2", "BIO4K2" → "BIO-4K2". */
create or replace function public.clean_invite_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(c) = 6 then left(c, 3) || '-' || right(c, 3)
    else c
  end
  from (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as c) s;
$$;
revoke all on function public.clean_invite_code(text) from public, anon, authenticated;

-- Wrong codes, to stop guessing codes until a group opens (10 an hour). Read only by the functions.
create table public.group_join_failures (
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index group_join_failures_user_idx on public.group_join_failures (user_id, at desc);
alter table public.group_join_failures enable row level security;
revoke all on public.group_join_failures from anon, authenticated;
grant all on public.group_join_failures to service_role;

-- ---------------------------------------------------------------------------------------------
-- Creating, joining, leaving and running a group (errors: LQ020 already in a group, LQ022 the
-- group is full, LQ023 too many wrong codes; 42501 not allowed).
-- ---------------------------------------------------------------------------------------------

create or replace function public.create_group(p_name text)
returns table (id uuid, name text, invite_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  created public.groups;
begin
  if me is null then raise exception 'groups: sign in first' using errcode = '42501'; end if;
  if exists (select 1 from public.group_members where user_id = me) then
    raise exception 'groups: already in a group' using errcode = 'LQ020';
  end if;
  insert into public.groups (name, invite_code, admin_id)
  values (btrim(p_name), public.new_invite_code(p_name), me)
  returning * into created;
  insert into public.group_members (group_id, user_id) values (created.id, me);
  return query select created.id, created.name, created.invite_code;
end;
$$;
revoke all on function public.create_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;

/** The invite's page: the group's name and size (and, signed in, a few initials). */
create or replace function public.group_preview(p_code text)
returns table (name text, member_count integer, initials text[])
language sql
stable
security definer
set search_path = ''
as $$
  select
    g.name,
    (select count(*)::integer from public.group_members m where m.group_id = g.id),
    case when (select auth.uid()) is null then array[]::text[] else array(
      select upper(left(p.name, 2))
      from public.group_members m join public.profiles p on p.id = m.user_id
      where m.group_id = g.id and p.show_in_ranking and p.name <> ''
      order by m.joined_at
      limit 4
    ) end
  from public.groups g
  where g.invite_code = public.clean_invite_code(p_code);
$$;
revoke all on function public.group_preview(text) from public;
grant execute on function public.group_preview(text) to anon, authenticated;

/**
 * Joins the group of this code and returns it; null when no group has this code (not an error, so
 * the wrong try is kept and counted). Already in another one: only with p_switch (she leaves it
 * first; her points are hers, wherever she is).
 */
create or replace function public.join_group(p_code text, p_switch boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target uuid;
  current uuid;
begin
  if me is null then raise exception 'groups: sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.group_join_failures where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'groups: too many wrong codes' using errcode = 'LQ023';
  end if;
  select id into target from public.groups where invite_code = public.clean_invite_code(p_code);
  if target is null then
    insert into public.group_join_failures (user_id) values (me);
    return null;
  end if;
  select group_id into current from public.group_members where user_id = me;
  if current = target then return target; end if;
  if current is not null and not p_switch then
    raise exception 'groups: already in a group' using errcode = 'LQ020';
  end if;
  -- Two people taking the last place at once: one waits for the other.
  perform 1 from public.groups where id = target for update;
  if (select count(*) from public.group_members where group_id = target) >= 30 then
    raise exception 'groups: the group is full' using errcode = 'LQ022';
  end if;
  if current is not null then
    delete from public.group_members where user_id = me;
  end if;
  insert into public.group_members (group_id, user_id) values (target, me);
  return target;
end;
$$;
revoke all on function public.join_group(text, boolean) from public, anon;
grant execute on function public.join_group(text, boolean) to authenticated;

create or replace function public.leave_group()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.group_members where user_id = (select auth.uid());
$$;
revoke all on function public.leave_group() from public, anon;
grant execute on function public.leave_group() to authenticated;

/** Only the group's admin: rename, a new code (the old one stops working), remove someone. */
create or replace function public.require_group_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g uuid;
begin
  select id into g from public.groups where id = public.my_group_id() and admin_id = (select auth.uid());
  if g is null then raise exception 'groups: only the admin can do this' using errcode = '42501'; end if;
  return g;
end;
$$;
revoke all on function public.require_group_admin() from public, anon, authenticated;

create or replace function public.rename_group(p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.groups set name = btrim(p_name) where id = public.require_group_admin();
end;
$$;
revoke all on function public.rename_group(text) from public, anon;
grant execute on function public.rename_group(text) to authenticated;

create or replace function public.renew_invite_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  g uuid := public.require_group_admin();
  code text;
begin
  update public.groups set invite_code = public.new_invite_code(name) where id = g returning invite_code into code;
  return code;
end;
$$;
revoke all on function public.renew_invite_code() from public, anon;
grant execute on function public.renew_invite_code() to authenticated;

create or replace function public.remove_group_member(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g uuid := public.require_group_admin();
begin
  if p_user = (select auth.uid()) then
    raise exception 'groups: leave instead' using errcode = '42501';
  end if;
  delete from public.group_members where group_id = g and user_id = p_user;
end;
$$;
revoke all on function public.remove_group_member(uuid) from public, anon;
grant execute on function public.remove_group_member(uuid) to authenticated;

/** The caller's group: name, code, size and whether she runs it. */
create or replace function public.my_group()
returns table (id uuid, name text, invite_code text, is_admin boolean, member_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name, g.invite_code, g.admin_id = (select auth.uid()),
    (select count(*)::integer from public.group_members m where m.group_id = g.id)
  from public.groups g
  where g.id = public.my_group_id();
$$;
revoke all on function public.my_group() from public, anon;
grant execute on function public.my_group() to authenticated;

/** Everyone in the caller's group (for the admin sheet): name, photo, since when. */
create or replace function public.my_group_members()
returns table (user_id uuid, name text, avatar_path text, joined_at timestamptz, is_admin boolean, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.name, p.avatar_path, m.joined_at, g.admin_id = m.user_id, m.user_id = (select auth.uid())
  from public.group_members m
  join public.groups g on g.id = m.group_id
  join public.profiles p on p.id = m.user_id
  where m.group_id = public.my_group_id()
  order by m.joined_at, m.user_id;
$$;
revoke all on function public.my_group_members() from public, anon;
grant execute on function public.my_group_members() to authenticated;

-- Photos: people of the same group see each other's avatar.
create policy "avatars: group members read"
on storage.objects for select
to authenticated
using (
  bucket_id = 'avatars'
  and exists (
    select 1 from public.group_members them
    where them.group_id = (select public.my_group_id())
      and them.user_id::text = (storage.foldername(objects.name))[1]
  )
);

-- ---------------------------------------------------------------------------------------------
-- Points (section 5), in São Paulo's days. Caps so points can't be inflated: at most 10 goals and
-- 12 hours of focus count per day.
-- ---------------------------------------------------------------------------------------------

create or replace function public.sp_day(p_at timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_at at time zone 'America/Sao_Paulo')::date;
$$;
revoke all on function public.sp_day(timestamptz) from public, anon, authenticated;

/** First day of the week (Monday), month or semester (Feb–Jul, Aug–Jan) that holds p_today. */
create or replace function public.ranking_period_start(p_period text, p_today date)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  m integer := extract(month from p_today);
  y integer := extract(year from p_today);
begin
  if p_period = 'semana' then
    return p_today - (extract(isodow from p_today)::integer - 1);
  elsif p_period = 'mes' then
    return make_date(y, m, 1);
  elsif p_period = 'semestre' then
    if m between 2 and 7 then return make_date(y, 2, 1); end if;
    if m >= 8 then return make_date(y, 8, 1); end if;
    return make_date(y - 1, 8, 1);
  end if;
  raise exception 'ranking: unknown period %', p_period using errcode = '22023';
end;
$$;
revoke all on function public.ranking_period_start(text, date) from public, anon;
grant execute on function public.ranking_period_start(text, date) to authenticated;

/** Days (São Paulo) that count for the streak: 25 minutes of focus or a finished test. */
create or replace function public.streak_days(p_user uuid, p_from date, p_to date)
returns table (day date)
language sql
stable
security definer
set search_path = ''
as $$
  select d from (
    select public.sp_day(ended_at) as d
    from public.focus_sessions
    where user_id = p_user and kind = 'foco' and completed
    group by 1
    having sum(actual_min) >= 25
    union
    select public.sp_day(finished_at)
    from public.test_attempts
    where user_id = p_user and completed
  ) s
  where d between p_from and p_to;
$$;
revoke all on function public.streak_days(uuid, date, date) from public, anon, authenticated;

/** Days in a row up to p_day (or up to the day before, while p_day hasn't counted yet). */
create or replace function public.current_streak(p_user uuid, p_day date)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days date[] := array(select day from public.streak_days(p_user, p_day - 400, p_day) order by day desc);
  expected date := p_day;
  n integer := 0;
  d date;
begin
  if array_length(days, 1) is null then return 0; end if;
  if days[1] <> p_day then expected := p_day - 1; end if;
  foreach d in array days loop
    exit when d <> expected;
    n := n + 1;
    expected := expected - 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.current_streak(uuid, date) from public, anon, authenticated;

/**
 * The group's ranking for a period ("semana", "mes", "semestre"), up to today (São Paulo). Only for
 * its members. Others who hid themselves are left out; she always sees her own line (`hidden` says
 * the group doesn't).
 */
create or replace function public.group_leaderboard(p_group uuid, p_period text)
returns table (
  user_id uuid,
  name text,
  avatar_path text,
  is_me boolean,
  hidden boolean,
  points integer,
  focus_minutes integer,
  goals integer,
  tests integer,
  streak integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := public.sp_day(now());
  since date := public.ranking_period_start(p_period, today);
begin
  if p_group is null or p_group is distinct from public.my_group_id() then
    raise exception 'ranking: not a member of this group' using errcode = '42501';
  end if;
  return query
  with people as (
    select m.user_id as uid, p.name as pname, p.avatar_path as avatar, p.show_in_ranking as shows
    from public.group_members m
    join public.profiles p on p.id = m.user_id
    where m.group_id = p_group and (p.show_in_ranking or m.user_id = me)
  ),
  focus as (
    select f.user_id as uid, least(sum(f.actual_min), 720) as minutes
    from public.focus_sessions f
    where f.user_id in (select uid from people) and f.kind = 'foco' and f.completed
      and public.sp_day(f.ended_at) between since and today
    group by f.user_id, public.sp_day(f.ended_at)
  ),
  done_goals as (
    select g.user_id as uid, least(count(*), 10) as n
    from public.goals g
    where g.user_id in (select uid from people) and g.completed_at is not null
      and public.sp_day(g.completed_at) between since and today
    group by g.user_id, public.sp_day(g.completed_at)
  ),
  attempts as (
    select a.user_id as uid, a.score,
      row_number() over (partition by a.user_id, a.test_id, public.sp_day(a.finished_at) order by a.finished_at, a.id) as nth
    from public.test_attempts a
    where a.user_id in (select uid from people) and a.completed
      and public.sp_day(a.finished_at) between since and today
  ),
  scored as (
    select
      pe.uid,
      coalesce((select sum(minutes) from focus where focus.uid = pe.uid), 0)::integer as fmin,
      coalesce((select sum(n) from done_goals where done_goals.uid = pe.uid), 0)::integer as ngoals,
      (select count(*) from attempts where attempts.uid = pe.uid and nth = 1)::integer as ntests,
      coalesce((select sum(5 + case when score >= 70 then 3 else 0 end) from attempts where attempts.uid = pe.uid and nth = 1), 0)::integer as test_points,
      (select count(*) from public.streak_days(pe.uid, since, today))::integer as streak_in_period
    from people pe
  )
  select
    pe.uid,
    pe.pname,
    pe.avatar,
    pe.uid = me,
    not pe.shows,
    (s.fmin / 6 + s.ngoals * 5 + s.test_points + s.streak_in_period * 3)::integer,
    s.fmin,
    s.ngoals,
    s.ntests,
    public.current_streak(pe.uid, today)
  from people pe
  join scored s on s.uid = pe.uid
  order by 6 desc, 7 desc, pe.pname;
end;
$$;
revoke all on function public.group_leaderboard(uuid, text) from public, anon;
grant execute on function public.group_leaderboard(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- activity_events: the feed ("Júlia fez 2h de foco em Bioquímica"), written by the server when
-- something scores. The payload is minimal: minutes, a subject's name, how many goals, the streak;
-- never a goal's title or a test's score. Realtime tells the group's screens to refresh.
-- ---------------------------------------------------------------------------------------------
create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null check (kind in ('foco', 'metas', 'teste', 'sequencia', 'entrou')),
  day date not null,
  payload jsonb not null default '{}' check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activity_events_group_idx on public.activity_events (group_id, updated_at desc);
-- One line a day for the goals done and for the streak (updated as they change).
create unique index activity_events_daily_idx on public.activity_events (user_id, kind, day)
where kind in ('metas', 'sequencia');

create trigger activity_events_set_updated_at before update on public.activity_events
for each row execute function public.set_updated_at();

alter table public.activity_events enable row level security;
create policy "activity_events: group reads" on public.activity_events for select to authenticated
using (
  group_id = (select public.my_group_id())
  and (user_id = (select auth.uid()) or public.shows_in_ranking(user_id))
);
revoke all on public.activity_events from anon, authenticated;
grant select on public.activity_events to authenticated;
grant all on public.activity_events to service_role;

/** The goals done that day, as one line ("concluiu 3 metas"); none: no line. */
create or replace function public.refresh_goals_event(p_user uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g uuid := (select group_id from public.group_members where user_id = p_user);
  n integer;
begin
  if g is null or p_day is null then return; end if;
  select count(*) into n from public.goals
  where user_id = p_user and completed_at is not null and public.sp_day(completed_at) = p_day;
  if n = 0 then
    delete from public.activity_events where user_id = p_user and kind = 'metas' and day = p_day;
  else
    insert into public.activity_events (user_id, group_id, kind, day, payload)
    values (p_user, g, 'metas', p_day, jsonb_build_object('count', n))
    on conflict (user_id, kind, day) where kind in ('metas', 'sequencia')
    do update set group_id = excluded.group_id, payload = excluded.payload;
  end if;
end;
$$;
revoke all on function public.refresh_goals_event(uuid, date) from public, anon, authenticated;

/** "N dias seguidos" once the day counts and the streak is 2 days or more. */
create or replace function public.refresh_streak_event(p_user uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g uuid := (select group_id from public.group_members where user_id = p_user);
  n integer;
begin
  if g is null or p_day is null then return; end if;
  if not exists (select 1 from public.streak_days(p_user, p_day, p_day)) then return; end if;
  n := public.current_streak(p_user, p_day);
  if n >= 2 then
    insert into public.activity_events (user_id, group_id, kind, day, payload)
    values (p_user, g, 'sequencia', p_day, jsonb_build_object('days', n))
    on conflict (user_id, kind, day) where kind in ('metas', 'sequencia')
    do update set group_id = excluded.group_id, payload = excluded.payload;
  end if;
end;
$$;
revoke all on function public.refresh_streak_event(uuid, date) from public, anon, authenticated;

create or replace function public.focus_sessions_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  g uuid := (select group_id from public.group_members where user_id = new.user_id);
begin
  if g is null or new.kind <> 'foco' or not new.completed or new.actual_min < 1 then return null; end if;
  insert into public.activity_events (user_id, group_id, kind, day, payload)
  values (
    new.user_id, g, 'foco', public.sp_day(new.ended_at),
    jsonb_strip_nulls(jsonb_build_object(
      'minutes', new.actual_min,
      'subject', (select name from public.subjects where id = new.subject_id)
    ))
  );
  perform public.refresh_streak_event(new.user_id, public.sp_day(new.ended_at));
  return null;
end;
$$;
revoke all on function public.focus_sessions_activity() from public, anon, authenticated;

create trigger focus_sessions_activity after insert on public.focus_sessions
for each row execute function public.focus_sessions_activity();

create or replace function public.goals_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.completed_at is not null then
    perform public.refresh_goals_event(old.user_id, public.sp_day(old.completed_at));
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.completed_at is not null then
    perform public.refresh_goals_event(new.user_id, public.sp_day(new.completed_at));
  end if;
  return null;
end;
$$;
revoke all on function public.goals_activity() from public, anon, authenticated;

create trigger goals_activity after insert or update of completed_at or delete on public.goals
for each row execute function public.goals_activity();

create or replace function public.test_attempts_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  g uuid := (select group_id from public.group_members where user_id = new.user_id);
begin
  if g is null or not new.completed or (tg_op = 'UPDATE' and old.completed) then return null; end if;
  -- Which subject, never the score.
  insert into public.activity_events (user_id, group_id, kind, day, payload)
  values (
    new.user_id, g, 'teste', public.sp_day(new.finished_at),
    jsonb_strip_nulls(jsonb_build_object(
      'subject', (select s.name from public.tests t join public.subjects s on s.id = t.subject_id where t.id = new.test_id)
    ))
  );
  perform public.refresh_streak_event(new.user_id, public.sp_day(new.finished_at));
  return null;
end;
$$;
revoke all on function public.test_attempts_activity() from public, anon, authenticated;

create trigger test_attempts_activity after insert or update of completed on public.test_attempts
for each row execute function public.test_attempts_activity();

create or replace function public.group_members_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activity_events (user_id, group_id, kind, day, payload)
  values (new.user_id, new.group_id, 'entrou', public.sp_day(now()), '{}');
  return null;
end;
$$;
revoke all on function public.group_members_activity() from public, anon, authenticated;

create trigger group_members_activity after insert on public.group_members
for each row execute function public.group_members_activity();

/** The group's feed, newest first, with each person's name and photo. */
create or replace function public.group_activity(p_limit integer default 20)
returns table (
  id uuid,
  user_id uuid,
  name text,
  avatar_path text,
  is_me boolean,
  kind text,
  payload jsonb,
  at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.user_id, p.name, p.avatar_path, e.user_id = (select auth.uid()), e.kind, e.payload, e.updated_at
  from public.activity_events e
  join public.profiles p on p.id = e.user_id
  where e.group_id = public.my_group_id()
    and (e.user_id = (select auth.uid()) or p.show_in_ranking)
  order by e.updated_at desc
  limit least(greatest(p_limit, 1), 50);
$$;
revoke all on function public.group_activity(integer) from public, anon;
grant execute on function public.group_activity(integer) to authenticated;

-- Live: the group's screens listen to the feed and to who comes and goes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.activity_events, public.group_members;
  end if;
end;
$$;
