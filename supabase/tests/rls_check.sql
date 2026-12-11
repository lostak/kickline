-- RLS checks against a plain Postgres (see README): expected counts are 1 (friend), 0 (stranger), 1 (by invite), 0 (stranger friendships).
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into profiles (id, skater_name) values ('00000000-0000-0000-0000-00000000000a', 'alice');
set request.uid = '00000000-0000-0000-0000-00000000000b';
insert into profiles (id, skater_name) values ('00000000-0000-0000-0000-00000000000b', 'bob');
set request.uid = '00000000-0000-0000-0000-00000000000c';
insert into profiles (id, skater_name) values ('00000000-0000-0000-0000-00000000000c', 'cat');
-- alice: private session, bob friends with alice
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into sessions (park_key, park_name, lat, lon, host, visibility, invite_code) values ('way/1', 'P', 1, 2, '00000000-0000-0000-0000-00000000000a', 'private', 'ABC234');
insert into friendships (requester, addressee) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
set request.uid = '00000000-0000-0000-0000-00000000000b';
update friendships set status = 'accepted' where requester = '00000000-0000-0000-0000-00000000000a';
select 'bob sees private (friend)', count(*) from sessions;
set request.uid = '00000000-0000-0000-0000-00000000000c';
select 'cat sees private (stranger)', count(*) from sessions;
select 'cat finds by invite', count(*) from session_by_invite('abc234');
select 'cat sees friendships', count(*) from friendships;
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000c';
update profiles set skater_name = 'hacked' where skater_name = 'alice';
select 'alice still alice', skater_name from profiles where id = '00000000-0000-0000-0000-00000000000a';
select submit_score('way/1', 5000, 1200, 12);
select 'cat score', count(*) from scores;
