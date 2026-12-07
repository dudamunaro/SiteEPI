alter table public.perfis
  add column if not exists nome_usuario text;

create unique index if not exists perfis_nome_usuario_unico
  on public.perfis (lower(btrim(nome_usuario)))
  where nome_usuario is not null;

create or replace function public.definir_nome_usuario(p_nome_usuario text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome_usuario text := lower(btrim(p_nome_usuario));
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  if v_nome_usuario is null
     or length(v_nome_usuario) not between 3 and 32
     or v_nome_usuario !~ '^[a-z0-9][a-z0-9._-]*$' then
    raise exception 'Use de 3 a 32 caracteres: letras sem acento, números, ponto, hífen ou sublinhado.';
  end if;

  update public.perfis
     set nome_usuario = v_nome_usuario
   where id = auth.uid();

  if not found then
    raise exception 'Não há perfil vinculado a esta conta.';
  end if;
exception
  when unique_violation then
    raise exception 'Esse nome de usuário já está em uso.';
end;
$$;

revoke all on function public.definir_nome_usuario(text) from public, anon;
grant execute on function public.definir_nome_usuario(text) to authenticated;

create or replace function public.resolver_email_login_nome(p_nome_usuario text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
    from auth.users as u
    join public.perfis as p on p.id = u.id
   where p.nome_usuario is not null
     and lower(btrim(p.nome_usuario)) = lower(btrim(p_nome_usuario))
     and u.email is not null
   limit 1;
$$;

revoke all on function public.resolver_email_login_nome(text)
  from public, anon, authenticated;
grant execute on function public.resolver_email_login_nome(text)
  to service_role;
