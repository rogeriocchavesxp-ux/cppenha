'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import { CATEGORIAS_DESPESA } from '@/types'
import { exigirGestor, executar, ErroUsuario } from '@/lib/gestor-financeiro'
import type { Despesa, Resultado, CategoriaDespesa, StatusDespesa } from '@/types'

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/

export async function listarDespesas(filtro: { ano: number; mes?: number; status?: string; categoria?: string; busca?: string }): Promise<Despesa[]> {
  const sb = await exigirGestor()
  let q = sb
    .from('despesas')
    .select('id, descricao, categoria, valor, competencia, data_pagamento, status, origem, observacao, favorecido_id, parcelamento_id, comprovante_path')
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
  favorecido_id?: string | null
  parcelamento_id?: string | null
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
    favorecido_id: d.favorecido_id && UUID_RE.test(d.favorecido_id) ? d.favorecido_id : null,
    parcelamento_id: d.parcelamento_id && UUID_RE.test(d.parcelamento_id) ? d.parcelamento_id : null,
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
    const { data: atual } = await sb.from('despesas').select('comprovante_path').eq('id', id).maybeSingle()
    if (atual?.comprovante_path) await sb.storage.from('comprovantes').remove([atual.comprovante_path])
    const { data, error } = await sb.from('despesas').delete().eq('id', id).select('id')
    if (error) throw new Error(error.message)
    if (!data || data.length === 0) throw new ErroUsuario('Despesa não encontrada ou sem permissão.')
    revalidatePath('/admin/financeiro/despesas')
    return {}
  })
}

const BUCKET = 'comprovantes'
const MAX_BYTES = 4 * 1024 * 1024

function tipoPorAssinatura(b: Uint8Array): { ext: string; mime: string } | null {
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return { ext: 'pdf', mime: 'application/pdf' }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', mime: 'image/png' }
  return null
}

export async function anexarComprovante(id: string, fd: FormData) {
  return executar(async () => {
    const sb = await exigirGestor()
    if (!UUID_RE.test(id)) throw new ErroUsuario('Despesa inválida.')
    const arq = fd.get('arquivo')
    if (!(arq instanceof File) || arq.size === 0) throw new ErroUsuario('Escolha um arquivo.')
    if (arq.size > MAX_BYTES) throw new ErroUsuario('O arquivo passa de 4 MB.')
    const bytes = new Uint8Array(await arq.arrayBuffer())
    const tipo = tipoPorAssinatura(bytes)
    if (!tipo) throw new ErroUsuario('Envie um PDF, JPG ou PNG.')
    const { data: atual } = await sb.from('despesas').select('id, comprovante_path').eq('id', id).maybeSingle()
    if (!atual) throw new ErroUsuario('Despesa não encontrada.')
    const caminho = `${id}/${Date.now()}.${tipo.ext}`
    const { error: eUp } = await sb.storage.from(BUCKET).upload(caminho, bytes, { contentType: tipo.mime })
    if (eUp) throw new Error(eUp.message)
    const { error } = await sb.from('despesas').update({ comprovante_path: caminho, atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) {
      await sb.storage.from(BUCKET).remove([caminho])
      throw new Error(error.message)
    }
    if (atual.comprovante_path) await sb.storage.from(BUCKET).remove([atual.comprovante_path])
    revalidatePath('/admin/financeiro/despesas')
    return {}
  }, 'despesas')
}

export async function removerComprovante(id: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data: atual } = await sb.from('despesas').select('comprovante_path').eq('id', id).maybeSingle()
    if (!atual?.comprovante_path) throw new ErroUsuario('Esta despesa não tem comprovante.')
    const { error } = await sb.from('despesas').update({ comprovante_path: null, atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
    await sb.storage.from(BUCKET).remove([atual.comprovante_path])
    revalidatePath('/admin/financeiro/despesas')
    return {}
  }, 'despesas')
}

export async function linkComprovante(id: string) {
  return executar(async () => {
    const sb = await exigirGestor()
    const { data: atual } = await sb.from('despesas').select('comprovante_path').eq('id', id).maybeSingle()
    if (!atual?.comprovante_path) throw new ErroUsuario('Esta despesa não tem comprovante.')
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(atual.comprovante_path, 120)
    if (error || !data) throw new Error(error?.message ?? 'não foi possível abrir o arquivo')
    return { url: data.signedUrl }
  }, 'despesas')
}
