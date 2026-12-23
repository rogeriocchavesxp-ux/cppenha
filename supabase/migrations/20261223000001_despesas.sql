-- Módulo de despesas (contas a pagar e pagas). Acesso: administrador e secretaria ativos.

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (length(btrim(descricao)) > 0),
  categoria text not null default 'A classificar'
    check (categoria in ('Pessoal', 'Instalações', 'Operacional', 'Parcelamentos', 'Impostos', 'A classificar')),
  valor numeric(12,2) not null check (valor >= 0),
  competencia date not null check (extract(day from competencia) = 1),
  data_pagamento date,
  status text not null default 'previsto' check (status in ('previsto', 'pago', 'cancelado')),
  origem text not null default 'manual',
  chave_importacao text unique,
  observacao text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (status <> 'pago' or data_pagamento is not null or origem <> 'manual')
);

create index if not exists despesas_competencia_idx on public.despesas (competencia);
create index if not exists despesas_status_idx on public.despesas (status);

alter table public.despesas enable row level security;

create or replace function public.pode_gerir_despesas()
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

drop policy if exists despesas_select on public.despesas;
drop policy if exists despesas_insert on public.despesas;
drop policy if exists despesas_update on public.despesas;
drop policy if exists despesas_delete on public.despesas;

create policy despesas_select on public.despesas for select using (public.pode_gerir_despesas());
create policy despesas_insert on public.despesas for insert with check (public.pode_gerir_despesas());
create policy despesas_update on public.despesas for update using (public.pode_gerir_despesas()) with check (public.pode_gerir_despesas());
create policy despesas_delete on public.despesas for delete using (public.pode_gerir_despesas());

-- Permissões de acesso à tabela (a RLS acima decide quais linhas cada usuário enxerga).
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.despesas to authenticated;
grant execute on function public.pode_gerir_despesas() to authenticated;
