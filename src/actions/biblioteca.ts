'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import type { EmprestimoLivro, Livro, ReservaLivro, Resultado, Tomador } from '@/types'

class ErroUsuario extends Error {}

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/
const hojeIso = () => new Date().toISOString().slice(0, 10)

async function exigirSecretaria() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) throw new ErroUsuario('Sem permissão para gerenciar a biblioteca.')
  return sb
}

async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[biblioteca]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

const limpar = (v: unknown, max: number) => {
  const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''
  return t || null
}
const atualizar = () => { revalidatePath('/secretaria/biblioteca') }

// ── Leitura ─────────────────────────────────────────────────────────────────

export async function listarLivros(busca?: string): Promise<Livro[]> {
  const sb = await exigirSecretaria()
  let q = sb.from('livros').select('id, titulo, autor, editora, isbn, ano_publicacao, categoria, localizacao, observacao, ativo').eq('ativo', true).order('titulo')
  const b = busca?.trim().replace(/[%,()]/g, ' ')
  if (b) q = q.or(`titulo.ilike.%${b}%,autor.ilike.%${b}%,isbn.ilike.%${b}%,categoria.ilike.%${b}%`)
  const { data: livros, error } = await q.limit(500)
  if (error) throw new Error(error.message)
  const ids = (livros ?? []).map(l => l.id)
  if (!ids.length) return []

  const [{ data: ex }, { data: abertos }, { data: res }] = await Promise.all([
    sb.from('exemplares').select('id, livro_id, tombo, baixado, motivo_baixa').in('livro_id', ids).order('tombo'),
    sb.from('emprestimos').select('exemplar_id').is('devolvido_em', null),
    sb.from('reservas_livros').select('livro_id').eq('status', 'ativa').in('livro_id', ids),
  ])
  const emprestados = new Set((abertos ?? []).map(a => a.exemplar_id))
  return (livros ?? []).map(l => {
    const lista = (ex ?? []).filter(e => e.livro_id === l.id).map(e => ({
      id: e.id, tombo: e.tombo, baixado: e.baixado, motivo_baixa: e.motivo_baixa, emprestado: emprestados.has(e.id),
    }))
    const ativos = lista.filter(e => !e.baixado)
    return {
      ...l, exemplares: lista, total: ativos.length,
      disponiveis: ativos.filter(e => !e.emprestado).length,
      reservas: (res ?? []).filter(r => r.livro_id === l.id).length,
    }
  })
}

export async function listarEmprestimos(apenasAbertos: boolean): Promise<EmprestimoLivro[]> {
  const sb = await exigirSecretaria()
  let q = sb.from('emprestimos')
    .select('id, exemplar_id, tomador_tipo, aluno_id, emprestado_em, prazo_devolucao, devolvido_em, alunos ( nome_completo ), perfis ( nome ), exemplares ( tombo, livro_id, livros ( titulo ) )')
  q = apenasAbertos ? q.is('devolvido_em', null).order('prazo_devolucao') : q.order('emprestado_em', { ascending: false })
  const { data, error } = await q.limit(300)
  if (error) throw new Error(error.message)
  const hoje = hojeIso()
  const turmas = await turmasDosAlunos(sb, ((data ?? []) as any[]).map(e => e.aluno_id).filter(Boolean))
  return ((data ?? []) as any[]).map(e => {
    const atrasado = !e.devolvido_em && e.prazo_devolucao < hoje
    return {
      id: e.id, exemplar_id: e.exemplar_id, livro_id: e.exemplares?.livro_id, titulo: e.exemplares?.livros?.titulo ?? '—',
      tombo: e.exemplares?.tombo ?? '—', tomador_tipo: e.tomador_tipo, tomador_nome: e.alunos?.nome_completo ?? e.perfis?.nome ?? '—',
      tomador_turma: e.aluno_id ? (turmas.get(e.aluno_id) ?? null) : null, emprestado_em: e.emprestado_em, prazo_devolucao: e.prazo_devolucao, devolvido_em: e.devolvido_em, atrasado,
      dias_atraso: atrasado ? Math.floor((Date.parse(hoje) - Date.parse(e.prazo_devolucao)) / 86400000) : 0,
    }
  })
}

