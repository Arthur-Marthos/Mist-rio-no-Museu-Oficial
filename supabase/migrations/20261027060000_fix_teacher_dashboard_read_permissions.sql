alter table public.profiles add column if not exists call_number integer;
alter table public.profiles add column if not exists grade text;

create table if not exists public.user_game_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_game_progress enable row level security;

drop policy if exists "users manage their own game progress" on public.user_game_progress;
create policy "users manage their own game progress"
on public.user_game_progress
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select on public.user_game_progress to authenticated;

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'teacher'
  );
$$;

grant execute on function public.is_teacher() to authenticated;

drop policy if exists "teachers can read student profiles" on public.profiles;
create policy "teachers can read student profiles"
on public.profiles
for select to authenticated
using (public.is_teacher() and role = 'student');

drop policy if exists "teachers can read student game progress" on public.user_game_progress;
create policy "teachers can read student game progress"
on public.user_game_progress
for select to authenticated
using (public.is_teacher());

notify pgrst, 'reload schema';
