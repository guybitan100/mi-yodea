-- מסד הנתונים של "Quizzo" ב-Supabase. מדביקים את כל הקובץ ב-SQL Editor ולוחצים Run.
-- אפשר להריץ שוב בלי לאבד חידונים.
-- המפתח שבאתר גלוי לכולם, ולכן ההגנה כולה כאן: כל מנהל רואה ומשנה רק את החידונים שלו,
-- ומאגר השאלות פתוח לקריאה בלבד. משנים אותו רק מתוך Supabase.

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  size integer not null default 0,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists quizzes_owner on public.quizzes (owner, created_at desc);

alter table public.quizzes enable row level security;
revoke all on table public.quizzes from public, anon, authenticated;
grant select, delete on table public.quizzes to authenticated;
grant insert (id, data), update (data) on table public.quizzes to authenticated;

drop policy if exists "own select" on public.quizzes;
drop policy if exists "own insert" on public.quizzes;
drop policy if exists "own update" on public.quizzes;
drop policy if exists "own delete" on public.quizzes;
create policy "own select" on public.quizzes for select to authenticated using ((select auth.uid()) = owner);
create policy "own insert" on public.quizzes for insert to authenticated with check ((select auth.uid()) = owner);
create policy "own update" on public.quizzes for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy "own delete" on public.quizzes for delete to authenticated using ((select auth.uid()) = owner);

-- גבולות לכל חשבון: 300 חידונים ו-40MB, כדי שאיש לא ימלא את המסד לכולם
create or replace function public.quizzes_guard() returns trigger language plpgsql set search_path = '' as $$
declare n integer; total bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner::text, 0));
  new.size := pg_catalog.octet_length(new.data::text);
  new.updated_at := pg_catalog.clock_timestamp();
  select count(*), coalesce(sum(q.size), 0) into n, total from public.quizzes q where q.owner = new.owner and q.id <> new.id;
  if n >= 300 then raise exception 'quiz_count'; end if;
  if total + new.size > 40 * 1024 * 1024 then raise exception 'quiz_space'; end if;
  return new;
end $$;
drop trigger if exists quizzes_guard on public.quizzes;
create trigger quizzes_guard before insert or update on public.quizzes for each row execute function public.quizzes_guard();
revoke all on function public.quizzes_guard() from public, anon, authenticated;

-- מחיקת החשבון שלי. החידונים נמחקים איתו
create or replace function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- מאגר השאלות המוכנות. ממלאים אותו מ-cloud/questions.csv. active=false מסתיר שאלה בלי למחוק
create table if not exists public.questions (
  id text primary key default substr(md5(gen_random_uuid()::text), 1, 12),
  subject text not null check (subject in ('parasha', 'math', 'english', 'science', 'media', 'odd', 'geography', 'geometry')),
  grade smallint not null check (grade between 1 and 6),
  topic text not null default '',
  text text not null check (length(text) between 1 and 300),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  correct smallint not null check (correct >= 0 and correct < jsonb_array_length(options)),
  explain text not null default '',
  source text not null default '',
  seconds smallint not null default 25 check (seconds between 5 and 600),
  tf text not null default '',
  typed jsonb check (typed is null or jsonb_typeof(typed) = 'array'),
  active boolean not null default true
);
-- Also expands an existing installation without replacing the questions table or its data.
alter table public.questions drop constraint if exists questions_subject_check;
alter table public.questions add constraint questions_subject_check check (subject in ('parasha', 'math', 'english', 'science', 'media', 'odd', 'geography', 'geometry'));
alter table public.questions enable row level security;
revoke all on table public.questions from public, anon, authenticated;
grant select on table public.questions to anon, authenticated;
drop policy if exists "read active" on public.questions;
create policy "read active" on public.questions for select to anon, authenticated using (active);
