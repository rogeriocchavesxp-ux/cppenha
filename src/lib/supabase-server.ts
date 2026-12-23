import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'

export async function createSupabaseServer() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component — cookies serão setados pelo middleware
          }
        },
      },
    }
  )
}

export async function getSession() {
  const supabase = await createSupabaseServer()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export const getPerfil = cache(async () => {
  const session = await getSession()
  if (!session) return null

  // Perfil já consultado pelo proxy nesta mesma requisição (cabeçalho definido só por ele)
  try {
    const bruto = (await headers()).get('x-cpp-perfil')
    if (bruto) {
      const p = JSON.parse(decodeURIComponent(bruto))
      if (p && p.id === session.user.id && typeof p.papel === 'string') return p
    }
  } catch {
    // cabeçalho ausente ou inválido: consulta o banco
  }

  const supabase = await createSupabaseServer()
  const { data } = await supabase
    .from('perfis')
    .select('*')
    .eq('id', session.user.id)
    .single()

  if (!data) return null
  return data
})
