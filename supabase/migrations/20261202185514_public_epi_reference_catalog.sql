grant select on table public.catalogo_epi_referencia to anon;

drop policy if exists catalogo_epi_referencia_public_read
  on public.catalogo_epi_referencia;
create policy catalogo_epi_referencia_public_read
  on public.catalogo_epi_referencia
  for select to anon
  using (true);

grant execute on function public.buscar_catalogo_epi_referencia(text, integer, integer)
  to anon;

notify pgrst, 'reload schema';
