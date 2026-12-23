import { createSupabaseServer } from '@/lib/supabase-server'

// Confere no servidor, com o token validado pelo Supabase, que quem pede é um administrador ativo.
export async function exigirAdmin() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new Error('Sessão expirada. Entre novamente.')

  const { data: perfil } = await sb
    .from('perfis')
    .select('id, papel, ativo')
    .eq('id', user.id)
    .single()

  if (!perfil || !perfil.ativo || perfil.papel !== 'admin') {
    throw new Error('Apenas administradores podem executar esta ação.')
  }
  return { id: user.id, sb }
}
