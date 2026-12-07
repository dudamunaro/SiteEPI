create table if not exists public.catalogo_epi_referencia (
  ca text primary key check (ca ~ '^[0-9]+$'),
  descricoes jsonb not null check (jsonb_typeof(descricoes) = 'array'),
  descricao_busca text not null,
  updated_at timestamptz not null default now()
);

alter table public.catalogo_epi_referencia enable row level security;
revoke all on public.catalogo_epi_referencia from public, anon, authenticated;
grant select on public.catalogo_epi_referencia to authenticated;

drop policy if exists catalogo_epi_referencia_authenticated_read on public.catalogo_epi_referencia;
create policy catalogo_epi_referencia_authenticated_read
  on public.catalogo_epi_referencia for select to authenticated
  using (true);

create or replace function public.buscar_catalogo_epi_referencia(
  p_busca text default '',
  p_limite integer default 50,
  p_offset integer default 0
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with filtrados as materialized (
    select ca, descricoes
      from public.catalogo_epi_referencia
     where coalesce(trim(p_busca), '') = ''
        or ca like '%' || left(trim(p_busca), 100) || '%'
        or descricao_busca ilike '%' || left(trim(p_busca), 100) || '%'
  ),
  pagina as (
    select ca, descricoes
      from filtrados
     order by ca::numeric
     limit greatest(1, least(coalesce(p_limite, 50), 100))
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtrados),
    'items', coalesce(
      (select jsonb_agg(
        jsonb_build_object('ca', pagina.ca, 'descricoes', pagina.descricoes)
        order by pagina.ca::numeric
      ) from pagina),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.buscar_catalogo_epi_referencia(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.buscar_catalogo_epi_referencia(text, integer, integer)
  to authenticated;

notify pgrst, 'reload schema';
