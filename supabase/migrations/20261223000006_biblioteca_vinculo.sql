-- Biblioteca: o empréstimo e a reserva passam a depender só do vínculo com o cadastro
-- (aluno ou colaborador). O nome deixa de ser copiado e é sempre lido do cadastro.

alter table public.emprestimos drop column if exists tomador_nome;
alter table public.reservas_livros drop column if exists tomador_nome;

-- Quem tem empréstimo ou reserva não pode ser apagado: o vínculo nunca se perde.
alter table public.emprestimos drop constraint if exists emprestimos_aluno_id_fkey;
alter table public.emprestimos drop constraint if exists emprestimos_perfil_id_fkey;
alter table public.emprestimos
  add constraint emprestimos_aluno_id_fkey foreign key (aluno_id) references public.alunos(id) on delete restrict,
  add constraint emprestimos_perfil_id_fkey foreign key (perfil_id) references public.perfis(id) on delete restrict;

alter table public.reservas_livros drop constraint if exists reservas_livros_aluno_id_fkey;
alter table public.reservas_livros drop constraint if exists reservas_livros_perfil_id_fkey;
alter table public.reservas_livros
  add constraint reservas_livros_aluno_id_fkey foreign key (aluno_id) references public.alunos(id) on delete restrict,
  add constraint reservas_livros_perfil_id_fkey foreign key (perfil_id) references public.perfis(id) on delete restrict;
