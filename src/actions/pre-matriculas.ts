'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import type { PreMatricula, Resultado, StatusPreMatricula } from '@/types'

class ErroUsuario extends Error {}

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/
const CAMPOS = 'id, aluno_nome, data_nascimento, serie_pretendida, ano_pretendido, responsavel_nome, responsavel_parentesco, telefone, email, origem, observacao, status, valor_pago, pago_em, forma_pagamento, aluno_id, matricula_id, escola_atual, segmento, periodo, autoriza_contato'
const STATUS_EDITAVEIS: StatusPreMatricula[] = ['interessado', 'contatado', 'aguardando_pagamento', 'desistiu']
const FORMAS = ['PIX', 'Dinheiro', 'Cartão', 'Boleto', 'Transferência']

async function exigirSecretaria() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) {
    throw new ErroUsuario('Sem permissão para gerenciar pré-matrículas.')
  }
  return sb
}

async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[pre-matriculas]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

export async function listarPreMatriculas(filtro: { ano: number; status?: string; busca?: string }): Promise<PreMatricula[]> {
  const sb = await exigirSecretaria()
  let q = sb.from('pre_matriculas').select(CAMPOS).eq('ano_pretendido', filtro.ano)
    .order('criado_em', { ascending: false }).order('aluno_nome')
  if (filtro.status && filtro.status !== 'todos') q = q.eq('status', filtro.status)
  if (filtro.busca?.trim()) {
    const b = filtro.busca.trim().replace(/[%,()]/g, ' ')
    q = q.or(`aluno_nome.ilike.%${b}%,responsavel_nome.ilike.%${b}%`)
  }
  const { data, error } = await q.limit(1000)
  if (error) throw new Error(error.message)
  return (data ?? []).map(d => ({ ...d, valor_pago: d.valor_pago === null ? null : Number(d.valor_pago) })) as PreMatricula[]
}

type Dados = {
  aluno_nome: string
  data_nascimento?: string | null
  serie_pretendida?: string | null
  ano_pretendido: number
  responsavel_nome?: string | null
  responsavel_parentesco?: string | null
  telefone?: string | null
  email?: string | null
  origem?: string | null
  observacao?: string | null
  escola_atual?: string | null
  segmento?: string | null
  periodo?: string | null
  autoriza_contato?: boolean | null
}

const vazio = (v?: string | null) => (v?.trim() ? v.trim() : null)

function validar(d: Dados) {
  const aluno_nome = d.aluno_nome?.trim()
  if (!aluno_nome) throw new ErroUsuario('Informe o nome do aluno.')
  if (!Number.isInteger(d.ano_pretendido) || d.ano_pretendido < 2020 || d.ano_pretendido > 2100) throw new ErroUsuario('Ano pretendido inválido.')
  if (d.data_nascimento && !DATA_RE.test(d.data_nascimento)) throw new ErroUsuario('Data de nascimento inválida.')
  const email = vazio(d.email)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroUsuario('E-mail inválido.')
  return {
    aluno_nome,
    data_nascimento: d.data_nascimento || null,
    serie_pretendida: vazio(d.serie_pretendida),
    ano_pretendido: d.ano_pretendido,
    responsavel_nome: vazio(d.responsavel_nome),
    responsavel_parentesco: vazio(d.responsavel_parentesco),
    telefone: vazio(d.telefone),
    email,
    origem: vazio(d.origem),
    observacao: vazio(d.observacao),
    escola_atual: vazio(d.escola_atual),
    segmento: vazio(d.segmento),
    periodo: vazio(d.periodo),
    autoriza_contato: d.autoriza_contato ?? null,
  }
}

export async function criarPreMatricula(dados: Dados) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { error } = await sb.from('pre_matriculas').insert(validar(dados))
    if (error) throw new Error(error.message)
    revalidatePath('/secretaria/pre-matriculas')
    return {}
  })
}

export async function atualizarPreMatricula(id: string, dados: Dados) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { data, error } = await sb.from('pre_matriculas')
      .update({ ...validar(dados), atualizado_em: new Date().toISOString() })
      .eq('id', id).neq('status', 'matriculado').select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new ErroUsuario('Pré-matrícula não encontrada ou já convertida em matrícula.')
    revalidatePath('/secretaria/pre-matriculas')
    return {}
  })
}

export async function mudarStatusPreMatricula(id: string, status: StatusPreMatricula) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    if (!STATUS_EDITAVEIS.includes(status)) throw new ErroUsuario('Para matricular, registre o pagamento da matrícula.')
    const { data, error } = await sb.from('pre_matriculas')
      .update({ status, atualizado_em: new Date().toISOString() })
      .eq('id', id).neq('status', 'matriculado').select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new ErroUsuario('Pré-matrícula não encontrada ou já convertida em matrícula.')
    revalidatePath('/secretaria/pre-matriculas')
    return {}
  })
}

export async function excluirPreMatricula(id: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { data, error } = await sb.from('pre_matriculas').delete().eq('id', id).neq('status', 'matriculado').select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new ErroUsuario('Não foi possível excluir (já matriculada ou inexistente).')
    revalidatePath('/secretaria/pre-matriculas')
    return {}
  })
}

type Pagamento = {
  turma_id: string
  ano_letivo_id: string
  data_nascimento: string
  valor_pago: number
  pago_em: string
  forma_pagamento: string
}

