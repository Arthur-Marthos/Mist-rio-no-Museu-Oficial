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
grant usage on schema public to authenticated;

create table if not exists public.museum_settings (
  id text primary key check (id = 'default'),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.museum_settings enable row level security;

drop policy if exists "authenticated users can read museum settings" on public.museum_settings;
create policy "authenticated users can read museum settings"
on public.museum_settings
for select to authenticated
using (true);

drop policy if exists "teachers manage museum settings" on public.museum_settings;
create policy "teachers manage museum settings"
on public.museum_settings
for all to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'teacher'
))
with check (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'teacher'
));

grant select, insert, update on public.museum_settings to authenticated;
notify pgrst, 'reload schema';
