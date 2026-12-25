'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import { CATEGORIAS_DESPESA } from '@/types'
import type { Despesa, Resultado, CategoriaDespesa, StatusDespesa } from '@/types'

class ErroUsuario extends Error {}

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/

async function exigirGestor() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) {
    throw new ErroUsuario('Sem permissão para gerenciar despesas.')
  }
  return sb
}

async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[despesas]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

export async function listarDespesas(filtro: { ano: number; mes?: number; status?: string; categoria?: string; busca?: string }): Promise<Despesa[]> {
  const sb = await exigirGestor()
  let q = sb
    .from('despesas')
    .select('id, descricao, categoria, valor, competencia, data_pagamento, status, origem, observacao')
    .gte('competencia', `${filtro.ano}-01-01`)
    .lte('competencia', `${filtro.ano}-12-31`)
    .order('competencia', { ascending: true })
    .order('data_pagamento', { ascending: true, nullsFirst: false })
    .order('descricao', { ascending: true })

  if (filtro.mes) {
    const m = String(filtro.mes).padStart(2, '0')
    q = q.eq('competencia', `${filtro.ano}-${m}-01`)
  }
  if (filtro.status && filtro.status !== 'todos') q = q.eq('status', filtro.status)
  if (filtro.categoria && filtro.categoria !== 'todas') q = q.eq('categoria', filtro.categoria)

  const termo = (filtro.busca ?? '').replace(/[%_,()\\]/g, ' ').trim().slice(0, 80)
  if (termo) q = q.or(`descricao.ilike.%${termo}%,observacao.ilike.%${termo}%`)

  const { data, error } = await q.limit(2000)
  if (error) throw new Error(error.message)
  return (data ?? []).map(d => ({ ...d, valor: Number(d.valor) })) as Despesa[]
}

type Dados = {
  descricao: string
  categoria: CategoriaDespesa
  valor: number
  competencia: string
  status: StatusDespesa
  data_pagamento?: string | null
  observacao?: string | null
}

function validar(d: Dados) {
  const descricao = d.descricao?.trim()
  if (!descricao) throw new ErroUsuario('Informe a descrição.')
  if (!CATEGORIAS_DESPESA.includes(d.categoria)) throw new ErroUsuario('Categoria inválida.')
  if (!Number.isFinite(d.valor) || d.valor < 0) throw new ErroUsuario('Informe um valor válido.')
  if (!DATA_RE.test(d.competencia)) throw new ErroUsuario('Informe o mês de competência.')
  if (!['previsto', 'pago', 'cancelado'].includes(d.status)) throw new ErroUsuario('Situação inválida.')
  if (d.data_pagamento && !DATA_RE.test(d.data_pagamento)) throw new ErroUsuario('Data de pagamento inválida.')
  if (d.status === 'pago' && !d.data_pagamento) throw new ErroUsuario('Informe a data do pagamento.')
  return {
    descricao,
    categoria: d.categoria,
    valor: Math.round(d.valor * 100) / 100,
    competencia: d.competencia.slice(0, 7) + '-01',
    status: d.status,
    data_pagamento: d.status === 'pago' ? d.data_pagamento! : null,
    observacao: d.observacao?.trim() || null,
  }
}

export async function criarDespesa(dados: Dados) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { error } = await sb.from('despesas').insert({ ...validar(dados), origem: 'manual' })
    if (error) throw new Error(error.message)
    revalidatePath('/admin/financeiro/despesas')
    return {}
  })
}

export async function atualizarDespesa(id: string, dados: Dados) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data, error } = await sb
      .from('despesas')
      .update({ ...validar(dados), atualizado_em: new Date().toISOString() })
      .eq('id', id)
      .select('id')
    if (error) throw new Error(error.message)
    if (!data || data.length === 0) throw new ErroUsuario('Despesa não encontrada ou sem permissão.')
    revalidatePath('/admin/financeiro/despesas')
    return {}
  })
}

export async function marcarComoPaga(id: string, dataPagamento: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    if (!DATA_RE.test(dataPagamento)) throw new ErroUsuario('Data de pagamento inválida.')
    const { data, error } = await sb
      .from('despesas')
      .update({ status: 'pago', data_pagamento: dataPagamento, atualizado_em: new Date().toISOString() })
      .eq('id', id)
      .select('id')
    if (error) throw new Error(error.message)
    if (!data || data.length === 0) throw new ErroUsuario('Despesa não encontrada ou sem permissão.')
    revalidatePath('/admin/financeiro/despesas')
    return {}
  })
}

export async function excluirDespesa(id: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data, error } = await sb.from('despesas').delete().eq('id', id).select('id')
    if (error) throw new Error(error.message)
    if (!data || data.length === 0) throw new ErroUsuario('Despesa não encontrada ou sem permissão.')
    revalidatePath('/admin/financeiro/despesas')
    return {}
  })
}
