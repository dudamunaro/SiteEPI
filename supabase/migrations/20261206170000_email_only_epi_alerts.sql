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
     and a.email_enviado_em is null
   order by a.data_troca, f.nome, e.nome;
$$;

revoke all on function public.listar_alertas_troca_epi_pendentes()
  from public, anon, authenticated;
grant execute on function public.listar_alertas_troca_epi_pendentes()
  to service_role;

notify pgrst, 'reload schema';
