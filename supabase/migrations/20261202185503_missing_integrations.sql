create table if not exists public.epis_catalogo (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  nome text not null check (length(btrim(nome)) > 0),
  categoria text not null default 'Geral',
  ca text,
  descricao text,
  unidade text not null default 'unidade',
  estoque_minimo integer not null default 0 check (estoque_minimo >= 0),
  ativo boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, empresa_id)
);

create unique index if not exists funcionarios_id_empresa_unique
  on public.funcionarios (id, empresa_id);

create unique index if not exists entregas_digitais_id_empresa_unique
  on public.entregas_digitais (id, empresa_id);

create table if not exists public.estoque_epis (
  epi_id uuid not null,
  empresa_id uuid not null,
  quantidade integer not null default 0 check (quantidade >= 0),
  updated_at timestamptz not null default now(),
  primary key (epi_id, empresa_id),
  foreign key (epi_id, empresa_id)
    references public.epis_catalogo (id, empresa_id)
);

create table if not exists public.movimentacoes_estoque (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  epi_id uuid not null,
  tipo text not null check (tipo in ('entrada', 'saida')),
  quantidade integer not null check (quantidade > 0),
  saldo_apos integer not null check (saldo_apos >= 0),
  data_movimentacao date not null default current_date,
  fornecedor text,
  documento text,
  observacoes text,
  entrega_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (epi_id, empresa_id)
    references public.epis_catalogo (id, empresa_id),
  foreign key (entrega_id, empresa_id)
    references public.entregas_digitais (id, empresa_id)
);

create table if not exists public.inspecoes_epi (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  epi_id uuid not null,
  data_inspecao date not null default current_date,
  resultado text not null
    check (resultado in ('aprovado', 'reprovado', 'manutencao')),
  observacoes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (epi_id, empresa_id)
    references public.epis_catalogo (id, empresa_id)
);

create table if not exists public.treinamentos_funcionarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  funcionario_id uuid not null,
  nome_curso text not null check (length(btrim(nome_curso)) > 0),
  data_realizacao date not null,
  data_validade date,
  instrutor text,
  entidade text,
  certificado_url text,
  observacoes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (data_validade is null or data_validade >= data_realizacao),
  foreign key (funcionario_id, empresa_id)
    references public.funcionarios (id, empresa_id)
);

