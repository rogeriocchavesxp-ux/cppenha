import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { AbasFinanceiro } from '@/components/financeiro/AbasFinanceiro'
import { FavorecidosLista } from '@/components/financeiro/FavorecidosLista'
import { listarFavorecidos } from '@/actions/favorecidos'

export default async function FavorecidosPage() {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (!perfil.ativo || !['admin', 'secretaria'].includes(perfil.papel)) redirect('/')

  let erro: string | null = null
  const favorecidos = await listarFavorecidos().catch((e: unknown) => { erro = e instanceof Error ? e.message : 'erro desconhecido'; return [] })

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="Financeiro"
      descricao="Fornecedores, colaboradores e prestadores que recebem pagamentos."
      breadcrumb={[{ label: 'Financeiro', href: '/admin/financeiro' }, { label: 'Favorecidos' }]}
    >
      <AbasFinanceiro ativa="favorecidos" />
      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>Não foi possível carregar: {erro}</p>}
      <FavorecidosLista favorecidos={favorecidos} />
    </AppShell>
  )
}