export async function listarReservas(): Promise<ReservaLivro[]> {
  const sb = await exigirSecretaria()
  const { data, error } = await sb.from('reservas_livros')
    .select('id, livro_id, tomador_tipo, aluno_id, status, criado_em, alunos ( nome_completo ), perfis ( nome ), livros ( titulo )')
    .eq('status', 'ativa').order('criado_em').limit(300)
  if (error) throw new Error(error.message)
  const lista = (data ?? []) as any[]
  const livros = await listarLivros()
  const disp = new Map(livros.map(l => [l.id, l.disponiveis]))
  return lista.map(r => ({
    id: r.id, livro_id: r.livro_id, titulo: r.livros?.titulo ?? '—', tomador_tipo: r.tomador_tipo,
    tomador_nome: r.alunos?.nome_completo ?? r.perfis?.nome ?? '—', status: r.status, criado_em: r.criado_em, disponivel_agora: (disp.get(r.livro_id) ?? 0) > 0,
  }))
}

async function anoAtivoId(sb: Awaited<ReturnType<typeof exigirSecretaria>>) {
  const { data } = await sb.from('anos_letivos').select('id').eq('ativo', true).maybeSingle()
  return data?.id as string | undefined
}

async function turmasDosAlunos(sb: Awaited<ReturnType<typeof exigirSecretaria>>, alunoIds: string[]) {
  const mapa = new Map<string, string>()
  const ano = await anoAtivoId(sb)
  if (!alunoIds.length || !ano) return mapa
  const { data } = await sb.from('matriculas').select('aluno_id, turmas ( nome )').eq('ano_letivo_id', ano).eq('status', 'ativa').in('aluno_id', [...new Set(alunoIds)])
  for (const m of (data ?? []) as any[]) mapa.set(m.aluno_id, m.turmas?.nome ?? '')
  return mapa
}

// Lista fechada de quem pode pegar livro: só cadastros existentes. Aluno = matrícula ativa no ano letivo ativo.
export async function listarTomadores(): Promise<Tomador[]> {
  const sb = await exigirSecretaria()
  const ano = await anoAtivoId(sb)
  const [{ data: mats }, { data: perfis }] = await Promise.all([
    ano
      ? sb.from('matriculas').select('aluno_id, alunos ( id, nome_completo, matricula, ativo ), turmas ( nome )').eq('ano_letivo_id', ano).eq('status', 'ativa').limit(3000)
      : Promise.resolve({ data: [] as any[] }),
    sb.from('perfis').select('id, nome, papel').eq('ativo', true).order('nome').limit(500),
  ])
  const alunos: Tomador[] = ((mats ?? []) as any[])
    .filter(m => m.alunos?.ativo)
    .map(m => ({
      tipo: 'aluno' as const, id: m.alunos.id, nome: m.alunos.nome_completo,
      detalhe: [m.turmas?.nome, m.alunos.matricula ? `matrícula ${m.alunos.matricula}` : null].filter(Boolean).join(' · ') || 'Aluno',
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const colab: Tomador[] = (perfis ?? []).map(p => ({ tipo: 'colaborador' as const, id: p.id, nome: p.nome, detalhe: p.papel }))
  return [...alunos, ...colab]
}

async function conferirTomador(sb: Awaited<ReturnType<typeof exigirSecretaria>>, t: { tipo: 'aluno' | 'colaborador'; id: string }) {
  if (t.tipo === 'aluno') {
    const { data: a } = await sb.from('alunos').select('id, ativo').eq('id', t.id).maybeSingle()
    if (!a?.ativo) throw new ErroUsuario('Aluno não encontrado no cadastro ou inativo.')
    const ano = await anoAtivoId(sb)
    if (ano) {
      const { data: m } = await sb.from('matriculas').select('id').eq('aluno_id', t.id).eq('ano_letivo_id', ano).eq('status', 'ativa').maybeSingle()
      if (!m) throw new ErroUsuario('Este aluno não tem matrícula ativa no ano letivo atual.')
    }
  } else if (t.tipo === 'colaborador') {
    const { data: p } = await sb.from('perfis').select('id, ativo').eq('id', t.id).maybeSingle()
    if (!p?.ativo) throw new ErroUsuario('Colaborador não encontrado no cadastro ou inativo.')
  } else {
    throw new ErroUsuario('Tomador inválido.')
  }
}

// ── Acervo ──────────────────────────────────────────────────────────────────

type DadosLivro = {
  titulo: string; autor?: string | null; editora?: string | null; isbn?: string | null
  ano_publicacao?: number | string | null; categoria?: string | null; localizacao?: string | null; observacao?: string | null
}

function validarLivro(d: DadosLivro) {
  const titulo = limpar(d.titulo, 200)
  if (!titulo) throw new ErroUsuario('Informe o título do livro.')
  const ano = d.ano_publicacao === null || d.ano_publicacao === undefined || d.ano_publicacao === '' ? null : Number(d.ano_publicacao)
  if (ano !== null && (!Number.isInteger(ano) || ano < 1000 || ano > 2100)) throw new ErroUsuario('Ano de publicação inválido.')
  return {
    titulo, autor: limpar(d.autor, 160), editora: limpar(d.editora, 120), isbn: limpar(d.isbn, 30), ano_publicacao: ano,
    categoria: limpar(d.categoria, 80), localizacao: limpar(d.localizacao, 80), observacao: limpar(d.observacao, 400),
  }
}

export async function criarLivro(d: DadosLivro, tombos: string[]) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const lista = [...new Set(tombos.map(t => limpar(t, 40)).filter((t): t is string => !!t))]
    const { data, error } = await sb.from('livros').insert(validarLivro(d)).select('id').single()
    if (error) throw new Error(error.message)
    if (lista.length) {
      const { error: e2 } = await sb.from('exemplares').insert(lista.map(tombo => ({ livro_id: data.id, tombo })))
      if (e2) {
        await sb.from('livros').delete().eq('id', data.id)
        throw new ErroUsuario(/duplicate|unique/i.test(e2.message) ? 'Um dos números de tombo já existe. Nada foi cadastrado.' : e2.message)
      }
    }
    atualizar()
    return {}
  })
}

