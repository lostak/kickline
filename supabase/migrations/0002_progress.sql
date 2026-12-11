-- Progress: XP, stats, achievements and equipped gear, one row per account.
-- The client merges device and account copies (max of counters, union of sets), so a plain
-- upsert of the merged blob is safe. Size-capped so the column can't be abused as storage.
create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 32768),
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
create policy "own progress read" on public.progress for select using (auth.uid() = user_id);
create policy "own progress insert" on public.progress for insert with check (auth.uid() = user_id);
create policy "own progress update" on public.progress for update using (auth.uid() = user_id);

-- a public, read-only view of levels for friend lists and leaderboards
create view public.levels with (security_invoker = false) as
  select p.user_id, coalesce((p.data->>'xp')::bigint, 0) as xp, jsonb_array_length(coalesce(p.data->'done', '[]'::jsonb)) as achievements
  from public.progress p;
grant select on public.levels to anon, authenticated;
