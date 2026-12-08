-- Store each signed-in player's complete museum investigation separately.
create table if not exists public.user_game_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_game_progress enable row level security;

create policy "users manage their own game progress"
on public.user_game_progress
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