export async function atualizarLivro(id: string, d: DadosLivro) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { error } = await sb.from('livros').update({ ...validarLivro(d), atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
    atualizar()
    return {}
  })
}

export async function adicionarExemplares(livroId: string, tombos: string[]) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const lista = [...new Set(tombos.map(t => limpar(t, 40)).filter((t): t is string => !!t))]
    if (!lista.length) throw new ErroUsuario('Informe ao menos um número de tombo.')
    const { error } = await sb.from('exemplares').insert(lista.map(tombo => ({ livro_id: livroId, tombo })))
    if (error) throw new ErroUsuario(/duplicate|unique/i.test(error.message) ? 'Um dos números de tombo já existe.' : error.message)
    atualizar()
    return {}
  })
}

export async function baixarExemplar(exemplarId: string, motivo: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const m = limpar(motivo, 200)
    if (!m) throw new ErroUsuario('Informe o motivo da baixa (perdido, danificado…).')
    const { data: aberto } = await sb.from('emprestimos').select('id').eq('exemplar_id', exemplarId).is('devolvido_em', null).maybeSingle()
    if (aberto) throw new ErroUsuario('Este exemplar está emprestado. Registre a devolução antes da baixa.')
    const { error } = await sb.from('exemplares').update({ baixado: true, motivo_baixa: m }).eq('id', exemplarId)
    if (error) throw new Error(error.message)
    atualizar()
    return {}
  })
}

export async function arquivarLivro(id: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { data: exs } = await sb.from('exemplares').select('id').eq('livro_id', id)
    const ids = (exs ?? []).map(e => e.id)
    if (ids.length) {
      const { data: abertos } = await sb.from('emprestimos').select('id').in('exemplar_id', ids).is('devolvido_em', null).limit(1)
      if (abertos?.length) throw new ErroUsuario('Há exemplares emprestados. Registre as devoluções antes de arquivar.')
    }
    const { error } = await sb.from('livros').update({ ativo: false, atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
    await sb.from('reservas_livros').update({ status: 'cancelada' }).eq('livro_id', id).eq('status', 'ativa')
    atualizar()
    return {}
  })
}

// ── Empréstimos ─────────────────────────────────────────────────────────────

