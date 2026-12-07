create table if not exists public.entregas_digitais (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  empresa_id uuid not null,
  funcionario jsonb not null,
  itens jsonb not null,
  data_entrega date not null,
  motivo text not null,
  observacoes text,
  status text not null default 'Pendente'
    check (status in ('Pendente', 'Confirmada')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  signed_at timestamptz,
  assinatura_data text,
  check (jsonb_typeof(funcionario) = 'object'),
  check (jsonb_typeof(itens) = 'array')
);

alter table public.entregas_digitais enable row level security;
revoke all on public.entregas_digitais from anon, authenticated;

create or replace function public.criar_entrega_pendente(
  p_funcionario jsonb,
  p_itens jsonb,
  p_data_entrega date,
  p_motivo text,
  p_observacoes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfis%rowtype;
  v_id uuid;
  v_token uuid;
begin
  select *
    into v_perfil
    from public.perfis
   where id = auth.uid();

  if auth.uid() is null
     or v_perfil.empresa_id is null
     or v_perfil.papel is null
     or v_perfil.papel not in ('admin', 'operador') then
    raise exception 'Usuário sem permissão para registrar entregas';
  end if;

  if jsonb_typeof(p_funcionario) is distinct from 'object'
     or coalesce(trim(p_funcionario->>'nome'), '') = '' then
    raise exception 'Dados da entrega inválidos';
  end if;

  if jsonb_typeof(p_itens) is distinct from 'array'
     or p_itens = '[]'::jsonb then
    raise exception 'A entrega precisa ter ao menos um EPI';
  end if;

  if exists (
    select 1
      from jsonb_array_elements(p_itens) as elementos(item)
     where coalesce(item->>'nome', '') = ''
        or coalesce(item->>'ca', '') = ''
        or coalesce(item->>'quantidade', '') !~ '^[1-9][0-9]*$'
  ) then
    raise exception 'Os itens da entrega são inválidos';
  end if;

  if p_data_entrega is null
     or coalesce(trim(p_motivo), '') = '' then
    raise exception 'Data e motivo da entrega são obrigatórios';
  end if;

  insert into public.entregas_digitais (
    empresa_id,
    funcionario,
    itens,
    data_entrega,
    motivo,
    observacoes,
    created_by
  )
  values (
    v_perfil.empresa_id,
    p_funcionario,
    p_itens,
    p_data_entrega,
    trim(p_motivo),
    nullif(trim(p_observacoes), ''),
    auth.uid()
  )
  returning id, token into v_id, v_token;

  return jsonb_build_object('id', v_id, 'token', v_token);
end;
$$;

create or replace function public.listar_entregas_empresa()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_papel text;
  v_entregas jsonb;
begin
  select empresa_id, papel
    into v_empresa_id, v_papel
    from public.perfis
   where id = auth.uid();

  if auth.uid() is null
     or v_empresa_id is null
     or v_papel is null
     or v_papel not in ('admin', 'operador') then
    raise exception 'Usuário sem permissão para consultar entregas';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'token', token,
        'funcionario', funcionario,
        'itens', itens,
        'data_entrega', data_entrega,
        'motivo', motivo,
        'observacoes', observacoes,
        'status', status,
        'created_at', created_at,
        'signed_at', signed_at,
        'assinatura_data', assinatura_data
      )
      order by created_at desc
    ),
    '[]'::jsonb
  )
    into v_entregas
    from public.entregas_digitais
   where empresa_id = v_empresa_id;

  return v_entregas;
end;
$$;

create or replace function public.obter_entrega_por_token(p_token uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', id,
    'funcionario', funcionario,
    'itens', itens,
    'data_entrega', data_entrega,
    'motivo', motivo,
    'observacoes', observacoes,
    'status', status,
    'created_at', created_at,
    'signed_at', signed_at,
    'assinatura_data', assinatura_data
  )
  from public.entregas_digitais
  where token = p_token;
$$;

create or replace function public.confirmar_entrega_por_token(
  p_token uuid,
  p_assinatura text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_assinatura is null
     or length(p_assinatura) > 1000000
     or p_assinatura !~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$' then
    raise exception 'Assinatura inválida';
  end if;

  update public.entregas_digitais
     set status = 'Confirmada',
         assinatura_data = p_assinatura,
         signed_at = now()
   where token = p_token
     and status = 'Pendente';

  return found;
end;
$$;

revoke all on function public.criar_entrega_pendente(jsonb, jsonb, date, text, text) from public;
revoke all on function public.listar_entregas_empresa() from public;
revoke all on function public.obter_entrega_por_token(uuid) from public;
revoke all on function public.confirmar_entrega_por_token(uuid, text) from public;

grant execute on function public.criar_entrega_pendente(jsonb, jsonb, date, text, text) to authenticated;
grant execute on function public.listar_entregas_empresa() to authenticated;
grant execute on function public.obter_entrega_por_token(uuid) to anon, authenticated;
grant execute on function public.confirmar_entrega_por_token(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
