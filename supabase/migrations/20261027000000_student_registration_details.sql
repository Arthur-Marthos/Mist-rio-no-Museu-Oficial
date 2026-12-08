alter table public.profiles add column if not exists call_number integer;
alter table public.profiles add column if not exists grade text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_student_school_details_required'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_student_school_details_required
      check (
        role = 'teacher'
        or (call_number is not null and grade is not null and length(trim(grade)) > 0)
      ) not valid;
  end if;
end;
$$;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, call_number, grade)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Usuário'),
    case when new.raw_user_meta_data ->> 'role' = 'teacher' then 'teacher' else 'student' end,
    case when new.raw_user_meta_data ->> 'role' = 'teacher' then null else nullif(new.raw_user_meta_data ->> 'call_number', '')::integer end,
    case when new.raw_user_meta_data ->> 'role' = 'teacher' then null else nullif(trim(new.raw_user_meta_data ->> 'grade'), '') end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
