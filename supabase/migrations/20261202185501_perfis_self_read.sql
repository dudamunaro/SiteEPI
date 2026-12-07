grant select on table public.perfis to authenticated;

alter table public.perfis enable row level security;

do $$
begin
  if not exists (
    select 1
      from pg_policies
     where schemaname = 'public'
       and tablename = 'perfis'
       and policyname = 'perfis_select_proprio_perfil'
  ) then
    create policy perfis_select_proprio_perfil
      on public.perfis
      for select
      to authenticated
      using (id = (select auth.uid()));
  end if;
end;
$$;
