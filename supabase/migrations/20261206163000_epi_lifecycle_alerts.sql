alter table public.epis_catalogo
  add column if not exists vida_util_dias integer;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conrelid = 'public.epis_catalogo'::regclass
       and conname = 'epis_catalogo_vida_util_dias_check'
  ) then
    alter table public.epis_catalogo
      add constraint epis_catalogo_vida_util_dias_check
      check (vida_util_dias is null or vida_util_dias between 1 and 36500);
  end if;
end;
$$;

alter table public.configuracoes_empresa
  add column if not exists dias_aviso_troca integer not null default 3;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conrelid = 'public.configuracoes_empresa'::regclass
       and conname = 'configuracoes_empresa_dias_aviso_troca_check'
  ) then
    alter table public.configuracoes_empresa
      add constraint configuracoes_empresa_dias_aviso_troca_check
      check (dias_aviso_troca between 0 and 365);
  end if;
end;
$$;

create table if not exists public.avisos_troca_epi (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null,
  entrega_id uuid not null,
  epi_id uuid not null,
  funcionario_id uuid not null,
  quantidade integer not null check (quantidade > 0),
  vida_util_dias integer not null check (vida_util_dias between 1 and 36500),
  data_entrega date not null,
  data_troca date not null,
  email_enviado_em timestamptz,
  whatsapp_enviado_em timestamptz,
  email_erro text,
  whatsapp_erro text,
  encerrado_em timestamptz,
  created_at timestamptz not null default now(),
  unique (entrega_id, epi_id),
  foreign key (entrega_id, empresa_id)
    references public.entregas_digitais (id, empresa_id),
  foreign key (epi_id, empresa_id)
    references public.epis_catalogo (id, empresa_id),
  foreign key (funcionario_id, empresa_id)
    references public.funcionarios (id, empresa_id),
  check (data_troca > data_entrega)
);

create index if not exists avisos_troca_epi_pendentes_idx
  on public.avisos_troca_epi (data_troca)
  where encerrado_em is null;

alter table public.avisos_troca_epi enable row level security;
revoke all on public.avisos_troca_epi from public, anon, authenticated;
grant select, update on public.avisos_troca_epi to service_role;

