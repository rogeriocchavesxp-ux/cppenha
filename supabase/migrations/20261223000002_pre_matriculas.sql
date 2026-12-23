-- Pré-matrículas: intenção de matrícula, antes de qualquer pagamento.
-- Só vira aluno e matrícula quando o pagamento da matrícula é registrado no sistema.

create or replace function public.pode_gerir_secretaria()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis
    where id = auth.uid() and ativo = true and papel in ('admin', 'secretaria')
  )
$$;

create table if not exists public.pre_matriculas (
  id uuid primary key default gen_random_uuid(),
  aluno_nome text not null check (length(btrim(aluno_nome)) > 0),
  data_nascimento date,
  serie_pretendida text,
  ano_pretendido int not null default 2027 check (ano_pretendido between 2020 and 2100),
  responsavel_nome text,
  responsavel_parentesco text,
  telefone text,
  email text,
  origem text,
  observacao text,
  status text not null default 'interessado'
    check (status in ('interessado', 'contatado', 'aguardando_pagamento', 'matriculado', 'desistiu')),
  valor_pago numeric(10,2) check (valor_pago is null or valor_pago >= 0),
  pago_em date,
  forma_pagamento text,
  aluno_id uuid references public.alunos(id) on delete set null,
  matricula_id uuid references public.matriculas(id) on delete set null,
  matriculado_em timestamptz,
  chave_importacao text unique,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (status <> 'matriculado' or (pago_em is not null and valor_pago is not null and matricula_id is not null))
);

create index if not exists pre_matriculas_status_idx on public.pre_matriculas (status);
create index if not exists pre_matriculas_ano_idx on public.pre_matriculas (ano_pretendido);

alter table public.pre_matriculas enable row level security;

drop policy if exists pre_matriculas_select on public.pre_matriculas;
drop policy if exists pre_matriculas_insert on public.pre_matriculas;
drop policy if exists pre_matriculas_update on public.pre_matriculas;
drop policy if exists pre_matriculas_delete on public.pre_matriculas;

create policy pre_matriculas_select on public.pre_matriculas for select using (public.pode_gerir_secretaria());
create policy pre_matriculas_insert on public.pre_matriculas for insert with check (public.pode_gerir_secretaria());
create policy pre_matriculas_update on public.pre_matriculas for update using (public.pode_gerir_secretaria()) with check (public.pode_gerir_secretaria());
create policy pre_matriculas_delete on public.pre_matriculas for delete using (public.pode_gerir_secretaria() and status <> 'matriculado');

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.pre_matriculas to authenticated;
grant execute on function public.pode_gerir_secretaria() to authenticated;
