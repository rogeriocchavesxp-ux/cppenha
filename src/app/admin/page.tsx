import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { createSupabaseServer } from '@/lib/supabase-server'
import { resumoFinanceiro } from '@/actions/mensalidades'

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default async function AdminPage() {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')

  const sb = await createSupabaseServer()

  const [
    { count: totalAlunos },
    { count: totalTurmas },
    { data: preMats },
    financeiro,
    { data: alunosAtivos },
    { data: comResp },
    { count: rascunhos },
    { count: aClassificar },
  ] = await Promise.all([
    sb.from('alunos').select('id', { count: 'exact', head: true }).eq('ativo', true),
    sb.from('turmas').select('id', { count: 'exact', head: true }),
    sb.from('pre_matriculas').select('status').limit(5000),
    resumoFinanceiro().catch(() => ({ totalPago: 0, qtdPendente: 0, qtdAtrasado: 0, valorPendente: 0, total: 0 })),
    sb.from('alunos').select('id').eq('ativo', true).limit(5000),
    sb.from('responsaveis').select('aluno_id').limit(10000),
    sb.from('comunicados').select('id', { count: 'exact', head: true }).eq('rascunho', true),
    sb.from('despesas').select('id', { count: 'exact', head: true }).eq('categoria', 'A classificar').neq('status', 'cancelado'),
  ])

  const contar = (st: string) => (preMats ?? []).filter(p => p.status === st).length
  const preAbertas = (preMats ?? []).filter(p => !['matriculado', 'desistiu'].includes(p.status)).length
  const aguardando = contar('aguardando_pagamento')
  const comResponsavel = new Set((comResp ?? []).map(r => r.aluno_id))
  const semResponsavel = (alunosAtivos ?? []).filter(a => !comResponsavel.has(a.id)).length

  const kpis = [
    { label: 'Alunos ativos',    valor: String(totalAlunos ?? 0), href: '/secretaria/alunos' },
    { label: 'Turmas',           valor: String(totalTurmas ?? 0), href: '/secretaria/turmas' },
    { label: 'Pré-matrículas',   valor: String(preAbertas),       href: '/secretaria/pre-matriculas', nota: `${contar('matriculado')} matriculado(s)` },
    { label: 'Atrasadas',        valor: String(financeiro.qtdAtrasado), href: '/admin/financeiro?status=atrasado', destaque: financeiro.qtdAtrasado > 0, nota: 'mensalidades' },
  ]

  const atencao = [
    { n: financeiro.qtdAtrasado, texto: 'mensalidade(s) atrasada(s)', href: '/admin/financeiro?status=atrasado' },
    { n: semResponsavel, texto: 'aluno(s) ativo(s) sem responsável cadastrado', href: '/secretaria/alunos' },
    { n: aguardando, texto: 'pré-matrícula(s) aguardando pagamento', href: '/secretaria/pre-matriculas?status=aguardando_pagamento' },
    { n: rascunhos ?? 0, texto: 'comunicado(s) em rascunho', href: '/comunicados?situacao=rascunho' },
    { n: aClassificar ?? 0, texto: 'despesa(s) a classificar', href: '/admin/financeiro/despesas?categoria=A%20classificar' },
  ].filter(i => i.n > 0)

  return (
    <AppShell papel={perfil.papel} nomeUsuario={perfil.nome} titulo="Dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {kpis.map(kpi => (
          <Link key={kpi.label} href={kpi.href}>
            <Card className="hover:border-[var(--gold-500)] transition-colors cursor-pointer">
              <p className="text-xs font-semibold uppercase truncate" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                {kpi.label}
              </p>
              <p
                className="text-[36px] font-bold mt-1 leading-none"
                style={{ color: kpi.destaque ? 'var(--red-600)' : 'var(--navy-900)', fontVariantNumeric: 'tabular-nums' }}
              >
                {kpi.valor}
              </p>
              <p className="text-xs mt-2 h-4" style={{ color: 'var(--text-muted)' }}>{kpi.nota ?? ''}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mb-6">
        <h2 className="text-[16px] font-semibold mb-3" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans), Inter, sans-serif' }}>Precisa de atenção</h2>
        {atencao.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--green-600)' }}>Tudo em dia: nenhuma pendência no momento.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {atencao.map(i => (
              <li key={i.texto}>
                <Link href={i.href} className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-[var(--surface-raised)] transition-colors text-sm">
                  <span className="inline-flex items-center justify-center min-w-8 h-6 px-2 rounded-full text-xs font-bold" style={{ background: 'var(--amber-100)', color: 'var(--amber-600)' }}>{i.n}</span>
                  <span style={{ color: 'var(--text-primary)' }}>{i.texto}</span>
                  <span className="ml-auto" style={{ color: 'var(--text-muted)' }} aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Resumo financeiro */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card>
          <h2 className="text-[16px] font-semibold mb-4" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans), Inter, sans-serif' }}>
            Financeiro
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Recebido</p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: 'var(--green-600)', fontVariantNumeric: 'tabular-nums' }}>
                {fmt(financeiro.totalPago)}
              </p>
            </div>
            <div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>A receber (pendentes e atrasadas)</p>
              <p
                className="text-2xl font-bold mt-0.5"
                style={{ color: financeiro.valorPendente > 0 ? 'var(--red-600)' : 'var(--green-600)', fontVariantNumeric: 'tabular-nums' }}
              >
                {fmt(financeiro.valorPendente)}
              </p>
            </div>
            <div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Mensalidades atrasadas</p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: financeiro.qtdAtrasado > 0 ? 'var(--red-600)' : 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                {financeiro.qtdAtrasado}
              </p>
            </div>
            <div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Mensalidades lançadas</p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                {financeiro.total}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link
              href="/admin/financeiro"
              className="text-xs font-medium"
              style={{ color: 'var(--navy-500)' }}
            >
              Ver módulo financeiro →
            </Link>
          </div>
        </Card>

        <Card>
          <h2 className="text-[16px] font-semibold mb-4" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans), Inter, sans-serif' }}>
            Acesso Rápido
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Nova Matrícula',  href: '/secretaria/matriculas/nova' },
              { label: 'Novo Aluno',      href: '/secretaria/alunos/novo' },
              { label: 'Gerar Mensalidades', href: '/admin/financeiro?acao=gerar' },
              { label: 'Comunicados',     href: '/comunicados' },
            ].map((a, i) => (
              <Link
                key={a.label}
                href={a.href}
                className="text-xs font-semibold h-10 inline-flex items-center justify-center px-3 rounded-md text-center"
                style={i === 0
                  ? { background: 'var(--navy-900)', color: '#fff' }
                  : { background: 'var(--surface)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
              >
                {a.label}
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  )
}
