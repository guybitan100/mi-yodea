-- בודק את ההרשאות מול Postgres אמיתי. הטבלה והפונקציה של Supabase מוחלפות כאן בגרסה קטנה
\set ON_ERROR_STOP 1
create role anon; create role authenticated;
create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated; -- כמו בפרויקטים ותיקים של Supabase
alter default privileges in schema public grant execute on functions to anon, authenticated;
\i cloud/schema.sql
\i cloud/schema.sql
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
create function public.denied(q text, want text) returns void language plpgsql as $$
begin execute q; raise exception 'עבר למרות שאסור: %', q; exception when others then if sqlerrm not like want then raise; end if; end $$;

set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.quizzes (id, data) values ('10000000-0000-0000-0000-000000000001', '{"title":"א"}');
do $$ begin assert (select count(*) from public.quizzes) = 1; assert (select owner from public.quizzes) = auth.uid(); assert (select size from public.quizzes) > 5; end $$;
select public.denied($q$insert into public.quizzes (owner, data) values ('00000000-0000-0000-0000-00000000000b', '{}')$q$, 'permission denied%');
select public.denied($q$update public.quizzes set owner = '00000000-0000-0000-0000-00000000000b'$q$, 'permission denied%');
select public.denied($q$update public.quizzes set size = 0$q$, 'permission denied%');
select public.denied($q$insert into public.quizzes (data) values ('[]')$q$, '%check constraint%');
select public.denied($q$truncate public.quizzes$q$, 'permission denied%');
select public.denied($q$select * from auth.users$q$, 'permission denied%');

set request.jwt.sub = '00000000-0000-0000-0000-00000000000b'; -- מנהל אחר
do $$ declare n int; begin
  assert (select count(*) from public.quizzes) = 0;
  update public.quizzes set data = '{"title":"פרצתי"}'; get diagnostics n = row_count; assert n = 0;
  delete from public.quizzes; get diagnostics n = row_count; assert n = 0;
end $$;
select public.denied($q$insert into public.quizzes (id, data) values ('10000000-0000-0000-0000-000000000001', '{}')$q$, '%duplicate key%');
insert into public.quizzes (data) select '{"title":"ב"}' from generate_series(1, 300);
select public.denied($q$insert into public.quizzes (data) values ('{}')$q$, 'quiz_count');
update public.quizzes set data = '{"title":"ג"}'; -- גם כשהרשימה מלאה אפשר לערוך
delete from public.quizzes;
insert into public.quizzes (data) select jsonb_build_object('x', repeat('a', 15000000)) from generate_series(1, 2);
select public.denied($q$insert into public.quizzes (data) values (jsonb_build_object('x', repeat('a', 15000000)))$q$, 'quiz_space');

reset role; set role anon; set request.jwt.sub = ''; -- בלי התחברות
select public.denied($q$select * from public.quizzes$q$, 'permission denied%');
select public.denied($q$insert into public.quizzes (data) values ('{}')$q$, 'permission denied%');
select public.denied($q$select public.delete_account()$q$, 'permission denied%');

reset role; set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select public.delete_account(); reset role;
do $$ begin assert (select count(*) from auth.users) = 1; assert (select count(*) from public.quizzes) = 1, 'מחיקת חשבון נגעה בחשבון אחר'; assert (select data->>'title' from public.quizzes) = 'א'; end $$;
-- מאגר השאלות: כולם קוראים, איש לא משנה, ושאלה מוסתרת לא יוצאת
\copy public.questions (id, subject, grade, topic, text, options, correct, explain, source, seconds, tf, typed) from 'cloud/questions.csv' with (format csv, header true)
create table public.want as select count(*) n from public.questions; grant select on public.want to anon;
update public.questions set active = false where id = (select min(id) from public.questions);
set role anon; set request.jwt.sub = '';
do $$ begin assert (select count(*) from public.questions) = (select n - 1 from public.want); assert (select bool_and(options->>correct is not null) from public.questions); end $$;
select public.denied($q$update public.questions set correct = 0$q$, 'permission denied%');
select public.denied($q$delete from public.questions$q$, 'permission denied%');
select public.denied($q$insert into public.questions (subject, grade, text, options, correct) values ('math', 1, 'x', '["1","2"]', 0)$q$, 'permission denied%');
reset role; set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
select public.denied($q$update public.questions set correct = 0$q$, 'permission denied%');
reset role;
select 'permissions ok';
