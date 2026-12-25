-- Comunicados, fase 1: destino por série, histórico de envios e leitura restrita.

-- Novo destino. (O valor só pode ser usado depois de confirmado; por isso as políticas abaixo comparam como texto.)
alter type public.destino_comunicado add value if not exists 'serie';
alter table public.comunicados add column if not exists serie text;

create table if not exists public.envios_comunicado (
  id uuid primary key default gen_random_uuid(),
  comunicado_id uuid not null references public.comunicados(id) on delete cascade,
  canal text not null default 'email' check (canal in ('email')),
  enviados int not null default 0,
  falhas int not null default 0,
  enviado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists envios_comunicado_idx on public.envios_comunicado (comunicado_id);
alter table public.envios_comunicado enable row level security;

drop policy if exists envios_comunicado_gestao on public.envios_comunicado;
create policy envios_comunicado_gestao on public.envios_comunicado
  for all to authenticated
  using (public.pode_gerir_secretaria()) with check (public.pode_gerir_secretaria());
grant select, insert on table public.envios_comunicado to authenticated;

-- Leitura: a equipe vê tudo; as famílias só veem o que é para elas.
drop policy if exists "autenticados_leem" on public.comunicados;
drop policy if exists comunicados_leitura on public.comunicados;
create policy comunicados_leitura on public.comunicados
  for select to authenticated
  using (
    public.papel_atual() in ('admin', 'secretaria', 'coordenador', 'professor')
    or (
      public.papel_atual() = 'pai'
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

-- Escrita: só administração, secretaria e coordenação (professor passa a só ler).
drop policy if exists "staff_gerencia_comunicados" on public.comunicados;
drop policy if exists comunicados_escrita on public.comunicados;
create policy comunicados_escrita on public.comunicados
  for all to authenticated
  using (public.papel_atual() in ('admin', 'secretaria', 'coordenador'))
  with check (public.papel_atual() in ('admin', 'secretaria', 'coordenador'));
