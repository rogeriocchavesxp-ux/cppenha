'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { devolverLivro, renovarEmprestimo, cancelarReserva } from '@/actions/biblioteca'
import type { EmprestimoLivro, ReservaLivro } from '@/types'

const dataBr = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR')
const somarDias = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10)
const Th = ({ children }: { children: React.ReactNode }) => <th className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{children}</th>

export function TabelaEmprestimos({ itens, historico }: { itens: EmprestimoLivro[]; historico: boolean }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [renovando, setRenovando] = useState<string | null>(null)
  const [prazo, setPrazo] = useState('')

  function rodar(fn: () => Promise<{ ok: boolean; erro?: string }>, depois?: () => void) {
    iniciar(async () => {
      try {
        const r = await fn()
        if (!r.ok) { setErro(r.erro ?? 'Não foi possível concluir.'); return }
        setErro(null); depois?.(); router.refresh()
      } catch { setErro('Não foi possível concluir. Tente novamente.') }
    })
  }

  return (
    <>
      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-4" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <Card padding="none">
        {itens.length === 0 ? (
          <p className="text-sm py-12 text-center" style={{ color: 'var(--text-muted)' }}>{historico ? 'Nenhum empréstimo registrado.' : 'Nenhum livro emprestado no momento.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><Th>Livro</Th><Th>Quem</Th><Th>Emprestado</Th><Th>Devolver até</Th><Th>Situação</Th><Th>{''}</Th></tr></thead>
              <tbody>
                {itens.map(e => (
                  <tr key={e.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                    <td className="px-5 py-3 font-medium">{e.titulo}<p className="text-xs font-normal" style={{ color: 'var(--text-secondary)' }}>Tombo {e.tombo}</p></td>
                    <td className="px-5 py-3">{e.tomador_nome}<p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{e.tomador_tipo === 'aluno' ? `Aluno${e.tomador_turma ? ' · ' + e.tomador_turma : ''}` : 'Colaborador'}</p></td>
                    <td className="px-5 py-3 whitespace-nowrap">{dataBr(e.emprestado_em)}</td>
                    <td className="px-5 py-3 whitespace-nowrap">{dataBr(e.prazo_devolucao)}</td>
                    <td className="px-5 py-3">
                      {e.devolvido_em ? <Badge variant="default">Devolvido em {dataBr(e.devolvido_em)}</Badge>
                        : e.atrasado ? <Badge variant="danger">{e.dias_atraso} dia(s) de atraso</Badge> : <Badge variant="success">No prazo</Badge>}
                    </td>
                    <td className="px-5 py-3">
                      {!e.devolvido_em && (renovando === e.id ? (
                        <span className="flex gap-2 items-center">
                          <input type="date" value={prazo} min={somarDias(1)} onChange={x => setPrazo(x.target.value)} aria-label="Novo prazo" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: '4px 8px', fontSize: 13 }} />
                          <Button size="sm" loading={pendente} onClick={() => rodar(() => renovarEmprestimo(e.id, prazo), () => setRenovando(null))}>Renovar</Button>
                          <button type="button" className="text-xs cursor-pointer" onClick={() => setRenovando(null)}>Cancelar</button>
                        </span>
                      ) : (
                        <span className="flex gap-2 items-center justify-end">
                          <Button size="sm" loading={pendente} onClick={() => rodar(() => devolverLivro(e.id))}>Devolvido</Button>
                          <MenuAcoes itens={[{ rotulo: 'Renovar prazo', onClick: () => { setRenovando(e.id); setPrazo(somarDias(14)); setErro(null) } }]} />
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}

export function TabelaReservas({ itens }: { itens: ReservaLivro[] }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  return (
    <>
      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-4" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <Card padding="none">
        {itens.length === 0 ? (
          <p className="text-sm py-12 text-center" style={{ color: 'var(--text-muted)' }}>Nenhuma reserva ativa.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><Th>Livro</Th><Th>Quem reservou</Th><Th>Reservado em</Th><Th>Situação</Th><Th>{''}</Th></tr></thead>
              <tbody>
                {itens.map(r => (
                  <tr key={r.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                    <td className="px-5 py-3 font-medium">{r.titulo}</td>
                    <td className="px-5 py-3">{r.tomador_nome}<p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{r.tomador_tipo === 'aluno' ? 'Aluno' : 'Colaborador'}</p></td>
                    <td className="px-5 py-3 whitespace-nowrap">{new Date(r.criado_em).toLocaleDateString('pt-BR')}</td>
                    <td className="px-5 py-3">{r.disponivel_agora ? <Badge variant="success">Exemplar disponível</Badge> : <Badge variant="warning">Aguardando devolução</Badge>}</td>
                    <td className="px-5 py-3">
                      <MenuAcoes carregando={pendente} itens={[{ rotulo: 'Cancelar reserva', perigo: true, onClick: () => iniciar(async () => {
                        try { const x = await cancelarReserva(r.id); if (!x.ok) setErro(x.erro); else { setErro(null); router.refresh() } } catch { setErro('Não foi possível cancelar.') }
                      }) }]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
