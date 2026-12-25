'use server'

import { revalidatePath } from 'next/cache'
import { exigirGestor, executar, ErroUsuario } from '@/lib/gestor-financeiro'
import type { Parcelamento } from '@/types'

export type ParcelamentoResumo = Parcelamento & {
  favorecido_nome: string | null
  pagas: number
  previstas: number
  valor_pago: number
  restantes: number
  saldo: number
}

export async function listarParcelamentos(): Promise<ParcelamentoResumo[]> {
  const sb = await exigirGestor()
  const { data, error } = await sb
    .from('parcelamentos')
    .select('id, descricao, favorecido_id, total_parcelas, valor_parcela, primeira_competencia, observacao, ativo, favorecidos(nome)')
    .order('ativo', { ascending: false })
    .order('descricao')
  if (error) throw new Error(error.message)
  const { data: desp, error: e2 } = await sb
    .from('despesas').select('parcelamento_id, status, valor')
    .not('parcelamento_id', 'is', null).neq('status', 'cancelado').limit(5000)
  if (e2) throw new Error(e2.message)
  return (data ?? []).map((p: any) => {
    const doParc = (desp ?? []).filter(d => d.parcelamento_id === p.id)
    const pagas = doParc.filter(d => d.status === 'pago')
    const restantes = Math.max(p.total_parcelas - pagas.length, 0)
    const valor_parcela = Number(p.valor_parcela)
    return {
      id: p.id, descricao: p.descricao, favorecido_id: p.favorecido_id, total_parcelas: p.total_parcelas,
      valor_parcela, primeira_competencia: p.primeira_competencia, observacao: p.observacao, ativo: p.ativo,
      favorecido_nome: p.favorecidos?.nome ?? null,
      pagas: pagas.length,
      previstas: doParc.filter(d => d.status === 'previsto').length,
      valor_pago: pagas.reduce((s, d) => s + Number(d.valor), 0),
      restantes,
      saldo: Math.round(restantes * valor_parcela * 100) / 100,
    }
  })
}

type Dados = {
  descricao: string; favorecido_id?: string | null; total_parcelas: number; valor_parcela: number
  primeira_competencia?: string | null; observacao?: string; ativo?: boolean
}

function validar(d: Dados) {
  const descricao = d.descricao?.trim()
  if (!descricao) throw new ErroUsuario('Informe a descrição.')
  if (!Number.isInteger(d.total_parcelas) || d.total_parcelas < 1 || d.total_parcelas > 600) throw new ErroUsuario('Número de parcelas inválido.')
  if (!Number.isFinite(d.valor_parcela) || d.valor_parcela < 0) throw new ErroUsuario('Valor da parcela inválido.')
  if (d.primeira_competencia && !/^\d{4}-\d{2}(-\d{2})?$/.test(d.primeira_competencia)) throw new ErroUsuario('Competência inválida.')
  return {
    descricao, favorecido_id: d.favorecido_id || null, total_parcelas: d.total_parcelas,
    valor_parcela: Math.round(d.valor_parcela * 100) / 100,
    primeira_competencia: d.primeira_competencia ? d.primeira_competencia.slice(0, 7) + '-01' : null,
    observacao: d.observacao?.trim() || null, ativo: d.ativo ?? true,
  }
}

export async function criarParcelamento(d: Dados) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { error } = await sb.from('parcelamentos').insert(validar(d))
    if (error) throw new Error(error.message)
    revalidatePath('/admin/financeiro')
    return {}
  }, 'parcelamentos')
}

export async function atualizarParcelamento(id: string, d: Dados) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data, error } = await sb.from('parcelamentos').update(validar(d)).eq('id', id).select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new ErroUsuario('Parcelamento não encontrado.')
    revalidatePath('/admin/financeiro')
    return {}
  }, 'parcelamentos')
}

export async function excluirParcelamento(id: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { error } = await sb.from('parcelamentos').delete().eq('id', id)
    if (error) throw new Error(error.message)
    revalidatePath('/admin/financeiro')
    return {}
  }, 'parcelamentos')
}
