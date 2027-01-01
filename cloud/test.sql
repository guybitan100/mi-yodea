-- בודק את ההרשאות מול Postgres אמיתי. הטבלה והפונקציה של Supabase מוחלפות כאן בגרסה קטנה
\set ON_ERROR_STOP 1
create role anon; create role authenticated;
create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated; -- כמו בפרויקטים ותיקים של Supabase
alter default privileges in schema public grant execute on functions to anon, authenticated;
\i cloud/schema.sql
\i cloud/schema.sql
\i cloud/stats.sql
\i cloud/stats.sql
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'admin@example.com'), ('00000000-0000-0000-0000-00000000000b', 'old@example.com');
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
-- מדידה: כולם מוסיפים ביקור, איש לא קורא, ורק מנהל-על רואה סיכומים
set role anon; set request.jwt.sub = ''; set request.headers = '{"cf-ipcountry":"IL","x-forwarded-for":"1.2.3.4"}';
select public.track('{"id":"20000000-0000-0000-0000-000000000001","secs":5,"role":"host","lang":"he","device":"phone","os":"iOS","browser":"safari","source":"t.co","load":800,"steps":["home","setup","<b>"],"last":"setup"}');
select public.track('{"id":"20000000-0000-0000-0000-000000000001","secs":50,"role":"host","device":"desktop","room":300,"steps":["quiz","open","play","done"],"last":"game","game":{"id":"30000000-0000-0000-0000-000000000001","place":"room","mode":"classic","subject":"math","who":"kids","grade":3,"questions":10,"played":10,"players":4,"secs":30,"pct":75,"done":true}}');
select public.track('{"id":"20000000-0000-0000-0000-000000000002","secs":3,"gap":5,"device":"desktop","role":"root","error":"x is <script> null","fail":2,"steps":"no","game":{"id":"30000000-0000-0000-0000-000000000001","done":false,"players":99}}');
select public.track(x) from (values ('null'::jsonb), ('[]'), ('{}'), ('{"id":"abc"}'), ('{"id":"20000000-0000-0000-0000-000000000003","secs":"1; drop table x","load":-5,"game":7,"steps":[1,{"a":2}]}'), (jsonb_build_object('id', '20000000-0000-0000-0000-000000000004', 'x', repeat('a', 5000)))) t(x);
select public.denied('select * from public.' || t, 'permission denied%') from (values ('visits'), ('games'), ('admins')) x(t);
select public.denied($q$insert into public.visits (id) values (gen_random_uuid())$q$, 'permission denied%'); select public.denied($q$select public.stats(7)$q$, 'permission denied%'); select public.denied($q$select public.stats_accounts()$q$, 'permission denied%');
reset role; set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
select public.denied($q$select public.stats(7)$q$, 'not_admin'); select public.denied($q$select public.stats_accounts()$q$, 'not_admin'); select public.denied($q$insert into public.admins values (auth.uid())$q$, 'permission denied%'); select public.denied($q$select * from public.visits$q$, 'permission denied%');
reset role;
do $$ declare v public.visits; g public.games; begin
  assert (select count(*) from public.visits) = 3, 'ביקור לא תקין נשמר'; select * into v from public.visits where id = '20000000-0000-0000-0000-000000000001';
  assert v.country = 'IL' and v.device = 'phone' and v.role = 'host' and v.load_ms = 800 and v.room_ms = 300 and v.last = 'game' and v.steps @> '{home,setup,done}' and not '<b>' = any (v.steps); assert v.secs <= 61;
  assert not exists (select 1 from public.visits x where x::text like '%1.2.3.4%'), 'כתובת IP נשמרה'; assert (select role || error from public.visits where id = '20000000-0000-0000-0000-000000000002') = 'visitorx is script null';
  select * into g from public.games; assert g.players = 4 and g.done and g.subject = 'math' and g.pct = 75, 'ביקור אחר שינה משחק';
end $$;
insert into public.admins values ('00000000-0000-0000-0000-00000000000a');
insert into auth.users (id, email, created_at, last_sign_in_at) values
  ('00000000-0000-0000-0000-00000000000c', 'first@example.com', now() - interval '2 days', now() - interval '1 day'),
  ('00000000-0000-0000-0000-00000000000d', 'second@example.com', now() - interval '1 day', null);
set role authenticated;
do $$ declare r jsonb := public.stats_accounts(0, 1); q jsonb := public.stats_accounts(1, 1); begin
  assert r->>'total' = '2' and jsonb_array_length(r->'rows') = 1, r::text;
  assert r->'rows'->0->>'email' = 'second@example.com' and r->'rows'->0->>'last_sign_in_at' is null, r::text;
  assert q->'rows'->0->>'email' = 'first@example.com' and q->'rows'->0->>'last_sign_in_at' is not null, q::text;
  assert jsonb_array_length(public.stats_accounts(5, 1)->'rows') = 0;
  assert public.stats_accounts(-5, 500)->>'total' = '2';
