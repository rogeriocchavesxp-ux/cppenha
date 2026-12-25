-- Comunicados, fase 2: rascunho e edição.

alter table public.comunicados add column if not exists rascunho boolean not null default false;
alter table public.comunicados add column if not exists atualizado_em timestamptz not null default now();

-- Famílias nunca veem rascunho; a equipe vê tudo.
drop policy if exists comunicados_leitura on public.comunicados;
create policy comunicados_leitura on public.comunicados
  for select to authenticated
  using (
    public.papel_atual() in ('admin', 'secretaria', 'coordenador', 'professor')
    or (
      public.papel_atual() = 'pai'
      and not rascunho
      and (
        destino::text = 'todos'
        or (destino::text = 'turma' and turma_id in (
              select m.turma_id from public.matriculas m
              join public.responsaveis r on r.aluno_id = m.aluno_id
              where r.perfil_id = auth.uid() and m.status = 'ativa'))
        or (destino::text = 'serie' and serie in (
              select t.serie from public.matriculas m
              join public.turmas t on t.id = m.turma_id
              join public.responsaveis r on r.aluno_id = m.aluno_id
              where r.perfil_id = auth.uid() and m.status = 'ativa'))
        or (destino::text = 'aluno' and aluno_id in (
              select r.aluno_id from public.responsaveis r where r.perfil_id = auth.uid()))
      )
    )
  );
