-- Substitua o e-mail dentro das aspas pelo e-mail da conta já cadastrada.
update public.profiles as profile
set role = 'teacher'
from auth.users as account
where account.id = profile.id
  and lower(btrim(account.email)) = lower(btrim('professor@escola.edu.br'))
returning profile.id, profile.full_name, account.email, profile.role;

-- Se o resultado mostrar 0 linhas, confira o e-mail e confirme que a conta já foi cadastrada.
