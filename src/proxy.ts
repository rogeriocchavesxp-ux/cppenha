import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseMiddleware } from '@/lib/supabase-middleware'
import type { Papel } from '@/types'

// Rotas públicas que não precisam de autenticação
const PUBLIC_ROUTES = ['/', '/auth/callback', '/auth/confirmar', '/recuperar-senha', '/api/webhook/botconversa']

// Prefixo de cada portal e os papéis permitidos
const PORTAL_ROLES: Record<string, Papel[]> = {
  '/admin':      ['admin'],
  '/admin/financeiro': ['admin', 'secretaria'],
  '/secretaria': ['admin', 'secretaria'],
  '/coordenacao':['admin', 'secretaria', 'coordenador'],
  '/professor':  ['admin', 'secretaria', 'coordenador', 'professor'],
  '/pais':       ['pai'],
}

// Rota padrão por papel após login
const PAPEL_HOME: Record<Papel, string> = {
  admin:       '/admin',
  secretaria:  '/secretaria',
  coordenador: '/coordenacao',
  professor:   '/professor',
  pai:         '/pais',
}

const CABECALHO_PERFIL = 'x-cpp-perfil'

function redirecionar(url: URL, origem: NextResponse) {
  const destino = NextResponse.redirect(url)
  origem.cookies.getAll().forEach(c => destino.cookies.set(c))
  return destino
}

// Repassa às páginas o perfil já consultado aqui (evita repetir a consulta em cada tela).
// O cabeçalho é sempre descartado se vier do navegador; só o proxy o define.
function liberar(request: NextRequest, middleware: ReturnType<typeof createSupabaseMiddleware>, perfil?: unknown) {
  const headers = new Headers(request.headers)
  headers.delete(CABECALHO_PERFIL)
  if (perfil) headers.set(CABECALHO_PERFIL, encodeURIComponent(JSON.stringify(perfil)))
  const resposta = NextResponse.next({ request: { headers } })
  middleware.response.cookies.getAll().forEach(c => resposta.cookies.set(c))
  return resposta
}

export async function proxy(request: NextRequest) {
  const middleware = createSupabaseMiddleware(request)
  const { supabase } = middleware
  const { data: { session } } = await supabase.auth.getSession()
  const path = request.nextUrl.pathname

  // Senha temporária definida pelo administrador: só libera o sistema depois de trocá-la
  if (session?.user.user_metadata?.trocar_senha === true && !path.startsWith('/definir-senha') && !path.startsWith('/auth/')) {
    return redirecionar(new URL('/definir-senha', request.url), middleware.response)
  }

  // Rota pública → deixa passar
  if (PUBLIC_ROUTES.some(r => path === r || path.startsWith(r + '/'))) {
    // Se já logado e for para a página principal, redireciona para o portal
    if (session && path === '/') {
      const { data: perfil } = await supabase
        .from('perfis')
        .select('papel, ativo')
        .eq('id', session.user.id)
        .single()

      const papel = perfil?.papel as Papel | undefined
      if (perfil?.ativo && papel && PAPEL_HOME[papel]) {
        return redirecionar(new URL(PAPEL_HOME[papel], request.url), middleware.response)
      }
      // sem perfil → deixa renderizar o login normalmente
      return liberar(request, middleware)
    }
    return liberar(request, middleware)
  }

  // Sem sessão → redireciona para login
  if (!session) {
    const loginUrl = new URL('/', request.url)
    loginUrl.searchParams.set('redirect', path)
    return redirecionar(loginUrl, middleware.response)
  }

  // Busca o papel do usuário
  const { data: perfil } = await supabase
    .from('perfis')
    .select('*')
    .eq('id', session.user.id)
    .single()

  // Usuário sem perfil ou inativo
  if (!perfil || !perfil.ativo) {
    return redirecionar(new URL('/?erro=acesso_negado', request.url), middleware.response)
  }

  const papel = perfil.papel as Papel

  // Verifica permissão para o portal solicitado
  // Vale a regra do prefixo mais específico (ex.: /admin/financeiro libera a secretaria)
  const portal = Object.entries(PORTAL_ROLES)
    .filter(([prefix]) => path === prefix || path.startsWith(prefix + '/'))
    .sort((a, b) => b[0].length - a[0].length)[0]
  if (portal && !portal[1].includes(papel)) {
    return redirecionar(new URL(PAPEL_HOME[papel], request.url), middleware.response)
  }

  // Responsável que ainda não aceitou os termos: só vê a página de aceite.
  // (null explícito = pendente; coluna inexistente = regra desligada)
  if (papel === 'pai' && perfil.termos_aceitos_em === null && !path.startsWith('/pais/termos')) {
    return redirecionar(new URL('/pais/termos', request.url), middleware.response)
  }

  return liberar(request, middleware, perfil)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
