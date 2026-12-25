import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { AbasFinanceiro } from '@/components/financeiro/AbasFinanceiro'
import { ParcelamentosLista } from '@/components/financeiro/ParcelamentosLista'
import { listarParcelamentos } from '@/actions/parcelamentos'
import { listarFavorecidos } from '@/actions/favorecidos'

export default async function ParcelamentosPage() {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (!perfil.ativo || !['admin', 'secretaria'].includes(perfil.papel)) redirect('/')

  let erro: string | null = null
  const [parcelamentos, favorecidos] = await Promise.all([
    listarParcelamentos().catch((e: unknown) => { erro = e instanceof Error ? e.message : 'erro desconhecido'; return [] }),
    listarFavorecidos().catch(() => []),
  ])

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="Financeiro"
      descricao="Acompanhe o que já foi pago e o saldo devedor de cada parcelamento."
      breadcrumb={[{ label: 'Financeiro', href: '/admin/financeiro' }, { label: 'Parcelamentos' }]}
    >
      <AbasFinanceiro ativa="parcelamentos" />
      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>Não foi possível carregar: {erro}</p>}
      <ParcelamentosLista parcelamentos={parcelamentos} favorecidos={favorecidos.filter(f => f.ativo).map(f => ({ id: f.id, nome: f.nome }))} />
    </AppShell>
  )
}
