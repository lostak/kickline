-- Public profile card checks against a plain Postgres (run from the repo root, like rls_check.sql):
-- psql -f supabase/tests/card_check.sql on an empty database. Expect: alice's card with parks 3, stars 4,
-- fullParks 1; bobby's empty card; 'no such' t; 'bad name' t; 'parks leak' f.
create role anon nologin; grant usage on schema public to anon;
\i supabase/tests/00_local_auth_shim.sql
\i supabase/migrations/0001_init.sql
\i supabase/migrations/0002_progress.sql
\i supabase/migrations/0003_skater_card.sql
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into profiles (id, skater_name, board_color) values ('00000000-0000-0000-0000-00000000000a', 'alice', '#ff0000'), ('00000000-0000-0000-0000-00000000000b', 'bobby', '#00ff00');
insert into progress values ('00000000-0000-0000-0000-00000000000a', '{"xp":900,"stats":{"flips":12},"done":["flip-1"],"look":{"deck":"deck-sky"},"top":[{"v":5000,"l":"Kickflip","p":"Coleman","n":1,"t":1}],"parks":["way/1","way/2","city:x"],"stars":{"way/1":["a","b","c"],"way/2":["a"]}}');
set role anon;
select 'card alice', skater_card('alice');
select 'card bobby (no progress)', skater_card('bobby');
select 'no such', skater_card('nobody') is null;
select 'bad name', skater_card('a;drop') is null;
select 'parks leak', position('way/1' in skater_card('alice')::text) > 0;
