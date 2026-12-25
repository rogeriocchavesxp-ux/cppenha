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
