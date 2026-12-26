-- Portal dos pais: aceite dos termos de uso e privacidade no primeiro acesso.
alter table public.perfis add column if not exists termos_aceitos_em timestamptz;
alter table public.perfis add column if not exists termos_versao text;

-- Quem já existe (equipe) não precisa aceitar; só responsáveis são cobrados.
update public.perfis set termos_aceitos_em = now(), termos_versao = 'equipe'
where papel <> 'pai' and termos_aceitos_em is null;
