-- Friend request checks against a plain Postgres (run from the repo root, like card_check.sql):
-- psql -v ON_ERROR_STOP=1 -f supabase/tests/friends_check.sql on an empty database. Stops at the first thing that is not as it should be.
create role anon nologin; grant usage on schema public to anon;
\i supabase/tests/00_local_auth_shim.sql
-- (Supabase gives both roles everything on new tables and leaves the rest to the policies)
alter default privileges in schema public grant all on tables to anon, authenticated;
\i supabase/migrations/0001_init.sql
\i supabase/migrations/0002_progress.sql
\i supabase/migrations/0003_skater_card.sql
\i supabase/migrations/0004_answer_request.sql
\i supabase/migrations/0004_answer_request.sql
insert into auth.users select ('00000000-0000-0000-0000-00000000000' || c)::uuid from unnest(array['a', 'b', 'c', 'd']) c;
insert into profiles (id, skater_name) select id, 'skater-' || right(id::text, 1) from auth.users;

set role authenticated;
-- c asks b and d, b says yes, d says no: what the game sends (src/net/online.js addFriend, answerFriend)
set request.uid = '00000000-0000-0000-0000-00000000000c';
insert into friendships (requester, addressee) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');
set request.uid = '00000000-0000-0000-0000-00000000000b';
update friendships set status = 'accepted' where requester = '00000000-0000-0000-0000-00000000000c' and addressee = auth.uid();
set request.uid = '00000000-0000-0000-0000-00000000000d';
update friendships set status = 'blocked' where requester = '00000000-0000-0000-0000-00000000000c' and addressee = auth.uid();
do $$ begin
  if not are_friends('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c') then raise exception 'a yes did not count'; end if;
  if are_friends('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000c') then raise exception 'a no counted as a yes'; end if;
end $$;

-- the status is the only column an answer may touch
do $$ declare col text; begin
  foreach col in array array['requester', 'addressee', 'created_at'] loop
    if has_column_privilege('authenticated', 'public.friendships', col, 'update') then raise exception '% can be changed', col; end if;
  end loop;
  if not has_column_privilege('authenticated', 'public.friendships', 'status', 'update') then raise exception 'the status can not be changed'; end if;
  if has_any_column_privilege('anon', 'public.friendships', 'update') then raise exception 'signed out riders can change requests'; end if;
end $$;

-- the one who asked can not answer for the other, and nobody can put a request back to pending
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into friendships (requester, addressee) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
do $$ declare n int; begin
  update friendships set status = 'accepted' where addressee = '00000000-0000-0000-0000-00000000000b'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'answered for somebody else'; end if;
end $$;
set request.uid = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  update friendships set status = 'pending' where requester = '00000000-0000-0000-0000-00000000000c'; raise exception 'back to pending';
exception when insufficient_privilege then null; end $$;

-- either side can still end it
delete from friendships where requester = '00000000-0000-0000-0000-00000000000c';
do $$ begin if are_friends('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c') then raise exception 'still friends'; end if; end $$;
reset role;
select 'friend requests: ok';
