-- מדידת שימוש אנונימית ודשבורד למנהל-העל. מריצים אחרי schema.sql. אפשר להריץ שוב בלי לאבד נתונים.
-- לא נשמרים: שמות, אימייל, כתובת IP, מזהה של אדם או מכשיר, שאלות, תשובות או ניקוד של משתתף.
-- כל אחד יכול רק להוסיף ביקור משלו דרך track(). רק מי שרשום ב-admins יכול לקרוא, ורק סיכומים, דרך stats().

create table if not exists public.admins (user_id uuid primary key references auth.users (id) on delete cascade);
create table if not exists public.visits (
  id uuid primary key, at timestamptz not null default clock_timestamp(), seen timestamptz not null default clock_timestamp(),
  gap_m integer, secs integer not null default 0, role text not null default 'visitor',
  country text not null default '', lang text not null default '', device text not null default '', os text not null default '', browser text not null default '', source text not null default '',
  load_ms integer, room_ms integer, join_ms integer, join_fail smallint not null default 0, error text not null default '',
  steps text[] not null default '{}', last text not null default ''
);
alter table public.visits add column if not exists excluded boolean not null default false;
create index if not exists visits_at on public.visits (at);
create index if not exists visits_seen on public.visits (seen);
create table if not exists public.games (
  id uuid primary key, visit uuid not null references public.visits (id) on delete cascade, at timestamptz not null default clock_timestamp(),
  place text not null default '', mode text not null default '', subject text not null default '', who text not null default '',
  grade smallint not null default 0, questions smallint not null default 0, played smallint not null default 0, players smallint not null default 0, secs integer not null default 0, pct smallint, done boolean not null default false
);
create index if not exists games_at on public.games (at);
create index if not exists games_visit on public.games (visit);
alter table public.admins enable row level security; alter table public.visits enable row level security; alter table public.games enable row level security;
revoke all on table public.admins, public.visits, public.games from public, anon, authenticated;

-- מילה קצרה מתוך הקלט, או ריק. מספר בטווח, או null
create or replace function public.stat_word(v text, n integer default 24) returns text language sql immutable set search_path = '' as $$
  select case when v ~ '^[A-Za-z0-9_.-]+$' and length(v) <= n then lower(v) else '' end $$;
