-- Answering a friend request: the one who was asked says yes or no, and that is all an answer can change.
-- The game only ever writes the status here, so older copies of it carry on as before. Safe to run twice.
drop policy if exists "answer a request" on public.friendships;
create policy "answer a request" on public.friendships for update
  using (auth.uid() = addressee)
  with check (auth.uid() = addressee and status in ('accepted', 'blocked'));
revoke update on public.friendships from public, anon, authenticated;
grant update (status) on public.friendships to authenticated;
