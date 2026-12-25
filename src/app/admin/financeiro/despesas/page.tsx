import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { listarDespesas } from '@/actions/despesas'
import { listarFavorecidos } from '@/actions/favorecidos'
import { listarParcelamentos } from '@/actions/parcelamentos'
import { FiltrosDespesas } from '@/components/financeiro/FiltrosDespesas'
import { AbasFinanceiro } from '@/components/financeiro/AbasFinanceiro'
import { ExportarDespesasCsv } from '@/components/financeiro/ExportarDespesasCsv'
import { DespesasTabela } from '@/components/financeiro/DespesasTabela'
import { CATEGORIAS_DESPESA } from '@/types'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const ANOS = [2026, 2027, 2028]

type Props = { searchParams: Promise<{ ano?: string; mes?: string; status?: string; categoria?: string; busca?: string }> }

export default async function DespesasPage({ searchParams }: Props) {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (!perfil.ativo || !['admin', 'secretaria'].includes(perfil.papel)) redirect('/')

  const sp = await searchParams
  const anoAtual = new Date().getFullYear()
  const ano = ANOS.includes(Number(sp.ano)) ? Number(sp.ano) : ANOS.includes(anoAtual) ? anoAtual : 2026
  const mes = Number(sp.mes) >= 1 && Number(sp.mes) <= 12 ? Number(sp.mes) : 0
  const status = ['pago', 'previsto', 'cancelado'].includes(sp.status ?? '') ? sp.status! : 'todos'
  const categoria = (CATEGORIAS_DESPESA as readonly string[]).includes(sp.categoria ?? '') ? sp.categoria! : 'todas'

  const busca = (sp.busca ?? '').slice(0, 80)

  let erro: string | null = null
  const despesas = await listarDespesas({ ano, mes: mes || undefined, status, categoria, busca })
    .catch((e: unknown) => { erro = e instanceof Error ? e.message : 'erro desconhecido'; return [] })

  const [favs, parcs] = await Promise.all([listarFavorecidos().catch(() => []), listarParcelamentos().catch(() => [])])
  const listas = {
    favorecidos: favs.map(f => ({ id: f.id, nome: f.nome, ativo: f.ativo })),
    parcelamentos: parcs.map(p => ({ id: p.id, nome: p.descricao, ativo: p.ativo })),
  }

  const validas = despesas.filter(d => d.status !== 'cancelado')
  const pago = validas.filter(d => d.status === 'pago').reduce((s, d) => s + d.valor, 0)
  const previsto = validas.filter(d => d.status === 'previsto').reduce((s, d) => s + d.valor, 0)

  const porMes = MESES.map((_, i) => {
    const doMes = validas.filter(d => Number(d.competencia.slice(5, 7)) === i + 1)
    return {
      pago: doMes.filter(d => d.status === 'pago').reduce((s, d) => s + d.valor, 0),
      previsto: doMes.filter(d => d.status === 'previsto').reduce((s, d) => s + d.valor, 0),
    }
  })

  const kpis = [
    { rotulo: 'Pago', valor: brl(pago), cor: 'var(--green-600)' },
    { rotulo: 'Previsto (a pagar)', valor: brl(previsto), cor: 'var(--amber-600)' },
    { rotulo: 'Total do período', valor: brl(pago + previsto), cor: 'var(--navy-900)' },
    { rotulo: 'Lançamentos', valor: String(despesas.length), cor: 'var(--navy-900)' },
  ]

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="Financeiro"
      descricao="Receitas (mensalidades) e despesas do colégio."
      breadcrumb={[{ label: 'Financeiro', href: '/admin/financeiro' }, { label: 'Despesas' }]}
    >
      <AbasFinanceiro ativa="despesas" />
      {erro && (
        <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>
          Não foi possível carregar as despesas: {erro}
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {kpis.map(k => (
          <Card key={k.rotulo}>
            <p className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>{k.rotulo}</p>
            <p className="font-title text-[22px] sm:text-[30px] font-bold mt-1 leading-none break-words" style={{ color: k.cor, fontVariantNumeric: 'tabular-nums' }}>{k.valor}</p>
          </Card>
        ))}
      </div>

      <Card padding="none" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{ano}</th>
                {MESES.map(m => <th key={m} className="text-right px-3 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{m}</th>)}
              </tr>
            </thead>
            <tbody>
              {(['pago', 'previsto'] as const).map(chave => (
                <tr key={chave} style={{ borderTop: '1px solid var(--border-soft)' }}>
                  <td className="px-5 py-2 font-medium">{chave === 'pago' ? 'Pago' : 'Previsto'}</td>
                  {porMes.map((m, i) => (
                    <td key={i} className="px-3 py-2 text-right whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums', color: m[chave] ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                      {m[chave] ? m[chave].toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <FiltrosDespesas ano={ano} mes={mes} status={status} categoria={categoria} anos={ANOS} busca={busca} />
        <ExportarDespesasCsv despesas={despesas} nome={`despesas-${ano}`} />
      </div>

      <DespesasTabela despesas={despesas} anoPadrao={ano} listas={listas} />
    </AppShell>
  )
}
