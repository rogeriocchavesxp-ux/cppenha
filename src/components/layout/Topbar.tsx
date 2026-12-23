'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Icone } from '@/components/ui/Icone'
import type { Papel } from '@/types'

const PAPEL_LABEL: Record<Papel, string> = {
  admin:       'Administrador',
  secretaria:  'Secretaria',
  coordenador: 'Coordenação',
  professor:   'Professor',
  pai:         'Responsável',
}

type Props = {
  titulo: string
  descricao?: string
  breadcrumb?: { label: string; href?: string }[]
  acao?: React.ReactNode
  papel: Papel
  nomeUsuario: string
  onAbrirMenu: () => void
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0][0].toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}

export function Topbar({ titulo, descricao, breadcrumb, acao, papel, nomeUsuario, onAbrirMenu }: Props) {
  const router = useRouter()

  async function handleLogout() {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <header
      className="flex items-center justify-between gap-4 px-4 md:px-8 py-4 shrink-0"
      style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border-soft)', minHeight: 76 }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onAbrirMenu}
          className="md:hidden cursor-pointer rounded-[var(--radius-sm)] p-2"
          aria-label="Abrir menu"
          style={{ color: 'var(--navy-900)', border: '1px solid var(--border)' }}
        >
          <Icone nome="menu" />
        </button>

        <div className="min-w-0">
          {breadcrumb && breadcrumb.length > 0 && (
            <nav aria-label="Você está em" className="flex items-center gap-1.5 mb-0.5 flex-wrap">
              {breadcrumb.map((item, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  {i > 0 && <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>/</span>}
                  {item.href ? (
                    <Link href={item.href} className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>
                      {item.label}
                    </Link>
                  ) : (
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          <h1
            className="truncate"
            style={{ color: 'var(--navy-900)', fontSize: 28, fontWeight: 600, lineHeight: 1.1 }}
          >
            {titulo}
          </h1>
          {descricao && (
            <p className="truncate mt-0.5" style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{descricao}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-4 shrink-0">
        {acao}
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex items-center justify-center rounded-full font-semibold"
            style={{ width: 38, height: 38, background: 'var(--navy-900)', color: 'var(--gold-300)', fontSize: 13 }}
          >
            {iniciais(nomeUsuario)}
          </span>
          <div className="hidden sm:block leading-tight">
            <p className="font-semibold truncate" style={{ color: 'var(--text-primary)', fontSize: 13.5, maxWidth: 180 }}>{nomeUsuario}</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{PAPEL_LABEL[papel]}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 text-xs font-semibold h-9 px-3 rounded-[var(--radius-sm)] transition-colors cursor-pointer hover:bg-[var(--surface-raised)]"
          style={{ color: 'var(--text-primary)', border: '1px solid var(--border)', background: 'var(--surface)' }}
        >
          <Icone nome="sair" tamanho={15} />
          <span className="hidden sm:inline">Sair</span>
        </button>
      </div>
    </header>
  )
}
