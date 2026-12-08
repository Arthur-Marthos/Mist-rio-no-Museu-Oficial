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