export async function emprestarLivro(livroId: string, exemplarId: string, tomador: { tipo: 'aluno' | 'colaborador'; id: string }, prazo: string, observacao?: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    if (!DATA_RE.test(prazo) || prazo < hojeIso()) throw new ErroUsuario('Informe um prazo de devolução válido (hoje ou depois).')

    const { data: ex } = await sb.from('exemplares').select('id, baixado, livro_id').eq('id', exemplarId).single()
    if (!ex || ex.livro_id !== livroId) throw new ErroUsuario('Exemplar não encontrado.')
    if (ex.baixado) throw new ErroUsuario('Este exemplar foi baixado do acervo.')

    await conferirTomador(sb, tomador)

    const { error } = await sb.from('emprestimos').insert({
      exemplar_id: exemplarId, tomador_tipo: tomador.tipo,
      aluno_id: tomador.tipo === 'aluno' ? tomador.id : null, perfil_id: tomador.tipo === 'colaborador' ? tomador.id : null,
      prazo_devolucao: prazo, observacao: limpar(observacao, 300),
    })
    if (error) throw new ErroUsuario(/duplicate|unique/i.test(error.message) ? 'Este exemplar já está emprestado.' : error.message)

    // Reserva ativa desta pessoa para o mesmo livro passa a atendida
    const col = tomador.tipo === 'aluno' ? 'aluno_id' : 'perfil_id'
    await sb.from('reservas_livros').update({ status: 'atendida' }).eq('livro_id', livroId).eq(col, tomador.id).eq('status', 'ativa')
    atualizar()
    return {}
  })
}

export async function devolverLivro(emprestimoId: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { data, error } = await sb.from('emprestimos').update({ devolvido_em: hojeIso() }).eq('id', emprestimoId).is('devolvido_em', null).select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new ErroUsuario('Este empréstimo já foi devolvido.')
    atualizar()
    return {}
  })
}

export async function renovarEmprestimo(emprestimoId: string, novoPrazo: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    if (!DATA_RE.test(novoPrazo) || novoPrazo < hojeIso()) throw new ErroUsuario('Informe um novo prazo válido.')
    const { data: emp } = await sb.from('emprestimos').select('id, prazo_devolucao, exemplares ( livro_id )').eq('id', emprestimoId).is('devolvido_em', null).single()
    if (!emp) throw new ErroUsuario('Empréstimo não encontrado ou já devolvido.')
    if (novoPrazo <= emp.prazo_devolucao) throw new ErroUsuario('O novo prazo deve ser posterior ao atual.')
    const livroId = (emp as any).exemplares?.livro_id
    if (livroId) {
      const { count } = await sb.from('reservas_livros').select('id', { count: 'exact', head: true }).eq('livro_id', livroId).eq('status', 'ativa')
      if (count) throw new ErroUsuario('Há reserva ativa para este livro. Não é possível renovar.')
    }
    const { error } = await sb.from('emprestimos').update({ prazo_devolucao: novoPrazo }).eq('id', emprestimoId)
    if (error) throw new Error(error.message)
    atualizar()
    return {}
  })
}

// ── Reservas ────────────────────────────────────────────────────────────────

export async function reservarLivro(livroId: string, tomador: { tipo: 'aluno' | 'colaborador'; id: string }) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const livros = await listarLivros()
    const livro = livros.find(l => l.id === livroId)
    if (!livro) throw new ErroUsuario('Livro não encontrado.')
    if (livro.disponiveis > 0) throw new ErroUsuario('Há exemplar disponível. Faça o empréstimo direto.')
    if (livro.total === 0) throw new ErroUsuario('Este livro não tem exemplares em circulação.')

    const col = tomador.tipo === 'aluno' ? 'aluno_id' : 'perfil_id'
    const { data: ja } = await sb.from('reservas_livros').select('id').eq('livro_id', livroId).eq(col, tomador.id).eq('status', 'ativa').maybeSingle()
    if (ja) throw new ErroUsuario('Esta pessoa já tem reserva ativa para este livro.')

    await conferirTomador(sb, tomador)
    const { error } = await sb.from('reservas_livros').insert({
      livro_id: livroId, tomador_tipo: tomador.tipo,
      aluno_id: tomador.tipo === 'aluno' ? tomador.id : null, perfil_id: tomador.tipo === 'colaborador' ? tomador.id : null,
    })
    if (error) throw new Error(error.message)
    atualizar()
    return {}
  })
}

export async function cancelarReserva(id: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { error } = await sb.from('reservas_livros').update({ status: 'cancelada' }).eq('id', id).eq('status', 'ativa')
    if (error) throw new Error(error.message)
    atualizar()
    return {}
  })
}
