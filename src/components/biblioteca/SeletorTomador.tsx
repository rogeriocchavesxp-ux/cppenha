'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { buscarTomadores } from '@/actions/biblioteca'
import type { Tomador } from '@/types'

export function SeletorTomador({ valor, onChange }: { valor: Tomador | null; onChange: (t: Tomador | null) => void }) {
  const [termo, setTermo] = useState('')
  const [lista, setLista] = useState<Tomador[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()

  function buscar() {
    setErro(null)
    iniciar(async () => {
      try { setLista(await buscarTomadores(termo)) } catch { setErro('Não foi possível buscar.'); setLista(null) }
    })
  }

  if (valor) {
    return (
      <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-md text-sm" style={{ background: 'var(--surface-2, var(--bg))', border: '1px solid var(--border)' }}>
        <span><strong>{valor.nome}</strong> <span style={{ color: 'var(--text-secondary)' }}>· {valor.detalhe}</span></span>
        <button type="button" className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--navy-900)' }} onClick={() => { onChange(null); setLista(null) }}>Trocar</button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={termo} onChange={e => setTermo(e.target.value)} placeholder="Nome do aluno ou colaborador…" aria-label="Buscar pessoa"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); buscar() } }}
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '0 12px', height: 40, fontSize: 14, flex: 1 }}
        />
        <Button type="button" size="sm" variant="secondary" loading={pendente} onClick={buscar}>Buscar</Button>
      </div>
      {erro && <p role="alert" className="text-xs" style={{ color: 'var(--red-600)' }}>{erro}</p>}
      {lista && lista.length === 0 && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Ninguém encontrado (mínimo 2 letras; só ativos).</p>}
      {lista && lista.length > 0 && (
        <ul className="rounded-md overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          {lista.map(t => (
            <li key={`${t.tipo}-${t.id}`}>
              <button type="button" onClick={() => onChange(t)} className="w-full text-left px-3 py-2 text-sm cursor-pointer" style={{ borderBottom: '1px solid var(--border-soft)' }}>
                {t.nome} <span style={{ color: 'var(--text-secondary)' }}>· {t.detalhe}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
