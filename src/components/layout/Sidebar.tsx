'use client'

import { MarcaCPP } from '@/components/brand/MarcaCPP'
import { Icone } from '@/components/ui/Icone'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Papel, NavItem } from '@/types'

const NAV_ITEMS: (NavItem & { icone: string })[] = [
  // Admin / Secretaria
  { label: 'Dashboard',     icone: 'dashboard',     href: '/admin',              roles: ['admin'] },
  { label: 'Dashboard',     icone: 'dashboard',     href: '/secretaria',         roles: ['secretaria'] },
  { label: 'Alunos',        icone: 'alunos',        href: '/secretaria/alunos',  roles: ['admin', 'secretaria'] },
  { label: 'Turmas',        icone: 'turmas',        href: '/secretaria/turmas',  roles: ['admin', 'secretaria'] },
  { label: 'Pré-matrículas', icone: 'prematriculas', href: '/secretaria/pre-matriculas', roles: ['admin', 'secretaria'] },
  { label: 'Biblioteca',    icone: 'biblioteca',    href: '/secretaria/biblioteca', roles: ['admin', 'secretaria'] },
  { label: 'Matrículas',    icone: 'matriculas',    href: '/secretaria/matriculas', roles: ['admin', 'secretaria'] },
  // Coordenação
  { label: 'Dashboard',     icone: 'dashboard',     href: '/coordenacao',        roles: ['coordenador'] },
  { label: 'Disciplinas',   icone: 'disciplinas',   href: '/coordenacao/disciplinas', roles: ['admin', 'coordenador'] },
  // Professor
  { label: 'Minhas Turmas', icone: 'turmas',        href: '/professor',          roles: ['professor'] },
  { label: 'Notas',         icone: 'notas',         href: '/professor/notas',    roles: ['professor'] },
  { label: 'Chamada',       icone: 'chamada',       href: '/professor/chamada',  roles: ['professor'] },
  // Pais
  { label: 'Início',        icone: 'inicio',        href: '/pais',               roles: ['pai'] },
  { label: 'Boletim',       icone: 'boletim',       href: '/pais/boletim',       roles: ['pai'] },
  { label: 'Frequência',    icone: 'frequencia',    href: '/pais/frequencia',    roles: ['pai'] },
  { label: 'Financeiro',    icone: 'financeiro',    href: '/pais/financeiro',    roles: ['pai'] },
  // Compartilhados
  { label: 'WhatsApp',      icone: 'whatsapp',      href: '/secretaria/whatsapp', roles: ['admin', 'secretaria'] },
  { label: 'Comunicados',   icone: 'comunicados',   href: '/comunicados',        roles: ['admin', 'secretaria', 'coordenador', 'professor', 'pai'] },
  { label: 'Calendário',    icone: 'calendario',    href: '/calendario',         roles: ['admin', 'secretaria', 'coordenador', 'professor', 'pai'] },
  // Admin
  { label: 'Financeiro',    icone: 'financeiro',    href: '/admin/financeiro',   roles: ['admin', 'secretaria'] },
  { label: 'Colaboradores', icone: 'colaboradores', href: '/admin/colaboradores',roles: ['admin'] },
  { label: 'Configurações', icone: 'configuracoes', href: '/admin/configuracoes',roles: ['admin'] },
]

type Props = {
  papel: Papel
  nomeUsuario: string
  recolhido: boolean
  gavetaAberta: boolean
  onAlternarRecolhido: () => void
  onFecharGaveta: () => void
}

export function Sidebar({ papel, recolhido, gavetaAberta, onAlternarRecolhido, onFecharGaveta }: Props) {
  const pathname = usePathname()
  const items = NAV_ITEMS.filter(i => i.roles.includes(papel))
  const estreita = recolhido && !gavetaAberta
  const correspondentes = items.filter(i => pathname === i.href || pathname.startsWith(i.href + '/'))
  const hrefAtivo = correspondentes.sort((a, b) => b.href.length - a.href.length)[0]?.href

  return (
    <>
      {gavetaAberta && (
        <div
          className="fixed inset-0 z-30 md:hidden"
          style={{ background: 'rgba(7,27,53,0.55)' }}
          onClick={onFecharGaveta}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navegação principal"
        style={{
          background: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--sidebar-border)',
          width: estreita ? 76 : 264,
          transition: 'width 180ms ease, transform 180ms ease',
        }}
        className={`flex flex-col shrink-0 h-screen z-40 fixed md:sticky top-0 left-0 ${gavetaAberta ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div
          className="flex items-center shrink-0"
          style={{
            borderBottom: '1px solid var(--sidebar-border)',
            padding: estreita ? '18px 0' : '20px 20px',
            justifyContent: estreita ? 'center' : 'space-between',
            minHeight: 88,
          }}
        >
          {estreita ? (
            <MarcaCPP fundo="escuro" tamanho="icone" />
          ) : (
            <>
              <MarcaCPP fundo="escuro" tamanho="barra" />
              <button
                type="button"
                onClick={onFecharGaveta}
                className="md:hidden cursor-pointer"
                aria-label="Fechar menu"
                style={{ color: 'var(--sidebar-text)' }}
              >
                <Icone nome="fechar" />
              </button>
            </>
          )}
        </div>

        {!estreita && (
          <p
            className="px-5 pt-4 pb-1 uppercase"
            style={{ color: 'rgba(255,255,255,0.45)', fontSize: 10.5, letterSpacing: '0.14em', fontWeight: 600 }}
          >
            Sistema de Gestão Escolar
          </p>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-1">
          {items.map(item => {
            const ativo = item.href === hrefAtivo
            return (
              <Link
                key={item.href}
                href={item.href}
                title={estreita ? item.label : undefined}
                onClick={onFecharGaveta}
                className="flex items-center rounded-[var(--radius-sm)] text-sm font-medium transition-colors hover:bg-white/5"
                style={{
                  gap: 12,
                  height: 42,
                  padding: estreita ? 0 : '0 12px',
                  justifyContent: estreita ? 'center' : 'flex-start',
                  color: ativo ? 'var(--navy-900)' : 'var(--sidebar-text)',
                  background: ativo ? 'var(--gold-500)' : undefined,
                  fontWeight: ativo ? 600 : 500,
                }}
              >
                <Icone nome={item.icone} />
                {!estreita && <span className="truncate">{item.label}</span>}
              </Link>
            )
          })}
        </nav>

        <div
          className="hidden md:flex shrink-0"
          style={{ borderTop: '1px solid var(--sidebar-border)', padding: 12, justifyContent: estreita ? 'center' : 'flex-end' }}
        >
          <button
            type="button"
            onClick={onAlternarRecolhido}
            aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
            title={recolhido ? 'Expandir menu' : 'Recolher menu'}
            className="flex items-center justify-center rounded-[var(--radius-sm)] cursor-pointer hover:bg-white/5"
            style={{ width: 36, height: 36, color: 'var(--sidebar-text)' }}
          >
            <Icone nome={recolhido ? 'expandir' : 'recolher'} />
          </button>
        </div>
      </aside>
    </>
  )
}
