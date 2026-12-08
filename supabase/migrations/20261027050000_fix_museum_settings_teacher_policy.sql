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
