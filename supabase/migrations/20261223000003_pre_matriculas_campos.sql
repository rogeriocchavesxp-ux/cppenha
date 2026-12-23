-- Campos vindos das fichas do Open House.
alter table public.pre_matriculas add column if not exists ficha int;
alter table public.pre_matriculas add column if not exists escola_atual text;
alter table public.pre_matriculas add column if not exists segmento text;
alter table public.pre_matriculas add column if not exists periodo text;
alter table public.pre_matriculas add column if not exists autoriza_contato boolean;
alter table public.pre_matriculas add column if not exists data_ficha date;