end $$;
do $$ declare r jsonb := public.stats(7); begin
  assert (r->'cur'->>'visits')::int = 3 and (r->'cur'->>'people')::int = 2 and (r->'cur'->>'games')::int = 1 and (r->'cur'->>'players')::int = 4 and (r->'prev'->>'visits')::int = 0, r::text; assert jsonb_array_length(r->'line') = 7;
  assert r->'funnel' = '[3,1,1,1,1,1]', r->>'funnel'; assert r->'by'->'country' = '[["IL",3]]', r->'by'->>'country'; assert (r->'speed'->'load'->>'p50')::int = 800; assert r->'join' = '{"ok":0,"fail":1}';
  assert (public.stats(7, 'US')->'cur'->>'visits')::int = 0; assert (public.stats(1, null, 'phone')->'cur'->>'visits')::int = 1; assert jsonb_array_length(public.stats(365)->'line') = 365; assert public.stats(1)->>'unit' = 'hour';
end $$;
select public.track('{"id":"20000000-0000-0000-0000-000000000001","game":{"id":"30000000-0000-0000-0000-000000000002"}}');
select public.track('{"id":"20000000-0000-0000-0000-000000000005"}');
reset role;
do $$ begin
  assert (select excluded from public.visits where id = '20000000-0000-0000-0000-000000000001');
  assert not exists (select 1 from public.visits where id = '20000000-0000-0000-0000-000000000005');
end $$;
set role authenticated;
do $$ declare r jsonb := public.stats(7); begin
  assert (r->'cur'->>'visits')::int = 2 and (r->'cur'->>'games')::int = 0 and (r->'total'->>'visits')::int = 2 and (r->'total'->>'users')::int = 2, r::text;
end $$;
reset role; set request.jwt.sub = ''; insert into public.visits (id, gap_m, device) select gen_random_uuid(), 60, 'phone' from generate_series(1, 300); set role anon; select public.track('{"id":"20000000-0000-0000-0000-000000000009"}'); reset role;
do $$ begin assert not exists (select 1 from public.visits where id = '20000000-0000-0000-0000-000000000009'), 'אין הגנה מהצפה'; end $$;
update public.visits set at = now() - interval '2 hours';
do $$ declare n int; begin -- הצפה של משחקים: עד 20 לביקור ו-100 בדקה
  for i in 1..30 loop perform public.track(jsonb_build_object('id', '20000000-0000-0000-0000-000000000001', 'game', jsonb_build_object('id', gen_random_uuid()))); end loop; select count(*) into n from public.games where visit = '20000000-0000-0000-0000-000000000001'; assert n = 20, n::text;
  for v in 1..12 loop for i in 1..15 loop perform public.track(jsonb_build_object('id', '40000000-0000-0000-0000-0000000000' || lpad(v::text, 2, '0'), 'game', jsonb_build_object('id', gen_random_uuid()))); end loop; end loop; select count(*) into n from public.games where at > now() - interval '1 minute'; assert n <= 101, n::text;
end $$;
-- משחק אחרי חצות בביקור שהתחיל אתמול נספר היום
truncate public.visits cascade; insert into public.visits (id, at, device) values ('50000000-0000-0000-0000-000000000001', (date_trunc('day', now() at time zone 'Asia/Jerusalem') - interval '1 minute') at time zone 'Asia/Jerusalem', 'phone'); insert into public.games (id, visit) values (gen_random_uuid(), '50000000-0000-0000-0000-000000000001');
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a'; do $$ begin assert (public.stats(1)->'cur'->>'games')::int = 1 and (public.stats(1)->'cur'->>'visits')::int = 0; assert (public.stats(1, null, 'desktop')->'cur'->>'games')::int = 0; end $$; reset role;
-- שנה של שימוש צריכה להיפתח מהר, ומי שנכנס רק אתמול בלילה וגם היום נספר היום
truncate public.visits cascade; insert into public.visits (id, at, seen, gap_m, secs, role, country, device, load_ms, steps, last) select gen_random_uuid(), now() - random() * interval '360 days', now(), (random() * 9000)::int, 60, 'host', 'IL', 'phone', 900, '{home,setup}', 'setup' from generate_series(1, 60000);
insert into public.games (id, visit, at, players) select gen_random_uuid(), id, at, 3 from public.visits limit 20000; set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
do $$ declare t timestamptz := clock_timestamp(); r jsonb := public.stats(365); begin assert clock_timestamp() - t < interval '5 seconds', (clock_timestamp() - t)::text; assert (select sum((x->>'visits')::int) from jsonb_array_elements(r->'line') x) = (r->'cur'->>'visits')::int; end $$; reset role;
select 'permissions ok';
