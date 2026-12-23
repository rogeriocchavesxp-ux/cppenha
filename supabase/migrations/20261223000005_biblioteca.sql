-- Biblioteca: acervo, exemplares, empréstimos e reservas.
-- Acesso: admin e secretaria ativos (pode_gerir_secretaria()).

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

create table if not exists public.livros (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(btrim(titulo)) > 0),
  autor text,
  editora text,
  isbn text,
  ano_publicacao int check (ano_publicacao is null or ano_publicacao between 1000 and 2100),
  categoria text,
  localizacao text,
  observacao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists livros_titulo_idx on public.livros (lower(titulo));

create table if not exists public.exemplares (
  id uuid primary key default gen_random_uuid(),
  livro_id uuid not null references public.livros(id) on delete cascade,
  tombo text not null unique check (length(btrim(tombo)) > 0),
  baixado boolean not null default false,
  motivo_baixa text,
  criado_em timestamptz not null default now()
);
create index if not exists exemplares_livro_idx on public.exemplares (livro_id);

create table if not exists public.emprestimos (
  id uuid primary key default gen_random_uuid(),
  exemplar_id uuid not null references public.exemplares(id),
  tomador_tipo text not null check (tomador_tipo in ('aluno', 'colaborador')),
  aluno_id uuid references public.alunos(id) on delete set null,
  perfil_id uuid references public.perfis(id) on delete set null,
  tomador_nome text not null,
  emprestado_em date not null default current_date,
  prazo_devolucao date not null,
  devolvido_em date,
  observacao text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  check (prazo_devolucao >= emprestado_em),
  check ((tomador_tipo = 'aluno' and aluno_id is not null) or (tomador_tipo = 'colaborador' and perfil_id is not null))
);
-- Um exemplar não pode ter dois empréstimos abertos ao mesmo tempo
create unique index if not exists emprestimos_um_aberto_por_exemplar
  on public.emprestimos (exemplar_id) where devolvido_em is null;
create index if not exists emprestimos_abertos_idx on public.emprestimos (prazo_devolucao) where devolvido_em is null;

create table if not exists public.reservas_livros (
  id uuid primary key default gen_random_uuid(),
  livro_id uuid not null references public.livros(id) on delete cascade,
  tomador_tipo text not null check (tomador_tipo in ('aluno', 'colaborador')),
  aluno_id uuid references public.alunos(id) on delete set null,
  perfil_id uuid references public.perfis(id) on delete set null,
  tomador_nome text not null,
  status text not null default 'ativa' check (status in ('ativa', 'atendida', 'cancelada')),
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  check ((tomador_tipo = 'aluno' and aluno_id is not null) or (tomador_tipo = 'colaborador' and perfil_id is not null))
);
create index if not exists reservas_livro_idx on public.reservas_livros (livro_id) where status = 'ativa';

alter table public.livros enable row level security;
alter table public.exemplares enable row level security;
alter table public.emprestimos enable row level security;
alter table public.reservas_livros enable row level security;

do $$
declare t text;
begin
  foreach t in array array['livros', 'exemplares', 'emprestimos', 'reservas_livros'] loop
    execute format('drop policy if exists %I on public.%I', t || '_gestao', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.pode_gerir_secretaria()) with check (public.pode_gerir_secretaria())', t || '_gestao', t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.livros, public.exemplares, public.emprestimos, public.reservas_livros to authenticated;
grant execute on function public.pode_gerir_secretaria() to authenticated;
