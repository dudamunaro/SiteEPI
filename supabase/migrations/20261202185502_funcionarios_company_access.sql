grant select, insert on table public.funcionarios to authenticated;

alter table public.funcionarios enable row level security;

do $$
begin
  if not exists (
    select 1
      from pg_policies
     where schemaname = 'public'
       and tablename = 'funcionarios'
       and policyname = 'funcionarios_select_empresa_operadores'
  ) then
    create policy funcionarios_select_empresa_operadores
      on public.funcionarios
      for select
      to authenticated
      using (
        exists (
          select 1
            from public.perfis p
           where p.id = (select auth.uid())
             and p.empresa_id = funcionarios.empresa_id
             and p.papel in ('admin', 'operador')
        )
      );
  end if;

  if not exists (
    select 1
      from pg_policies
     where schemaname = 'public'
       and tablename = 'funcionarios'
       and policyname = 'funcionarios_insert_empresa_operadores'
  ) then
    create policy funcionarios_insert_empresa_operadores
      on public.funcionarios
      for insert
      to authenticated
      with check (
        exists (
          select 1
            from public.perfis p
           where p.id = (select auth.uid())
             and p.empresa_id = funcionarios.empresa_id
             and p.papel in ('admin', 'operador')
        )
      );
  end if;
end;
$$;
