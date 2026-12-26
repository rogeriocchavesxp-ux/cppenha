import type { SupabaseClient } from '@supabase/supabase-js'

// Anos letivos que valem para "aluno em curso": o ano marcado como ativo e os seguintes.
// Se nenhum ano estiver marcado como ativo, vale qualquer ano (não bloqueia a operação).
export async function idsAnosVigentes(sb: SupabaseClient): Promise<string[]> {
  const { data } = await sb.from('anos_letivos').select('id, ano, ativo')
  const lista = data ?? []
  const ativo = lista.find(a => a.ativo)
  const minimo = ativo ? ativo.ano : 0
  return lista.filter(a => a.ano >= minimo).map(a => a.id as string)
}

type MatriculaComAno = { status: string; anos_letivos?: { ano: number; ativo: boolean } | null }

// Matrícula em curso: prefere a do ano marcado como ativo; sem ano ativo, a do ano mais recente.
export function escolherMatriculaVigente<T extends MatriculaComAno>(matriculas: T[] | null | undefined): T | undefined {
  const ativas = (matriculas ?? []).filter(m => m.status === 'ativa')
  return ativas.find(m => m.anos_letivos?.ativo)
    ?? [...ativas].sort((a, b) => (b.anos_letivos?.ano ?? 0) - (a.anos_letivos?.ano ?? 0))[0]
}
