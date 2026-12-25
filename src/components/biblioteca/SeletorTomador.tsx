'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { listarTomadores } from '@/actions/biblioteca'
import type { Tomador } from '@/types'

const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Escolha numa lista fechada do cadastro. Não existe campo para digitar nome novo.
export function SeletorTomador({ valor, onChange }: { valor: Tomador | null; onChange: (t: Tomador | null) => void }) {
  const [todos, setTodos] = useState<Tomador[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tipo, setTipo] = useState<'aluno' | 'colaborador'>('aluno')
  const [filtro, setFiltro] = useState('')

  useEffect(() => {
    if (valor || todos) return
    listarTomadores().then(setTodos).catch(() => setErro('Não foi possível carregar a lista de alunos.'))
  }, [valor, todos])

  const visiveis = useMemo(() => {
    const f = norm(filtro.trim())
    return (todos ?? []).filter(t => t.tipo === tipo && (!f || norm(t.nome).includes(f))).slice(0, 8)
  }, [todos, tipo, filtro])

  if (valor) {
    return (
      <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-md text-sm" style={{ border: '1px solid var(--border)', background: 'var(--surface)' }}>
        <span><strong>{valor.nome}</strong> <span style={{ color: 'var(--text-secondary)' }}>· {valor.detalhe}</span></span>
        <button type="button" className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--navy-900)' }} onClick={() => { onChange(null); setFiltro('') }}>Trocar</button>
      </div>
    )
  }

  const tabStyle = (ativo: boolean): React.CSSProperties => ({
    padding: '4px 12px', fontSize: 12.5, fontWeight: 600, borderRadius: 6, cursor: 'pointer',
    background: ativo ? 'var(--navy-900)' : 'transparent', color: ativo ? '#fff' : 'var(--text-secondary)',
  })

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1" role="tablist" aria-label="Tipo de pessoa">
        <button type="button" role="tab" aria-selected={tipo === 'aluno'} style={tabStyle(tipo === 'aluno')} onClick={() => setTipo('aluno')}>Aluno</button>
        <button type="button" role="tab" aria-selected={tipo === 'colaborador'} style={tabStyle(tipo === 'colaborador')} onClick={() => setTipo('colaborador')}>Colaborador</button>
      </div>
      <input
        value={filtro} onChange={e => setFiltro(e.target.value)} disabled={!todos}
        placeholder={todos ? `Filtrar ${tipo === 'aluno' ? 'alunos' : 'colaboradores'} cadastrados…` : 'Carregando cadastro…'}
        aria-label="Filtrar pessoas cadastradas"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '0 12px', height: 40, fontSize: 14 }}
      />
      {erro && <p role="alert" className="text-xs" style={{ color: 'var(--red-600)' }}>{erro}</p>}
      {todos && (
        visiveis.length > 0 ? (
          <ul className="rounded-md overflow-hidden" style={{ border: '1px solid var(--border)' }}>
            {visiveis.map(t => (
              <li key={`${t.tipo}-${t.id}`}>
                <button type="button" onClick={() => onChange(t)} className="w-full text-left px-3 py-2 text-sm cursor-pointer hover:bg-black/5" style={{ borderBottom: '1px solid var(--border-soft)' }}>
                  {t.nome} <span style={{ color: 'var(--text-secondary)' }}>· {t.detalhe}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {tipo === 'aluno'
              ? <>Nenhum aluno com matrícula ativa encontrado. Só é possível escolher quem já está no cadastro. <Link href="/secretaria/alunos" className="underline font-semibold">Ver Alunos</Link></>
              : 'Nenhum colaborador encontrado.'}
          </p>
        )
      )}
    </div>
  )
}
