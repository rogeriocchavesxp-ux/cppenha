'use server'

import { revalidatePath } from 'next/cache'
import { exigirGestor, executar, ErroUsuario } from '@/lib/gestor-financeiro'
import { soDigitos, cpfValido, cnpjValido } from '@/lib/documento'
import type { Favorecido, TipoFavorecido } from '@/types'

const TIPOS: TipoFavorecido[] = ['fornecedor', 'colaborador', 'prestador', 'orgao', 'outro']

export async function listarFavorecidos(): Promise<(Favorecido & { qtd_despesas: number })[]> {
  const sb = await exigirGestor()
  const { data, error } = await sb.from('favorecidos').select('id, nome, tipo, documento, observacao, ativo').order('nome')
  if (error) throw new Error(error.message)
  const { data: uso } = await sb.from('despesas').select('favorecido_id').not('favorecido_id', 'is', null).limit(5000)
  const cont = new Map<string, number>()
  for (const u of uso ?? []) cont.set(u.favorecido_id, (cont.get(u.favorecido_id) ?? 0) + 1)
  return (data ?? []).map(f => ({ ...f, qtd_despesas: cont.get(f.id) ?? 0 })) as (Favorecido & { qtd_despesas: number })[]
}

type Dados = { nome: string; tipo: TipoFavorecido; documento?: string; observacao?: string; ativo?: boolean }

function validar(d: Dados) {
  const nome = d.nome?.trim()
  if (!nome) throw new ErroUsuario('Informe o nome.')
  if (!TIPOS.includes(d.tipo)) throw new ErroUsuario('Tipo inválido.')
  const doc = soDigitos(d.documento ?? '')
  if (doc && !(cpfValido(doc) || cnpjValido(doc))) throw new ErroUsuario('CPF ou CNPJ inválido.')
  return { nome, tipo: d.tipo, documento: doc || null, observacao: d.observacao?.trim() || null, ativo: d.ativo ?? true }
}

function traduzir(msg: string) {
  return msg.includes('favorecidos_documento_uk') ? new ErroUsuario('Já existe um favorecido com este CPF/CNPJ.') : new Error(msg)
}

export async function criarFavorecido(d: Dados) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data, error } = await sb.from('favorecidos').insert(validar(d)).select('id').single()
    if (error) throw traduzir(error.message)
    revalidatePath('/admin/financeiro')
    return { id: data.id as string }
  }, 'favorecidos')
}

export async function atualizarFavorecido(id: string, d: Dados) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data, error } = await sb.from('favorecidos').update(validar(d)).eq('id', id).select('id')
    if (error) throw traduzir(error.message)
    if (!data?.length) throw new ErroUsuario('Favorecido não encontrado.')
    revalidatePath('/admin/financeiro')
    return {}
  }, 'favorecidos')
}

export async function excluirFavorecido(id: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { count } = await sb.from('despesas').select('id', { count: 'exact', head: true }).eq('favorecido_id', id)
    if (count) throw new ErroUsuario(`Este favorecido tem ${count} despesa(s) vinculada(s). Marque-o como inativo em vez de excluir.`)
    const { error } = await sb.from('favorecidos').delete().eq('id', id)
    if (error) throw new Error(error.message)
    revalidatePath('/admin/financeiro')
    return {}
  }, 'favorecidos')
}

export type CompraFavorecido = {
  id: string
  descricao: string
  categoria: string
  competencia: string
  data_pagamento: string | null
  status: string
  valor: number
}

export async function comprasDoFavorecido(id: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ErroUsuario('Favorecido inválido.')
    const { data, error } = await sb
      .from('despesas')
      .select('id, descricao, categoria, competencia, data_pagamento, status, valor')
      .eq('favorecido_id', id)
      .order('competencia', { ascending: false })
      .order('descricao')
      .limit(1000)
    if (error) throw new Error(error.message)
    const compras: CompraFavorecido[] = (data ?? []).map(d => ({ ...d, valor: Number(d.valor) }))
    return { compras }
  }, 'favorecidos')
}
