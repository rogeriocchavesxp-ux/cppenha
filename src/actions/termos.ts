'use server'

import { createSupabaseServer } from '@/lib/supabase-server'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { VERSAO_TERMOS } from '@/lib/termos'
import type { Resultado } from '@/types'

export async function aceitarTermos(): Promise<Resultado<object>> {
  try {
    const sb = await createSupabaseServer()
    const { data: { user }, error } = await sb.auth.getUser()
    if (error || !user) return { ok: false, erro: 'Sessão expirada. Entre novamente.' }
    const admin = createSupabaseAdmin()
    const { data: perfil } = await admin.from('perfis').select('papel, ativo').eq('id', user.id).single()
    if (!perfil?.ativo || perfil.papel !== 'pai') return { ok: false, erro: 'Ação não disponível para este usuário.' }
    const { error: e2 } = await admin
      .from('perfis')
      .update({ termos_aceitos_em: new Date().toISOString(), termos_versao: VERSAO_TERMOS })
      .eq('id', user.id)
    if (e2) return { ok: false, erro: 'Não foi possível registrar o aceite.' }
    return { ok: true }
  } catch (e) {
    console.error('[termos]', e instanceof Error ? e.message : e)
    return { ok: false, erro: 'Falha no servidor. Tente novamente.' }
  }
}
