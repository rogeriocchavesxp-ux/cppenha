-- Portal dos pais, fase 0: segurança antes de abrir o acesso.

-- 1) Usuário desativado deixa de ter papel (e, portanto, de ler dados pelas políticas).
create or replace function public.papel_atual()
returns public.papel_usuario
language sql stable security definer
set search_path = public
as $$
  select papel from public.perfis where id = auth.uid() and ativo is distinct from false
$$;

-- 2) Mensalidades: só o responsável marcado como financeiro enxerga.
drop policy if exists "pai_seus_filhos_mensalidades" on public.mensalidades;
create policy "pai_seus_filhos_mensalidades" on public.mensalidades
  for select using (
    public.papel_atual() = 'pai'
    and exists (
      select 1 from public.responsaveis r
      where r.perfil_id = auth.uid() and r.aluno_id = mensalidades.aluno_id and r.financeiro = true
    )
  );
