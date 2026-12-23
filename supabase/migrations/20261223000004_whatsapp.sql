-- Integração com o BotConversa: configuração, registro de mensagens e controle de contato.

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis where id = auth.uid() and ativo = true and papel = 'admin'
  )
$$;

create table if not exists public.config_whatsapp (
  chave text primary key,
  valor text,
  atualizado_em timestamptz not null default now()
);

insert into public.config_whatsapp (chave, valor) values
  ('envio_ativo', 'false'),
  ('fluxo_interessados', null),
  ('fluxo_mensalidade', null),
  ('fluxo_comunicado', null)
on conflict (chave) do nothing;

create table if not exists public.mensagens_whatsapp (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('interessado', 'mensalidade', 'comunicado')),
  destinatario text not null,
  telefone text,
  referencia text,
  status text not null check (status in ('simulado', 'enviado', 'erro', 'bloqueado')),
  detalhe text,
  enviado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_whatsapp_criado_idx on public.mensagens_whatsapp (criado_em desc);

alter table public.pre_matriculas add column if not exists ultimo_contato timestamptz;

alter table public.config_whatsapp enable row level security;
alter table public.mensagens_whatsapp enable row level security;

drop policy if exists config_whatsapp_select on public.config_whatsapp;
drop policy if exists config_whatsapp_write on public.config_whatsapp;
drop policy if exists mensagens_whatsapp_select on public.mensagens_whatsapp;
drop policy if exists mensagens_whatsapp_insert on public.mensagens_whatsapp;

create policy config_whatsapp_select on public.config_whatsapp for select using (public.pode_gerir_secretaria());
create policy config_whatsapp_write on public.config_whatsapp for all using (public.eh_admin()) with check (public.eh_admin());
create policy mensagens_whatsapp_select on public.mensagens_whatsapp for select using (public.pode_gerir_secretaria());
create policy mensagens_whatsapp_insert on public.mensagens_whatsapp for insert with check (public.pode_gerir_secretaria());

grant select, insert, update on table public.config_whatsapp to authenticated;
grant select, insert on table public.mensagens_whatsapp to authenticated;
grant execute on function public.eh_admin() to authenticated;
