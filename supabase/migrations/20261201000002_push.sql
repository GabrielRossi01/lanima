-- Push notifications (sections 2 and 7.11), optional: the app works the same without them.
--   * Her three choices live in her profile, for every device: Lembrete de estudo, Provas e
--     entregas, Atividade do grupo.
--   * Each device where she turns them on keeps a subscription (the browser's push endpoint).
--   * The server sends at 8h (study, assessments) and 20h (the group), Vercel Cron → /api/cron/*,
--     with the service role: at most one of each kind a day (push_sent).

-- ---------------------------------------------------------------------------------------------
-- Her choices.
-- ---------------------------------------------------------------------------------------------
alter table public.profiles
  add column notify_study boolean not null default true,
  add column notify_assessments boolean not null default true,
  add column notify_group boolean not null default false;
grant update (notify_study, notify_assessments, notify_group) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- A device's subscription. Written only through save_push_subscription: a shared tablet's
-- browser has one endpoint, and it belongs to whoever turned the notifications on last.
-- ---------------------------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 40 and 200),
  auth text not null check (length(auth) between 10 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions: owner reads" on public.push_subscriptions for select to authenticated
using (user_id = (select auth.uid()));
create policy "push_subscriptions: owner deletes" on public.push_subscriptions for delete to authenticated
using (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

/** Keeps this device's subscription for the caller (taking it from whoever had it), 10 at most. */
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'push: not signed in' using errcode = '42501'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (me, p_endpoint, p_p256dh, p_auth);
  -- Old devices she no longer uses: only the 10 newest are kept.
  delete from public.push_subscriptions
  where user_id = me and id not in (
    select id from public.push_subscriptions where user_id = me order by created_at desc, id limit 10
  );
end;
$$;
revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- What was sent (one of each kind a day, also when the cron runs twice), and the ranking as each
-- person last saw it (to tell when someone passed her). Only the server reads or writes them.
-- ---------------------------------------------------------------------------------------------
create table public.push_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('estudo', 'provas', 'grupo')),
  day date not null,
  title text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, day)
);
alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon, authenticated;

create table public.push_rank_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  week_start date not null,
  position integer not null
);
alter table public.push_rank_snapshots enable row level security;
revoke all on public.push_rank_snapshots from anon, authenticated;

/**
 * "Atividade do grupo" at 20h: who was passed in this week's ranking since the last look. Each
 * member's ranking is read the way she sees it (group_leaderboard as her: the same points, and
 * the people who hide from the ranking left out). Returns the person now right above her, how many
 * points she needs to pass them back and the place that gives back; remembers today's places.
 */
create or replace function public.push_rank_overtakes()
returns table (user_id uuid, passer text, missing integer, back_to integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m record;
  now_place record;
  before record;
  week date := public.ranking_period_start('semana', public.sp_day(now()));
begin
  for m in
    select gm.user_id as uid, gm.group_id as gid
    from public.group_members gm
    join public.profiles p on p.id = gm.user_id
    where p.show_in_ranking
  loop
    -- group_leaderboard and my_group_id read the caller from the request's claims.
    perform set_config('request.jwt.claims', json_build_object('sub', m.uid, 'role', 'authenticated')::text, true);
    select x.place, x.points, x.above_name, x.above_points into now_place
    from (
      select l.user_id as uid, l.points,
        row_number() over w as place,
        lag(l.name) over w as above_name,
        lag(l.points) over w as above_points
      from public.group_leaderboard(m.gid, 'semana') l
      window w as (order by l.points desc, l.focus_minutes desc, l.name)
    ) x
    where x.uid = m.uid;
    if not found then continue; end if;

    select s.position, s.week_start, s.group_id into before
    from public.push_rank_snapshots s where s.user_id = m.uid;
    if found and before.week_start = week and before.group_id = m.gid
       and now_place.place > before.position and now_place.above_name is not null then
      user_id := m.uid;
      passer := now_place.above_name;
      missing := greatest(now_place.above_points - now_place.points + 1, 1);
      back_to := now_place.place - 1;
      return next;
    end if;

    insert into public.push_rank_snapshots (user_id, group_id, week_start, position)
    values (m.uid, m.gid, week, now_place.place)
    on conflict on constraint push_rank_snapshots_pkey do update
      set group_id = excluded.group_id, week_start = excluded.week_start, position = excluded.position;
  end loop;
  perform set_config('request.jwt.claims', '', true);
end;
$$;
revoke all on function public.push_rank_overtakes() from public, anon, authenticated;
grant execute on function public.push_rank_overtakes() to service_role;