create table if not exists public.configuracoes_empresa (
  empresa_id uuid primary key,
  nome_empresa text,
  cnpj text,
  contato text,
  telefone text,
  email text,
  endereco text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create index if not exists epis_catalogo_empresa_ativo_nome_idx
  on public.epis_catalogo (empresa_id, ativo, nome);

create index if not exists movimentacoes_estoque_empresa_data_idx
  on public.movimentacoes_estoque (empresa_id, data_movimentacao desc);

create index if not exists inspecoes_epi_empresa_data_idx
  on public.inspecoes_epi (empresa_id, data_inspecao desc);

create index if not exists treinamentos_empresa_funcionario_idx
  on public.treinamentos_funcionarios (empresa_id, funcionario_id);

create or replace function public.usuario_pode_gerir_empresa(p_empresa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.perfis p
     where p.id = auth.uid()
       and p.empresa_id = p_empresa_id
       and p.papel in ('admin', 'operador')
  );
$$;

revoke all on function public.usuario_pode_gerir_empresa(uuid) from public, anon, authenticated;
grant execute on function public.usuario_pode_gerir_empresa(uuid) to authenticated;

create or replace function public.inicializar_estoque_epi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.estoque_epis (epi_id, empresa_id, quantidade)
  values (new.id, new.empresa_id, 0)
  on conflict (epi_id, empresa_id) do nothing;
  return new;
end;
$$;

drop trigger if exists epis_catalogo_inicializar_estoque on public.epis_catalogo;
create trigger epis_catalogo_inicializar_estoque
  after insert on public.epis_catalogo
  for each row execute function public.inicializar_estoque_epi();

revoke all on function public.inicializar_estoque_epi() from public, anon, authenticated;

create or replace function public.aplicar_movimentacao_estoque(
  p_empresa_id uuid,
  p_epi_id uuid,
  p_tipo text,
  p_quantidade integer,
  p_data date,
  p_fornecedor text,
  p_documento text,
  p_observacoes text,
  p_entrega_id uuid,
  p_created_by uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_saldo integer;
  v_novo_saldo integer;
  v_movimentacao_id uuid;
begin
  if p_tipo is null
     or p_tipo not in ('entrada', 'saida')
     or p_quantidade is null
     or p_quantidade < 1 then
    raise exception 'Tipo ou quantidade da movimentação inválidos';
  end if;

  insert into public.estoque_epis (epi_id, empresa_id, quantidade)
  select id, empresa_id, 0
    from public.epis_catalogo
   where id = p_epi_id
     and empresa_id = p_empresa_id
  on conflict (epi_id, empresa_id) do nothing;

  select quantidade
    into v_saldo
    from public.estoque_epis
   where epi_id = p_epi_id
     and empresa_id = p_empresa_id
   for update;

  if not found then
    raise exception 'EPI não encontrado nesta empresa';
  end if;

  if p_tipo = 'saida' and v_saldo < p_quantidade then
    raise exception 'Estoque insuficiente. Disponível: %, solicitado: %',
      v_saldo, p_quantidade;
  end if;

  v_novo_saldo := case
    when p_tipo = 'entrada' then v_saldo + p_quantidade
    else v_saldo - p_quantidade
  end;

  update public.estoque_epis
     set quantidade = v_novo_saldo,
         updated_at = now()
   where epi_id = p_epi_id
     and empresa_id = p_empresa_id;

  insert into public.movimentacoes_estoque (
    empresa_id,
    epi_id,
    tipo,
    quantidade,
    saldo_apos,
    data_movimentacao,
    fornecedor,
    documento,
    observacoes,
    entrega_id,
    created_by
  )
  values (
    p_empresa_id,
    p_epi_id,
    p_tipo,
    p_quantidade,
    v_novo_saldo,
    coalesce(p_data, current_date),
    nullif(btrim(p_fornecedor), ''),
    nullif(btrim(p_documento), ''),
    nullif(btrim(p_observacoes), ''),
    p_entrega_id,
    p_created_by
  )
  returning id into v_movimentacao_id;

  return jsonb_build_object(
    'id', v_movimentacao_id,
    'saldo', v_novo_saldo
  );
end;
$$;

revoke all on function public.aplicar_movimentacao_estoque(
  uuid, uuid, text, integer, date, text, text, text, uuid, uuid
) from public, anon, authenticated;

create or replace function public.registrar_movimentacao_estoque(
  p_epi_id uuid,
  p_tipo text,
  p_quantidade integer,
  p_data date default current_date,
  p_fornecedor text default null,
  p_documento text default null,
  p_observacoes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfis%rowtype;
begin
  select *
    into v_perfil
    from public.perfis
   where id = auth.uid();

  if auth.uid() is null
     or v_perfil.empresa_id is null
     or v_perfil.papel is null
     or v_perfil.papel not in ('admin', 'operador') then
    raise exception 'Usuário sem permissão para movimentar o estoque';
  end if;

  if p_tipo is distinct from 'entrada' then
    raise exception 'As saídas de estoque são registradas pelas entregas confirmadas';
  end if;

  return public.aplicar_movimentacao_estoque(
    v_perfil.empresa_id,
    p_epi_id,
    p_tipo,
    p_quantidade,
    p_data,
    p_fornecedor,
    p_documento,
    p_observacoes,
    null,
    auth.uid()
  );
end;
$$;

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
  v_funcionario public.funcionarios%rowtype;
  v_id uuid;
  v_token uuid;
  v_itens jsonb;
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

  if coalesce(p_funcionario->>'id', '') !~
    '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'Selecione um funcionário cadastrado';
  end if;

  select *
    into v_funcionario
    from public.funcionarios
   where id = (p_funcionario->>'id')::uuid
     and empresa_id = v_perfil.empresa_id
     and ativo;

  if not found then
    raise exception 'Funcionário não encontrado ou inativo nesta empresa';
  end if;

  if jsonb_typeof(p_itens) is distinct from 'array'
     or p_itens = '[]'::jsonb then
    raise exception 'A entrega precisa ter ao menos um EPI';
  end if;

  if exists (
    select 1
      from jsonb_array_elements(p_itens) as elementos(item)
     where coalesce(item->>'quantidade', '') !~ '^[1-9][0-9]*$'
        or coalesce(item->>'epi_id', '') !~
          '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  ) then
    raise exception 'Os itens da entrega são inválidos';
  end if;

  if exists (
    select 1
      from jsonb_array_elements(p_itens) as elementos(item)
      left join public.epis_catalogo e
        on e.id = (elementos.item->>'epi_id')::uuid
       and e.empresa_id = v_perfil.empresa_id
       and e.ativo
     where e.id is null
  ) then
    raise exception 'Um ou mais EPIs não estão cadastrados ou ativos nesta empresa';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', epi.id,
        'epi_id', epi.id,
        'nome', epi.nome,
        'ca', coalesce(nullif(btrim(epi.ca), ''), 'N/I'),
        'quantidade', solicitados.quantidade
      )
      order by epi.nome
    ),
    '[]'::jsonb
  )
    into v_itens
    from (
      select (elementos.item->>'epi_id')::uuid as epi_id,
             sum((elementos.item->>'quantidade')::integer)::integer as quantidade
        from jsonb_array_elements(p_itens) as elementos(item)
       group by (elementos.item->>'epi_id')::uuid
    ) solicitados
    join public.epis_catalogo epi
      on epi.id = solicitados.epi_id
     and epi.empresa_id = v_perfil.empresa_id
     and epi.ativo;

  if exists (
    select 1
      from (
        select (elementos.item->>'epi_id')::uuid as epi_id,
               sum((elementos.item->>'quantidade')::integer)::integer as quantidade
          from jsonb_array_elements(p_itens) as elementos(item)
         where nullif(elementos.item->>'epi_id', '') is not null
         group by (elementos.item->>'epi_id')::uuid
      ) solicitados
      left join public.estoque_epis estoque
        on estoque.epi_id = solicitados.epi_id
       and estoque.empresa_id = v_perfil.empresa_id
     where coalesce(estoque.quantidade, 0) < solicitados.quantidade
  ) then
    raise exception 'Saldo insuficiente para registrar esta entrega';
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
    jsonb_build_object(
      'id', v_funcionario.id,
      'nome', v_funcionario.nome,
      'matricula', v_funcionario.matricula,
      'cargo', v_funcionario.cargo,
      'setor', v_funcionario.setor
    ),
    v_itens,
    p_data_entrega,
    trim(p_motivo),
    nullif(trim(p_observacoes), ''),
    auth.uid()
  )
  returning id, token into v_id, v_token;

  return jsonb_build_object('id', v_id, 'token', v_token);