create or replace function public.registrar_entrada_estoque(
  p_epi_id uuid,
  p_quantidade integer,
  p_data date default current_date,
  p_fornecedor text default null,
  p_documento text default null,
  p_observacoes text default null,
  p_vida_util_dias integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfis%rowtype;
  v_resultado jsonb;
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

  if p_vida_util_dias is not null
     and p_vida_util_dias not between 1 and 36500 then
    raise exception 'A vida útil deve estar entre 1 e 36500 dias';
  end if;

  v_resultado := public.registrar_movimentacao_estoque(
    p_epi_id,
    'entrada',
    p_quantidade,
    p_data,
    p_fornecedor,
    p_documento,
    p_observacoes
  );

  update public.epis_catalogo
     set vida_util_dias = p_vida_util_dias,
         updated_at = now()
   where id = p_epi_id
     and empresa_id = v_perfil.empresa_id;

  if not found then
    raise exception 'EPI não encontrado nesta empresa';
  end if;

  return v_resultado;
end;
$$;

revoke all on function public.registrar_entrada_estoque(
  uuid, integer, date, text, text, text, integer
) from public, anon;
grant execute on function public.registrar_entrada_estoque(
  uuid, integer, date, text, text, text, integer
) to authenticated;

create or replace function public.preparar_itens_entrega_com_validade()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_itens jsonb := '[]'::jsonb;
  v_epi_id uuid;
  v_vida_util_dias integer;
begin
  for v_item in
    select elemento.value
      from jsonb_array_elements(new.itens) as elemento(value)
  loop
    v_epi_id := null;
    v_vida_util_dias := null;

    if coalesce(v_item->>'epi_id', '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      v_epi_id := (v_item->>'epi_id')::uuid;
      select vida_util_dias
        into v_vida_util_dias
        from public.epis_catalogo
       where id = v_epi_id
         and empresa_id = new.empresa_id;
    end if;

    v_itens := v_itens || jsonb_build_array(
      jsonb_strip_nulls(
        v_item || jsonb_build_object(
          'vida_util_dias', v_vida_util_dias,
          'data_troca', case
            when v_vida_util_dias is null then null
            else to_char(new.data_entrega + v_vida_util_dias, 'YYYY-MM-DD')
          end
        )
      )
    );
  end loop;

  new.itens := v_itens;
  return new;
end;
$$;

drop trigger if exists entregas_preparar_itens_validade
  on public.entregas_digitais;
create trigger entregas_preparar_itens_validade
  before insert on public.entregas_digitais
  for each row
  execute function public.preparar_itens_entrega_com_validade();

revoke all on function public.preparar_itens_entrega_com_validade()
  from public, anon, authenticated;

create or replace function public.gerar_aviso_troca_epi_entrega_confirmada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_epi_id uuid;
  v_funcionario_id uuid;
  v_vida_util_dias integer;
  v_data_troca date;
  v_quantidade integer;
begin
  if new.status <> 'Confirmada'
     or old.status = 'Confirmada'
     or coalesce(new.funcionario->>'id', '') !~
       '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return new;
  end if;

  v_funcionario_id := (new.funcionario->>'id')::uuid;

  for v_item in
    select elemento.value
      from jsonb_array_elements(new.itens) as elemento(value)
  loop
    if coalesce(v_item->>'epi_id', '') !~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      continue;
    end if;

    v_epi_id := (v_item->>'epi_id')::uuid;
    v_vida_util_dias := nullif(v_item->>'vida_util_dias', '')::integer;
    v_data_troca := nullif(v_item->>'data_troca', '')::date;
    v_quantidade := nullif(v_item->>'quantidade', '')::integer;

    if v_vida_util_dias is null or v_vida_util_dias < 1
       or v_quantidade is null or v_quantidade < 1 then
      continue;
    end if;

    v_data_troca := coalesce(
      v_data_troca,
      new.data_entrega + v_vida_util_dias
    );

    update public.avisos_troca_epi
       set encerrado_em = now()
     where empresa_id = new.empresa_id
       and funcionario_id = v_funcionario_id
       and epi_id = v_epi_id
       and encerrado_em is null;

    insert into public.avisos_troca_epi (
      empresa_id,
      entrega_id,
      epi_id,
      funcionario_id,
      quantidade,
      vida_util_dias,
      data_entrega,
      data_troca
    )
    values (
      new.empresa_id,
      new.id,
      v_epi_id,
      v_funcionario_id,
      v_quantidade,
      v_vida_util_dias,
      new.data_entrega,
      v_data_troca
    )
    on conflict (entrega_id, epi_id) do nothing;
  end loop;

  return new;
end;
$$;

drop trigger if exists entrega_confirmada_gerar_aviso_troca_epi
  on public.entregas_digitais;
create trigger entrega_confirmada_gerar_aviso_troca_epi
  after update of status on public.entregas_digitais
  for each row
  execute function public.gerar_aviso_troca_epi_entrega_confirmada();

revoke all on function public.gerar_aviso_troca_epi_entrega_confirmada()
  from public, anon, authenticated;

create or replace function public.listar_alertas_troca_epi_pendentes()
returns table (
  alert_id uuid,
  nome_empresa text,
  email_admin text,
  telefone_admin text,
  funcionario_nome text,
  epi_nome text,
  epi_ca text,
  quantidade integer,
  data_troca date,
  vida_util_dias integer,
  email_enviado_em timestamptz,
  whatsapp_enviado_em timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id,
         c.nome_empresa,
         c.email,
         c.telefone,
         f.nome,
         e.nome,
         e.ca,
         a.quantidade,
         a.data_troca,
         a.vida_util_dias,
         a.email_enviado_em,
         a.whatsapp_enviado_em
    from public.avisos_troca_epi a
    left join public.configuracoes_empresa c
      on c.empresa_id = a.empresa_id
    join public.funcionarios f
      on f.id = a.funcionario_id
     and f.empresa_id = a.empresa_id
    join public.epis_catalogo e
      on e.id = a.epi_id
     and e.empresa_id = a.empresa_id
   where a.encerrado_em is null
     and a.data_troca - coalesce(c.dias_aviso_troca, 3) <= current_date
     and (
       a.email_enviado_em is null
       or a.whatsapp_enviado_em is null
     )
   order by a.data_troca, f.nome, e.nome;
$$;

revoke all on function public.listar_alertas_troca_epi_pendentes()
  from public, anon, authenticated;
grant execute on function public.listar_alertas_troca_epi_pendentes()
  to service_role;

notify pgrst, 'reload schema';