create or replace function public.stat_num(v jsonb, top integer) returns integer language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric >= 0 then least((v #>> '{}')::numeric, top)::integer end $$;
create or replace function public.stat_full() returns boolean language sql stable set search_path = '' as $$ select pg_catalog.pg_total_relation_size('public.visits') + pg_catalog.pg_total_relation_size('public.games') > 157286400 $$;
revoke all on function public.stat_word(text, integer), public.stat_num(jsonb, integer), public.stat_full() from public, anon, authenticated;

create or replace function public.track(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid; g jsonb := p->'game'; gid uuid; ip_country text := ''; st text[]; fresh boolean;
begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 4000 or coalesce(p->>'id', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return; end if;
  v := (p->>'id')::uuid;
  -- מנהל מחובר אינו חלק ממדדי הקהל. אם ביקר לפני שהתחבר, מסתירים גם את אותו ביקור ואת משחקיו.
  if auth.uid() is not null and exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    update public.visits x set excluded = true where x.id = v;
    return;
  end if;
  fresh := not exists (select 1 from public.visits x where x.id = v);
  -- הצפה: מעל 300 ביקורים או 100 משחקים חדשים בדקה, או יותר מ-150MB בשתי הטבלאות, פשוט לא נרשמים. כך אי אפשר למלא את המסד שבו גם החידונים
  if fresh and ((select count(*) from public.visits x where x.at > now() - interval '1 minute') >= 300 or public.stat_full()) then return; end if;
  if fresh and random() < .02 then delete from public.visits x where x.at < now() - interval '395 days'; end if; -- מחיקה אחרי 13 חודשים
  -- רק קוד המדינה שהרשת מוסיפה. כתובת ה-IP לא נקראת ולא נשמרת
  begin ip_country := upper(coalesce(current_setting('request.headers', true)::jsonb->>'cf-ipcountry', '')); exception when others then ip_country := ''; end;
  if ip_country !~ '^[A-Z]{2}$' or ip_country = 'XX' then ip_country := ''; end if;
  select coalesce(array_agg(distinct w), '{}') into st from (select public.stat_word(e.value) w from jsonb_array_elements_text(case when jsonb_typeof(p->'steps') = 'array' then p->'steps' else '[]' end) e limit 40) s where w <> '';
  insert into public.visits as x (id, gap_m, secs, role, country, lang, device, os, browser, source, load_ms, room_ms, join_ms, join_fail, error, steps, last) values (
    v, public.stat_num(p->'gap', 5000000), 0, 'visitor', ip_country, public.stat_word(p->>'lang', 8), public.stat_word(p->>'device', 8), public.stat_word(p->>'os', 10), public.stat_word(p->>'browser', 10), public.stat_word(p->>'source', 60), null, null, null, 0, '', '{}', '')
  on conflict (id) do nothing;
  update public.visits x set seen = clock_timestamp(),
    secs = greatest(x.secs, least(coalesce(public.stat_num(p->'secs', 86400), 0), extract(epoch from clock_timestamp() - x.at)::integer + 60)),
    role = case when p->>'role' in ('visitor', 'host', 'player') then p->>'role' else x.role end,
    load_ms = coalesce(x.load_ms, public.stat_num(p->'load', 120000)), room_ms = coalesce(public.stat_num(p->'room', 120000), x.room_ms), join_ms = coalesce(public.stat_num(p->'join', 120000), x.join_ms),
    join_fail = greatest(x.join_fail, coalesce(public.stat_num(p->'fail', 100), 0)), error = case when x.error = '' then left(regexp_replace(coalesce(p->>'error', ''), '[^A-Za-z0-9 _.,:()''-]', '', 'g'), 100) else x.error end,
    steps = (select array(select distinct unnest(x.steps || st) limit 40)), last = coalesce(nullif(public.stat_word(p->>'last'), ''), x.last)
  where x.id = v and x.at > now() - interval '1 day';
  if not found or jsonb_typeof(g) is distinct from 'object' or coalesce(g->>'id', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return; end if;
  gid := (g->>'id')::uuid;
  if not exists (select 1 from public.games y where y.id = gid) and ((select count(*) from public.games y where y.visit = v) >= 20 or (select count(*) from public.games y where y.at > now() - interval '1 minute') >= 100 or public.stat_full()) then return; end if;
  insert into public.games as y (id, visit, place, mode, subject, who, grade, questions) values (gid, v, public.stat_word(g->>'place'), public.stat_word(g->>'mode'), public.stat_word(g->>'subject'), public.stat_word(g->>'who'), coalesce(public.stat_num(g->'grade', 6), 0), coalesce(public.stat_num(g->'questions', 500), 0)) on conflict (id) do nothing;
  update public.games y set played = greatest(y.played, coalesce(public.stat_num(g->'played', 500), 0)), players = greatest(y.players, coalesce(public.stat_num(g->'players', 200), 0)),
    secs = greatest(y.secs, least(coalesce(public.stat_num(g->'secs', 86400), 0), extract(epoch from clock_timestamp() - y.at)::integer + 60)), pct = coalesce(public.stat_num(g->'pct', 100), y.pct), done = y.done or coalesce(g->'done' = 'true'::jsonb, false)
  where y.id = gid and y.visit = v;
end $$;
revoke all on function public.track(jsonb) from public; grant execute on function public.track(jsonb) to anon, authenticated;

-- הסיכומים לדשבורד. days: 1, 7, 28, 90 או 365. country ו-device מסננים, null = הכול
create or replace function public.stats(days integer default 28, in_country text default null, in_device text default null) returns jsonb language plpgsql volatile security definer set search_path = '' set jit = off as $$
declare tz constant text := 'Asia/Jerusalem'; since timestamptz; before timestamptz; same timestamptz; span integer := least(greatest(coalesce(days, 28), 1), 365); unit text; r jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from public.visits x where x.at < now() - interval '395 days';
  since := (date_trunc('day', now() at time zone tz) - make_interval(days => span - 1)) at time zone tz; before := since - make_interval(days => span); same := now() - make_interval(days => span); -- משווים לאותו חלק של התקופה הקודמת, כי היום עוד לא נגמר
  unit := case when span = 1 then 'hour' else 'day' end;
  with v as materialized (select x.*, x.at >= since as cur, date_trunc(unit, x.at at time zone tz) as slot, x.at - make_interval(mins => coalesce(x.gap_m, 60000000)) as prev from public.visits x where not x.excluded and (x.at >= since or x.at >= before and x.at < same) and (in_country is null or x.country = in_country) and (in_device is null or x.device = in_device)),
  c as materialized (select * from v where cur),
  g as materialized (select y.*, y.at >= since as cur, date_trunc(unit, y.at at time zone tz) as slot from public.games y join public.visits x on x.id = y.visit where not x.excluded and (y.at >= since or y.at >= before and y.at < same) and (in_country is null or x.country = in_country) and (in_device is null or x.device = in_device)),
  k as (select per.cur,
      (select count(*) from v where v.cur = per.cur) visits, (select count(*) from v where v.cur = per.cur and v.prev < per.start) people,
      (select round(avg(v.secs)) from v where v.cur = per.cur) secs, (select count(*) from v where v.cur = per.cur and cardinality(v.steps) <= 1 and v.secs < 10) bounced,
      (select count(*) from g where g.cur = per.cur) games, (select count(*) from g where g.cur = per.cur and g.done) done, (select coalesce(sum(g.players), 0) from g where g.cur = per.cur) players,
      (select round(avg(g.secs)) from g where g.cur = per.cur and g.done) game_secs, (select round(avg(g.pct)) from g where g.cur = per.cur and g.done) pct,
      (select count(*) from auth.users u where u.created_at >= per.start and u.created_at < per.stop and not exists (select 1 from public.admins a where a.user_id = u.id)) signups
    from (values (true, since, now() + interval '1 day'), (false, before, same)) per(cur, start, stop)),
  lv as (select c.slot, count(*) visits, count(*) filter (where c.prev < c.slot at time zone tz) people, round(avg(c.secs)) secs, round(percentile_cont(.75) within group (order by c.load_ms)) load from c group by 1),
  lg as (select g.slot, count(*) games, sum(g.players) players from g where g.cur group by 1),
  lu as (select date_trunc(unit, u.created_at at time zone tz) slot, count(*) signups from auth.users u where u.created_at >= since and not exists (select 1 from public.admins a where a.user_id = u.id) group by 1),
  b as (select t.b as slot from generate_series(date_trunc(unit, since at time zone tz), date_trunc(unit, now() at time zone tz), ('1 ' || unit)::interval) t(b)),
  tops as (select d.k, d.w, count(*) n from c, lateral (values ('country', c.country), ('device', c.device), ('os', c.os), ('browser', c.browser), ('lang', c.lang), ('source', c.source), ('role', c.role), ('last', c.last)) d(k, w) group by 1, 2),
  gops as (select d.k, d.w, count(*) n from g, lateral (values ('mode', g.mode), ('subject', g.subject), ('place', g.place), ('who', g.who), ('grade', case when g.grade > 0 then g.grade::text else '' end), ('size', case when g.place <> 'room' or g.players < 1 then '' when g.players < 2 then '1' when g.players < 5 then '2-4' when g.players < 9 then '5-8' when g.players < 16 then '9-15' else '16+' end)) d(k, w) where g.cur group by 1, 2)
  select jsonb_build_object(
    'days', span, 'unit', unit, 'since', since, 'at', now(),
    'now', (select count(*) from public.visits x where not x.excluded and x.seen > now() - interval '90 seconds'),
    'total', jsonb_build_object('users', (select count(*) from auth.users u where not exists (select 1 from public.admins a where a.user_id = u.id)), 'quizzes', (select count(*) from public.quizzes), 'visits', (select count(*) from public.visits where not excluded), 'games', (select count(*) from public.games y join public.visits x on x.id = y.visit where not x.excluded), 'mb', round(pg_catalog.pg_database_size(current_database()) / 1048576.0)),
    'cur', (select to_jsonb(k) from k where cur), 'prev', (select to_jsonb(k) from k where not cur),
    'line', (select jsonb_agg(jsonb_build_object('t', to_char(b.slot, 'YYYY-MM-DD HH24:MI'), 'visits', coalesce(lv.visits, 0), 'people', coalesce(lv.people, 0), 'secs', coalesce(lv.secs, 0), 'games', coalesce(lg.games, 0), 'players', coalesce(lg.players, 0), 'signups', coalesce(lu.signups, 0), 'load', lv.load) order by b.slot) from b left join lv using (slot) left join lg using (slot) left join lu using (slot)),
    'by', (select coalesce(jsonb_object_agg(k, l), '{}') from (select k, jsonb_agg(jsonb_build_array(w, n) order by n desc, w) l from (select *, row_number() over (partition by k order by n desc, w) i from tops) t where i <= 40 group by k) q),
    'games', (select coalesce(jsonb_object_agg(k, l), '{}') from (select k, jsonb_agg(jsonb_build_array(w, n) order by n desc, w) l from gops group by k) q),
    'again', (select jsonb_build_object('new', count(*) filter (where gap_m is null), 'back', count(*) filter (where gap_m is not null)) from c),
    'hours', (select coalesce(jsonb_agg(jsonb_build_array(w, h, m)), '[]') from (select extract(dow from at at time zone tz)::int w, extract(hour from at at time zone tz)::int h, count(*) m from c group by 1, 2) q),
    'funnel', (select jsonb_build_array(count(*) filter (where role <> 'player'), count(*) filter (where role <> 'player' and 'setup' = any (steps)), count(*) filter (where role <> 'player' and 'quiz' = any (steps)), count(*) filter (where role <> 'player' and 'open' = any (steps)), count(*) filter (where role <> 'player' and 'play' = any (steps)), count(*) filter (where role <> 'player' and 'done' = any (steps))) from c),
    'join', (select jsonb_build_object('ok', count(*) filter (where join_ms is not null), 'fail', count(*) filter (where join_ms is null and join_fail > 0)) from c),
    'speed', (select jsonb_object_agg(q.k, q.d) from (select d.k, jsonb_build_object('n', count(d.x), 'p50', round(percentile_cont(.5) within group (order by d.x)), 'p75', round(percentile_cont(.75) within group (order by d.x)), 'p95', round(percentile_cont(.95) within group (order by d.x))) d from c, lateral (values ('load', c.load_ms), ('room', c.room_ms), ('join', c.join_ms)) d(k, x) group by d.k) q),
    'errors', (select coalesce(jsonb_agg(jsonb_build_array(error, m) order by m desc), '[]') from (select error, count(*) m from c where error <> '' group by 1 order by 2 desc limit 10) q),
    'countries', (select coalesce(jsonb_agg(country order by country), '[]') from (select distinct x.country from public.visits x where not x.excluded and x.at >= before and x.country <> '') q)
  ) into r;
  return r;
end $$;
revoke all on function public.stats(integer, text, text) from public, anon; grant execute on function public.stats(integer, text, text) to authenticated;

-- רשימת חשבונות אימייל נפרדת מהמדידה האנונימית; רק מנהל-על יכול לדפדף בה.
create or replace function public.stats_accounts(p_offset integer default 0, p_limit integer default 25) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare start_at integer := greatest(coalesce(p_offset, 0), 0); page_size integer := least(greatest(coalesce(p_limit, 25), 1), 100); result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not_admin' using errcode = '42501'; end if;
  select jsonb_build_object(
    'total', (select count(*) from auth.users u where nullif(u.email, '') is not null and not exists (select 1 from public.admins a where a.user_id = u.id)),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('email', x.email, 'created_at', x.created_at, 'last_sign_in_at', x.last_sign_in_at) order by x.created_at desc, x.id desc) from (
      select u.id, u.email, u.created_at, u.last_sign_in_at from auth.users u
      where nullif(u.email, '') is not null and not exists (select 1 from public.admins a where a.user_id = u.id)
      order by u.created_at desc, u.id desc limit page_size offset start_at
    ) x), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function public.stats_accounts(integer, integer) from public, anon; grant execute on function public.stats_accounts(integer, integer) to authenticated;