end;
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
declare
  v_entrega public.entregas_digitais%rowtype;
  v_item record;
begin
  if p_assinatura is null
     or length(p_assinatura) > 1000000
     or p_assinatura !~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$' then
    raise exception 'Assinatura inválida';
  end if;

  select *
    into v_entrega
    from public.entregas_digitais
   where token = p_token
     and status = 'Pendente'
   for update;

  if not found then
    return false;
  end if;

  for v_item in
    select (elementos.item->>'epi_id')::uuid as epi_id,
           sum((elementos.item->>'quantidade')::integer)::integer as quantidade
      from jsonb_array_elements(v_entrega.itens) as elementos(item)
     where nullif(elementos.item->>'epi_id', '') is not null
     group by (elementos.item->>'epi_id')::uuid
     order by (elementos.item->>'epi_id')::uuid
  loop
    perform public.aplicar_movimentacao_estoque(
      v_entrega.empresa_id,
      v_item.epi_id,
      'saida',
      v_item.quantidade,
      current_date,
      null,
      null,
      'Saída automática por entrega confirmada',
      v_entrega.id,
      v_entrega.created_by
    );
  end loop;

  update public.entregas_digitais
     set status = 'Confirmada',
         assinatura_data = p_assinatura,
         signed_at = now()
   where id = v_entrega.id;

  return true;
