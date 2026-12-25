-- Financeiro, bloco B: favorecidos, parcelamentos e comprovantes.

create table if not exists public.favorecidos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'fornecedor' check (tipo in ('fornecedor', 'colaborador', 'prestador', 'orgao', 'outro')),
  documento text,
  observacao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index if not exists favorecidos_documento_uk on public.favorecidos (documento) where documento is not null;

create table if not exists public.parcelamentos (
  id uuid primary key default gen_random_uuid(),
  descricao text not null,
  favorecido_id uuid references public.favorecidos(id) on delete set null,
  total_parcelas int not null check (total_parcelas > 0),
  valor_parcela numeric(12,2) not null check (valor_parcela >= 0),
  primeira_competencia date,
  observacao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

alter table public.despesas add column if not exists favorecido_id uuid references public.favorecidos(id) on delete set null;
alter table public.despesas add column if not exists parcelamento_id uuid references public.parcelamentos(id) on delete set null;
alter table public.despesas add column if not exists comprovante_path text;
create index if not exists despesas_favorecido_idx on public.despesas (favorecido_id);
create index if not exists despesas_parcelamento_idx on public.despesas (parcelamento_id);

alter table public.favorecidos enable row level security;
alter table public.parcelamentos enable row level security;

drop policy if exists favorecidos_all on public.favorecidos;
create policy favorecidos_all on public.favorecidos for all to authenticated
  using (public.pode_gerir_despesas()) with check (public.pode_gerir_despesas());
drop policy if exists parcelamentos_all on public.parcelamentos;
create policy parcelamentos_all on public.parcelamentos for all to authenticated
  using (public.pode_gerir_despesas()) with check (public.pode_gerir_despesas());

grant select, insert, update, delete on table public.favorecidos to authenticated;
grant select, insert, update, delete on table public.parcelamentos to authenticated;

-- Comprovantes: bucket privado, até 4 MB, PDF ou imagem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 4194304, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 4194304,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists comprovantes_select on storage.objects;
drop policy if exists comprovantes_insert on storage.objects;
drop policy if exists comprovantes_delete on storage.objects;
create policy comprovantes_select on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and public.pode_gerir_despesas());
create policy comprovantes_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and public.pode_gerir_despesas());
create policy comprovantes_delete on storage.objects for delete to authenticated
  using (bucket_id = 'comprovantes' and public.pode_gerir_despesas());
