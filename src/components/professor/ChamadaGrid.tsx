'use client'

import { useState } from 'react'
import { salvarChamada } from '@/actions/frequencias'
import { Button } from '@/components/ui/Button'

type AlunoFreq = {
  matricula_id: string
  aluno: { id: string; nome_completo: string; matricula: string | null }
  frequencia: { id?: string; presente: boolean; justificada: boolean } | null
}

type Props = {
  alunos: AlunoFreq[]
  disciplinaId: string
  data: string
}

type Situacao = 'idle' | 'saving' | 'saved' | 'error'

export function ChamadaGrid({ alunos, disciplinaId, data }: Props) {
  const [rows, setRows] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(alunos.map(a => [a.matricula_id, a.frequencia?.presente ?? true])),
  )
  const [situacao, setSituacao] = useState<Situacao>('idle')
  const [alterada, setAlterada] = useState(false)
  const [registrada, setRegistrada] = useState(() => alunos.every(a => a.frequencia))

  function handleToggle(matriculaId: string) {
    setRows(r => ({ ...r, [matriculaId]: !r[matriculaId] }))
    setAlterada(true)
    setSituacao('idle')
  }

  async function handleSalvar() {
    setSituacao('saving')
    try {
      await salvarChamada(
        disciplinaId,
        data,
        alunos.map(a => ({ matricula_id: a.matricula_id, presente: rows[a.matricula_id] })),
      )
      setAlterada(false)
      setRegistrada(true)
      setSituacao('saved')
    } catch {
      setSituacao('error')
    }
  }

  const presentes = Object.values(rows).filter(Boolean).length
  const total = alunos.length

  return (
    <div>
      {/* Resumo */}
      <div className="flex items-center gap-4 mb-4 text-sm">
        <span style={{ color: 'var(--text-muted)' }}>
          <span className="font-semibold" style={{ color: 'var(--green-600)' }}>{presentes}</span> presentes
        </span>
        <span style={{ color: 'var(--text-muted)' }}>
          <span className="font-semibold" style={{ color: 'var(--red-600)' }}>{total - presentes}</span> ausentes
        </span>
        <span style={{ color: 'var(--text-muted)' }}>{total} total</span>
      </div>

      <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border)' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: 'var(--surface-raised)', borderBottom: '1px solid var(--border-soft)' }}>
              <th className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Aluno
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-center" style={{ color: 'var(--text-muted)' }}>
                Presença
              </th>
            </tr>
          </thead>
          <tbody>
            {alunos.map((a, i) => {
              const row = rows[a.matricula_id]
              const isLast = i === alunos.length - 1
              return (
                <tr
                  key={a.matricula_id}
                  style={{ borderBottom: isLast ? 'none' : '1px solid var(--border-soft)' }}
                >
                  <td className="px-5 py-3">
                    <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
                      {a.aluno.nome_completo}
                    </p>
                    {a.aluno.matricula && (
                      <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                        {a.aluno.matricula}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggle(a.matricula_id)}
                      disabled={situacao === 'saving'}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors"
                      style={{
                        background: row ? 'var(--green-100)' : 'var(--red-100)',
                        color:      row ? 'var(--green-700)' : 'var(--red-700)',
                        border:     `2px solid ${row ? 'var(--green-400)' : 'var(--red-400)'}`,
                        fontSize:   '16px',
                      }}
                      title={row ? 'Presente — clique para marcar ausente' : 'Ausente — clique para marcar presente'}
                    >
                      {row ? '✓' : '✗'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-end gap-3 mt-4">
        <span
          className="text-xs"
          role="status"
          style={{ color: situacao === 'error' ? 'var(--red-600)' : 'var(--text-muted)' }}
        >
          {situacao === 'error' ? 'Não foi possível salvar. Tente novamente.'
            : alterada ? 'Alterações não salvas.'
            : situacao === 'saved' ? 'Chamada salva.'
            : registrada ? 'Chamada já registrada.'
            : 'Chamada ainda não salva.'}
        </span>
        <Button onClick={handleSalvar} loading={situacao === 'saving'}>Salvar chamada</Button>
      </div>
    </div>
  )
}
