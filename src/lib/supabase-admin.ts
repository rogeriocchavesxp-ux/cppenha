import { createClient } from '@supabase/supabase-js'

// Privilégio total no banco. Importar somente em ações de servidor ou route handlers,
// nunca em componentes cliente, e sempre depois de checar quem está pedindo.
export function createSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Serviço de acesso não configurado no servidor.')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