end;
$$;

revoke all on function public.registrar_movimentacao_estoque(
  uuid, text, integer, date, text, text, text
) from public, anon, authenticated;
grant execute on function public.registrar_movimentacao_estoque(
  uuid, text, integer, date, text, text, text
) to authenticated;

alter table public.epis_catalogo enable row level security;
alter table public.estoque_epis enable row level security;
alter table public.movimentacoes_estoque enable row level security;
alter table public.inspecoes_epi enable row level security;
alter table public.treinamentos_funcionarios enable row level security;
alter table public.configuracoes_empresa enable row level security;

revoke all on public.epis_catalogo,
  public.estoque_epis,
  public.movimentacoes_estoque,
  public.inspecoes_epi,
  public.treinamentos_funcionarios,
  public.configuracoes_empresa
from public, anon, authenticated;

grant select, insert, update on public.epis_catalogo to authenticated;
grant select on public.estoque_epis, public.movimentacoes_estoque to authenticated;
grant select, insert on public.inspecoes_epi to authenticated;
grant select, insert on public.treinamentos_funcionarios to authenticated;
grant select, insert, update on public.configuracoes_empresa to authenticated;

drop policy if exists epis_catalogo_empresa_select on public.epis_catalogo;
create policy epis_catalogo_empresa_select
  on public.epis_catalogo for select to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists epis_catalogo_empresa_insert on public.epis_catalogo;
create policy epis_catalogo_empresa_insert
  on public.epis_catalogo for insert to authenticated
  with check (
    public.usuario_pode_gerir_empresa(empresa_id)
    and created_by = (select auth.uid())
  );

drop policy if exists epis_catalogo_empresa_update on public.epis_catalogo;
create policy epis_catalogo_empresa_update
  on public.epis_catalogo for update to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id))
  with check (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists estoque_epis_empresa_select on public.estoque_epis;
create policy estoque_epis_empresa_select
  on public.estoque_epis for select to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists movimentacoes_estoque_empresa_select on public.movimentacoes_estoque;
create policy movimentacoes_estoque_empresa_select
  on public.movimentacoes_estoque for select to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists inspecoes_epi_empresa_select on public.inspecoes_epi;
create policy inspecoes_epi_empresa_select
  on public.inspecoes_epi for select to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists inspecoes_epi_empresa_insert on public.inspecoes_epi;
create policy inspecoes_epi_empresa_insert
  on public.inspecoes_epi for insert to authenticated
  with check (
    public.usuario_pode_gerir_empresa(empresa_id)
    and created_by = (select auth.uid())
  );

drop policy if exists treinamentos_empresa_select on public.treinamentos_funcionarios;
create policy treinamentos_empresa_select
  on public.treinamentos_funcionarios for select to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists treinamentos_empresa_insert on public.treinamentos_funcionarios;
create policy treinamentos_empresa_insert
  on public.treinamentos_funcionarios for insert to authenticated
  with check (
    public.usuario_pode_gerir_empresa(empresa_id)
    and created_by = (select auth.uid())
  );

drop policy if exists configuracoes_empresa_select on public.configuracoes_empresa;
create policy configuracoes_empresa_select
  on public.configuracoes_empresa for select to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id));

drop policy if exists configuracoes_empresa_insert on public.configuracoes_empresa;
create policy configuracoes_empresa_insert
  on public.configuracoes_empresa for insert to authenticated
  with check (
    public.usuario_pode_gerir_empresa(empresa_id)
    and updated_by = (select auth.uid())
  );

drop policy if exists configuracoes_empresa_update on public.configuracoes_empresa;
create policy configuracoes_empresa_update
  on public.configuracoes_empresa for update to authenticated
  using (public.usuario_pode_gerir_empresa(empresa_id))
  with check (
    public.usuario_pode_gerir_empresa(empresa_id)
    and updated_by = (select auth.uid())
  );

notify pgrst, 'reload schema';
