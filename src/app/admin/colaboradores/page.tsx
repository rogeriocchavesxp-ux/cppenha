import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { listarColaboradores } from '@/actions/colaboradores'
import { ColaboradoresTable } from '@/components/admin/ColaboradoresTable'

export default async function ColaboradoresPage() {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')

  let erroCarregar: string | null = null
  const colaboradores = await listarColaboradores().catch((e: unknown) => {
    erroCarregar = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[colaboradores] listar', erroCarregar)
    return []
  })

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="Colaboradores"
      breadcrumb={[{ label: 'Admin', href: '/admin' }, { label: 'Colaboradores' }]}
    >
      <ColaboradoresTable colaboradores={colaboradores} currentUserId={perfil.id} erroCarregar={erroCarregar} />
    </AppShell>
  )
}
