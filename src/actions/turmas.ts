'use server'

import { createSupabaseServer } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import type { NivelEnsino, Turno } from '@/types'

const NIVEIS: NivelEnsino[] = ['infantil', 'fundamental_1', 'fundamental_2', 'medio']
const TURNOS: Turno[] = ['manha', 'tarde', 'integral']

function validarTurma(d: Partial<{ nome: string; serie: string; nivel: NivelEnsino; turno: Turno; capacidade: number }>) {
  if (d.nome !== undefined && !d.nome.trim()) throw new Error('Informe o nome da turma.')
  if (d.serie !== undefined && !d.serie.trim()) throw new Error('Informe a série.')
  if (d.nivel !== undefined && !NIVEIS.includes(d.nivel)) throw new Error('Nível inválido.')
  if (d.turno !== undefined && !TURNOS.includes(d.turno)) throw new Error('Turno inválido.')
  if (d.capacidade !== undefined && (!Number.isInteger(d.capacidade) || d.capacidade < 1 || d.capacidade > 60)) {
    throw new Error('A capacidade deve ser um número inteiro entre 1 e 60.')
  }
}

export async function criarTurma(data: {
  nome: string
  serie: string
  nivel: NivelEnsino
  turno: Turno
  capacidade: number
  ano_letivo_id: string
}) {
  validarTurma(data)
  if (!data.ano_letivo_id) throw new Error('Selecione o ano letivo.')
  const supabase = await createSupabaseServer()
  const { data: turma, error } = await supabase
    .from('turmas')
    .insert({ ...data, nome: data.nome.trim(), serie: data.serie.trim() })
    .select()
    .single()

  if (error) throw new Error(error.message)
  revalidatePath('/secretaria/turmas')
  return turma
}

export async function atualizarTurma(id: string, data: Partial<{
  nome: string
  serie: string
  nivel: NivelEnsino
  turno: Turno
  capacidade: number
}>) {
  validarTurma(data)
  const supabase = await createSupabaseServer()
  const { data: alteradas, error } = await supabase
    .from('turmas')
    .update({
      ...data,
      ...(data.nome !== undefined && { nome: data.nome.trim() }),
      ...(data.serie !== undefined && { serie: data.serie.trim() }),
    })
    .eq('id', id)
    .select('id')
  if (error) throw new Error(error.message)
  if (!alteradas || alteradas.length === 0) throw new Error('Turma não encontrada ou sem permissão para alterar.')
  revalidatePath('/secretaria/turmas')
  revalidatePath(`/secretaria/turmas/${id}`)
}

export async function excluirTurma(id: string) {
  const supabase = await createSupabaseServer()
  const { error } = await supabase.from('turmas').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/secretaria/turmas')
}

export async function listarTurmas(anoLetivoId?: string) {
  const supabase = await createSupabaseServer()
  let query = supabase
    .from('turmas')
    .select('*, anos_letivos(ano)')
    .order('nome')

  if (anoLetivoId) query = query.eq('ano_letivo_id', anoLetivoId)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function listarAnosLetivos() {
  const supabase = await createSupabaseServer()
  const { data, error } = await supabase
    .from('anos_letivos')
    .select('*')
    .order('ano', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function criarAnoLetivo(data: {
  ano: number
  inicio: string
  termino: string
  ativo?: boolean
}) {
  const supabase = await createSupabaseServer()

  if (data.ativo) {
    await supabase.from('anos_letivos').update({ ativo: false }).neq('id', '0')
  }

  const { data: ano, error } = await supabase
    .from('anos_letivos')
    .insert(data)
    .select()
    .single()

  if (error) throw new Error(error.message)
  revalidatePath('/secretaria')
  return ano
}

export async function ativarAnoLetivo(id: string) {
  const supabase = await createSupabaseServer()
  await supabase.from('anos_letivos').update({ ativo: false }).neq('id', '0')
  await supabase.from('anos_letivos').update({ ativo: true }).eq('id', id)
  revalidatePath('/secretaria')
}
