-- Kickline online: profiles, friends, sessions, scores. Row-level security everywhere:
-- the browser only ever has the public anon key, and these rules decide what each player can do.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  skater_name text not null unique check (skater_name ~ '^[A-Za-z0-9_-]{3,16}$'),
  board_color text not null default '#c8ff2e' check (board_color ~ '^#[0-9a-fA-F]{6}$'),
  home_park text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles are public" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id);

create type public.friend_status as enum ('pending', 'accepted', 'blocked');
create table public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status public.friend_status not null default 'pending',
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
alter table public.friendships enable row level security;
create policy "see own friendships" on public.friendships for select using (auth.uid() in (requester, addressee));
create policy "send a request" on public.friendships for insert with check (auth.uid() = requester and status = 'pending');
create policy "answer a request" on public.friendships for update using (auth.uid() = addressee) with check (status in ('accepted', 'blocked'));
create policy "unfriend" on public.friendships for delete using (auth.uid() in (requester, addressee));

create or replace function public.are_friends(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted' and ((requester = a and addressee = b) or (requester = b and addressee = a)));
$$;

create type public.session_visibility as enum ('public', 'private');
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  park_key text not null,
  park_name text not null,
  lat double precision not null,
  lon double precision not null,
  host uuid not null references public.profiles (id) on delete cascade,
  visibility public.session_visibility not null default 'public',
  invite_code text unique check (invite_code is null or invite_code ~ '^[A-Z2-9]{6}$'),
  max_players int not null default 8 check (max_players between 2 and 8),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index sessions_live on public.sessions (park_key) where ended_at is null;
alter table public.sessions enable row level security;

create table public.session_members (
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (session_id, user_id)
);
alter table public.session_members enable row level security;

-- membership check outside RLS, so policies can use it without recursing into themselves
create or replace function public.is_member(sid uuid, uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from session_members where session_id = sid and user_id = uid and left_at is null);
$$;

create policy "see public, own and friends' sessions" on public.sessions for select using (
  visibility = 'public' or host = auth.uid() or public.are_friends(host, auth.uid())
  or public.is_member(sessions.id, auth.uid())
);
create policy "host creates" on public.sessions for insert with check (host = auth.uid());
create policy "host ends" on public.sessions for update using (host = auth.uid());

create policy "members see members" on public.session_members for select using (
  public.is_member(session_members.session_id, auth.uid())
  or exists (select 1 from public.sessions s where s.id = session_members.session_id and s.visibility = 'public')
);
create policy "join yourself" on public.session_members for insert with check (user_id = auth.uid());
create policy "leave yourself" on public.session_members for update using (user_id = auth.uid());

-- Private sessions are found by invite code only through this function (no listing).
create or replace function public.session_by_invite(code text) returns setof public.sessions language sql stable security definer set search_path = public as $$
  select * from sessions where invite_code = upper(code) and ended_at is null limit 1;
$$;

create table public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  park_key text not null,
  score int not null,
  best_combo int not null default 0,
  tricks int not null default 0,
  created_at timestamptz not null default now()
);
create index scores_park on public.scores (park_key, score desc);
alter table public.scores enable row level security;
create policy "scores are public" on public.scores for select using (true);

-- Scores go in through this check: 90-second runs can't plausibly top ~400k, and one a minute per player.
create or replace function public.submit_score(p_park text, p_score int, p_combo int, p_tricks int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if p_score < 0 or p_score > 400000 or p_combo > p_score or p_tricks > 400 then raise exception 'implausible score'; end if;
  if exists (select 1 from scores where user_id = auth.uid() and created_at > now() - interval '60 seconds') then raise exception 'slow down'; end if;
  insert into scores (user_id, park_key, score, best_combo, tricks) values (auth.uid(), p_park, p_score, p_combo, p_tricks);
end $$;
