import { createSupabaseServer } from '@/lib/supabase-server'
import type { Resultado } from '@/types'

export class ErroUsuario extends Error {}

export async function exigirGestor() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) {
    throw new ErroUsuario('Sem permissão para gerenciar o financeiro.')
  }
  return sb
}

export async function executar<T extends object>(fn: () => Promise<T>, rotulo = 'financeiro'): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error(`[${rotulo}]`, msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}
