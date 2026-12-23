'use client'

import { useEffect, useState } from 'react'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import type { Papel } from '@/types'

type Props = {
  papel: Papel
  nomeUsuario: string
  titulo: string
  descricao?: string
  breadcrumb?: { label: string; href?: string }[]
  acao?: React.ReactNode
  children: React.ReactNode
}

const CHAVE = 'cpp-menu-recolhido'

export function AppShell({ papel, nomeUsuario, titulo, descricao, breadcrumb, acao, children }: Props) {
  const [recolhido, setRecolhido] = useState(false)
  const [gaveta, setGaveta] = useState(false)

  useEffect(() => {
    setRecolhido(localStorage.getItem(CHAVE) === '1')
  }, [])

  function alternarRecolhido() {
    setRecolhido(v => {
      localStorage.setItem(CHAVE, v ? '0' : '1')
      return !v
    })
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--background)' }}>
      <Sidebar
        papel={papel}
        nomeUsuario={nomeUsuario}
        recolhido={recolhido}
        gavetaAberta={gaveta}
        onAlternarRecolhido={alternarRecolhido}
        onFecharGaveta={() => setGaveta(false)}
      />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar
          titulo={titulo}
          descricao={descricao}
          breadcrumb={breadcrumb}
          acao={acao}
          papel={papel}
          nomeUsuario={nomeUsuario}
          onAbrirMenu={() => setGaveta(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto w-full" style={{ maxWidth: 1280 }}>
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
