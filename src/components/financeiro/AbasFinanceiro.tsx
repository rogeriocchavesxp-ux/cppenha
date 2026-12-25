import Link from 'next/link'

const ABAS = [
  { chave: 'receitas', rotulo: 'Receitas', href: '/admin/financeiro' },
  { chave: 'despesas', rotulo: 'Despesas', href: '/admin/financeiro/despesas' },
  { chave: 'parcelamentos', rotulo: 'Parcelamentos', href: '/admin/financeiro/parcelamentos' },
  { chave: 'favorecidos', rotulo: 'Favorecidos', href: '/admin/financeiro/favorecidos' },
] as const

export function AbasFinanceiro({ ativa }: { ativa: typeof ABAS[number]['chave'] }) {
  return (
    <nav aria-label="Seções do financeiro" className="flex gap-1 mb-6" style={{ borderBottom: '1px solid var(--border-soft)' }}>
      {ABAS.map(a => {
        const atual = a.chave === ativa
        return (
          <Link
            key={a.chave}
            href={a.href}
            aria-current={atual ? 'page' : undefined}
            className="px-4 py-2.5 text-sm font-semibold -mb-px"
            style={{
              color: atual ? 'var(--navy-900)' : 'var(--text-secondary)',
              borderBottom: `2px solid ${atual ? 'var(--gold-500)' : 'transparent'}`,
            }}
          >
            {a.rotulo}
          </Link>
        )
      })}
    </nav>
  )
}
