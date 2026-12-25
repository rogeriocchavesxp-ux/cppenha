'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'

export type ItemAcao = {
  rotulo: string
  onClick?: () => void
  href?: string
  perigo?: boolean
  desabilitado?: boolean
  oculto?: boolean
  separador?: boolean
}

type Props = { itens: ItemAcao[]; rotulo?: string; carregando?: boolean }

const LARGURA = 208

// Menu de ações da linha (três pontinhos). Padrão do sistema para Editar, Excluir etc.
export function MenuAcoes({ itens, rotulo = 'Ações', carregando }: Props) {
  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const visiveis = itens.filter(i => !i.oculto)

  const fechar = useCallback((devolverFoco = false) => {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }, [])

  function abrir() {
    const r = botao.current?.getBoundingClientRect()
    if (!r) return
    const altura = visiveis.length * 38 + 12
    const abaixo = window.innerHeight - r.bottom >= altura + 8
    setPos({
      top: abaixo ? r.bottom + 4 : Math.max(8, r.top - altura - 4),
      left: Math.min(Math.max(8, r.right - LARGURA), window.innerWidth - LARGURA - 8),
    })
    setAberto(true)
  }

  useEffect(() => {
    if (!aberto) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus()
    const fora = (e: MouseEvent) => {
      const t = e.target as Node
      if (!menu.current?.contains(t) && !botao.current?.contains(t)) fechar()
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); fechar(true) }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const els = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])]
        const i = els.indexOf(document.activeElement as HTMLElement)
        els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus()
      }
    }
    const rolar = () => fechar()
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    window.addEventListener('scroll', rolar, true)
    window.addEventListener('resize', rolar)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
      window.removeEventListener('scroll', rolar, true)
      window.removeEventListener('resize', rolar)
    }
  }, [aberto, fechar])

  if (!visiveis.length) return null

  const estiloItem = (i: ItemAcao): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', width: '100%', textAlign: 'left', padding: '9px 14px', fontSize: 13.5, fontWeight: 500,
    color: i.perigo ? 'var(--red-600)' : 'var(--text-primary)', background: 'transparent', cursor: i.desabilitado ? 'not-allowed' : 'pointer',
    opacity: i.desabilitado ? 0.5 : 1,
  })

  return (
    <div className="flex justify-end">
      <button
        ref={botao} type="button" aria-label={rotulo} aria-haspopup="menu" aria-expanded={aberto} aria-controls={aberto ? id : undefined}
        disabled={carregando} onClick={() => (aberto ? fechar() : abrir())}
        className="flex items-center justify-center rounded-md cursor-pointer disabled:opacity-50 hover:bg-black/5 [@media(pointer:coarse)]:!w-11 [@media(pointer:coarse)]:!h-11"
        style={{ width: 32, height: 32, color: 'var(--text-secondary)', background: aberto ? 'var(--border-soft)' : 'transparent' }}
      >
        {carregando
          ? <span style={{ fontSize: 12 }}>…</span>
          : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>}
      </button>
      {aberto && pos && createPortal(
        <div
          ref={menu} id={id} role="menu" aria-label={rotulo}
          style={{
            position: 'fixed', top: pos.top, left: pos.left, width: LARGURA, zIndex: 1000, padding: '6px 0',
            background: 'var(--surface)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md, 10px)', boxShadow: 'var(--shadow-pop)',
          }}
        >
          {visiveis.map((i, n) => (
            <div key={`${i.rotulo}-${n}`}>
              {i.separador && n > 0 && <div style={{ borderTop: '1px solid var(--border-soft)', margin: '4px 0' }} />}
              {i.href && !i.desabilitado ? (
                <Link href={i.href} role="menuitem" style={estiloItem(i)} className="hover:bg-black/5" onClick={() => fechar()}>{i.rotulo}</Link>
              ) : (
                <button
                  type="button" role="menuitem" disabled={i.desabilitado} style={estiloItem(i)} className="hover:bg-black/5"
                  onClick={() => { fechar(); i.onClick?.() }}
                >{i.rotulo}</button>
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}