// Registra o pagamento da matrícula e converte a pré-matrícula em aluno + responsável + matrícula.
// Se qualquer etapa falhar, o que foi criado é desfeito e a pré-matrícula volta ao estado anterior.
export async function registrarPagamentoEMatricular(id: string, p: Pagamento) {
  return executar(async () => {
    const sb = await exigirSecretaria()

    if (!DATA_RE.test(p.data_nascimento)) throw new ErroUsuario('Informe a data de nascimento do aluno.')
    if (!DATA_RE.test(p.pago_em)) throw new ErroUsuario('Informe a data do pagamento.')
    if (!Number.isFinite(p.valor_pago) || p.valor_pago <= 0) throw new ErroUsuario('Informe o valor pago.')
    if (!FORMAS.includes(p.forma_pagamento)) throw new ErroUsuario('Informe a forma de pagamento.')
    if (!p.turma_id || !p.ano_letivo_id) throw new ErroUsuario('Escolha o ano letivo e a turma.')

    const { data: pre } = await sb.from('pre_matriculas').select(CAMPOS).eq('id', id).single()
    if (!pre) throw new ErroUsuario('Pré-matrícula não encontrada.')
    if (pre.status === 'matriculado') throw new ErroUsuario('Esta pré-matrícula já foi convertida em matrícula.')
    const statusAnterior = pre.status as StatusPreMatricula

    const { data: turma } = await sb.from('turmas').select('id, capacidade, ano_letivo_id, nome').eq('id', p.turma_id).single()
    if (!turma) throw new ErroUsuario('Turma não encontrada.')
    if (turma.ano_letivo_id !== p.ano_letivo_id) throw new ErroUsuario('A turma escolhida não pertence ao ano letivo selecionado.')
    const { count: ocupadas } = await sb.from('matriculas').select('id', { count: 'exact', head: true })
      .eq('turma_id', p.turma_id).eq('status', 'ativa')
    if (turma.capacidade && (ocupadas ?? 0) >= turma.capacidade) throw new ErroUsuario(`A turma ${turma.nome} está lotada.`)

    const { data: igual } = await sb.from('alunos').select('id').eq('nome_completo', pre.aluno_nome).eq('data_nascimento', p.data_nascimento).limit(1)
    if (igual?.length) {
      throw new ErroUsuario('Já existe um aluno com este nome e data de nascimento. Use a matrícula normal para esse aluno.')
    }

    // Trava a pré-matrícula contra conversão dupla
    const { data: travada } = await sb.from('pre_matriculas')
      .update({ status: 'matriculado', atualizado_em: new Date().toISOString() })
      .eq('id', id).neq('status', 'matriculado').select('id')
    if (!travada?.length) throw new ErroUsuario('Esta pré-matrícula já foi convertida em matrícula.')

    let alunoId: string | null = null
    let responsavelId: string | null = null
    let matriculaId: string | null = null
    try {
      const { data: aluno, error: eAluno } = await sb.from('alunos')
        .insert({ nome_completo: pre.aluno_nome, data_nascimento: p.data_nascimento }).select('id').single()
      if (eAluno || !aluno) throw new Error('Aluno: ' + (eAluno?.message ?? 'não criado'))
      alunoId = aluno.id

      if (pre.responsavel_nome) {
        const { data: resp, error: eResp } = await sb.from('responsaveis').insert({
          aluno_id: alunoId,
          nome: pre.responsavel_nome,
          parentesco: pre.responsavel_parentesco || 'Outro',
          telefone: pre.telefone,
          email: pre.email,
          financeiro: true,
        }).select('id').single()
        if (eResp) throw new Error('Responsável: ' + eResp.message)
        responsavelId = resp?.id ?? null
      }

      const { data: mat, error: eMat } = await sb.from('matriculas').insert({
        aluno_id: alunoId, turma_id: p.turma_id, ano_letivo_id: p.ano_letivo_id,
        status: 'ativa', data_matricula: p.pago_em,
      }).select('id').single()
      if (eMat || !mat) throw new Error('Matrícula: ' + (eMat?.message ?? 'não criada'))
      matriculaId = mat.id

      const { error: eFim } = await sb.from('pre_matriculas').update({
        status: 'matriculado', aluno_id: alunoId, matricula_id: matriculaId,
        data_nascimento: p.data_nascimento,
        valor_pago: Math.round(p.valor_pago * 100) / 100, pago_em: p.pago_em, forma_pagamento: p.forma_pagamento,
        matriculado_em: new Date().toISOString(), atualizado_em: new Date().toISOString(),
      }).eq('id', id)
      if (eFim) throw new Error('Pré-matrícula: ' + eFim.message)
    } catch (e) {
      if (matriculaId) await sb.from('matriculas').delete().eq('id', matriculaId)
      if (responsavelId) await sb.from('responsaveis').delete().eq('id', responsavelId)
      if (alunoId) await sb.from('alunos').delete().eq('id', alunoId)
      await sb.from('pre_matriculas').update({ status: statusAnterior }).eq('id', id)
      throw new Error('Nada foi gravado. ' + (e instanceof Error ? e.message : ''))
    }

    revalidatePath('/secretaria/pre-matriculas')
    revalidatePath('/secretaria/matriculas')
    revalidatePath('/secretaria/alunos')
    return { alunoId }
  })
}
