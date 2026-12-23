'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { criarDespesa, atualizarDespesa, marcarComoPaga, excluirDespesa } from '@/actions/despesas'
import { CATEGORIAS_DESPESA } from '@/types'
import type { Despesa, CategoriaDespesa, StatusDespesa } from '@/types'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const mesAno = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '')
const dataBr = (iso: string | null) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR') : '—')
const hoje = () => new Date().toISOString().slice(0, 10)

const campo: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  borderRadius: '6px', padding: '0 12px', height: '40px', fontSize: '14px', width: '100%', outline: 'none',
}

const VARIANTE: Record<StatusDespesa, 'success' | 'warning' | 'default'> = { pago: 'success', previsto: 'warning', cancelado: 'default' }
const ROTULO: Record<StatusDespesa, string> = { pago: 'Paga', previsto: 'Prevista', cancelado: 'Cancelada' }

type FormProps = { inicial?: Despesa; anoPadrao: number; onFim: () => void }

function FormDespesa({ inicial, anoPadrao, onFim }: FormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [status, setStatus] = useState<StatusDespesa>(inicial?.status ?? 'previsto')

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const dados = {
      descricao: String(fd.get('descricao') ?? ''),
      categoria: fd.get('categoria') as CategoriaDespesa,
      valor: Number(String(fd.get('valor') ?? '').replace(',', '.')),
      competencia: `${String(fd.get('competencia') ?? '')}-01`,
      status,
      data_pagamento: status === 'pago' ? String(fd.get('data_pagamento') ?? '') : null,
      observacao: String(fd.get('observacao') ?? ''),
    }
    startTransition(async () => {
      try {
        const res = inicial ? await atualizarDespesa(inicial.id, dados) : await criarDespesa(dados)
        if (!res.ok) { setErro(res.erro); return }
        setErro(null)
        onFim()
        router.refresh()
      } catch {
        setErro('Não foi possível salvar. Tente novamente.')
      }
    })
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <Input label="Descrição *" name="descricao" defaultValue={inicial?.descricao} required autoComplete="off" />
        </div>
        <Input label="Valor (R$) *" name="valor" inputMode="decimal" defaultValue={inicial ? String(inicial.valor).replace('.', ',') : ''} required autoComplete="off" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="categoria" className="font-semibold" style={{ fontSize: '12.5px' }}>Categoria *</label>
          <select id="categoria" name="categoria" defaultValue={inicial?.categoria ?? 'A classificar'} style={campo}>
            {CATEGORIAS_DESPESA.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input label="Competência *" name="competencia" type="month" defaultValue={inicial ? inicial.competencia.slice(0, 7) : `${anoPadrao}-${hoje().slice(5, 7)}`} required />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="font-semibold" style={{ fontSize: '12.5px' }}>Situação *</label>
          <select id="status" value={status} onChange={e => setStatus(e.target.value as StatusDespesa)} style={campo}>
            <option value="previsto">Prevista</option>
            <option value="pago">Paga</option>
            <option value="cancelado">Cancelada</option>
          </select>
        </div>
        {status === 'pago' && (
          <Input label="Data do pagamento *" name="data_pagamento" type="date" defaultValue={inicial?.data_pagamento ?? hoje()} required />
        )}
        <div className={status === 'pago' ? '' : 'md:col-span-2'}>
          <Input label="Observação" name="observacao" defaultValue={inicial?.observacao ?? ''} autoComplete="off" />
        </div>
      </div>
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={isPending}>{inicial ? 'Salvar alterações' : 'Lançar despesa'}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onFim}>Cancelar</Button>
      </div>
    </form>
  )
}

function Linha({ d, anoPadrao }: { d: Despesa; anoPadrao: number }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editando, setEditando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  function pagar() {
    const data = prompt(`Data do pagamento de "${d.descricao}" (AAAA-MM-DD):`, hoje())
    if (!data) return
    startTransition(async () => {
      const res = await marcarComoPaga(d.id, data.trim())
      if (!res.ok) setAviso(res.erro)
      else { setAviso(null); router.refresh() }
    })
  }

  function excluir() {
    if (!confirm(`Excluir a despesa "${d.descricao}" (${brl(d.valor)})? Esta ação não pode ser desfeita.`)) return
    startTransition(async () => {
      const res = await excluirDespesa(d.id)
      if (!res.ok) setAviso(res.erro)
      else { setAviso(null); router.refresh() }
    })
  }

  if (editando) {
    return (
      <tr style={{ borderBottom: '1px solid var(--border-soft)', background: 'var(--surface-raised)' }}>
        <td className="px-5 py-4" colSpan={6}>
          <FormDespesa inicial={d} anoPadrao={anoPadrao} onFim={() => setEditando(false)} />
        </td>
      </tr>
    )
  }

  const botao = 'text-xs font-medium cursor-pointer disabled:opacity-50'
  return (
    <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <td className="px-5 py-3">
        <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{d.descricao}</p>
        {d.observacao && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{d.observacao}</p>}
        {aviso && <p role="alert" className="text-xs mt-1" style={{ color: 'var(--red-600)' }}>{aviso}</p>}
      </td>
      <td className="px-5 py-3" style={{ color: 'var(--text-secondary)' }}>{d.categoria}</td>
      <td className="px-5 py-3" style={{ color: 'var(--text-secondary)' }}>{mesAno(d.competencia)}</td>
      <td className="px-5 py-3 text-right font-semibold" style={{ fontVariantNumeric: 'tabular-nums', color: d.status === 'cancelado' ? 'var(--text-muted)' : 'var(--text-primary)' }}>
        {brl(d.valor)}
      </td>
      <td className="px-5 py-3">
        <Badge variant={VARIANTE[d.status]}>{ROTULO[d.status]}</Badge>
        {d.status === 'pago' && <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{dataBr(d.data_pagamento)}</p>}
      </td>
      <td className="px-5 py-3">
        <div className="flex gap-3 justify-end whitespace-nowrap">
          {d.status === 'previsto' && <button onClick={pagar} disabled={isPending} className={botao} style={{ color: 'var(--green-600)' }}>Marcar paga</button>}
          <button onClick={() => setEditando(true)} disabled={isPending} className={botao} style={{ color: 'var(--navy-700)' }}>Editar</button>
          <button onClick={excluir} disabled={isPending} className={botao} style={{ color: 'var(--red-600)' }}>Excluir</button>
        </div>
      </td>
    </tr>
  )
}

export function DespesasTabela({ despesas, anoPadrao }: { despesas: Despesa[]; anoPadrao: number }) {
  const [novo, setNovo] = useState(false)

  return (
    <>
      <div className="flex justify-end mb-4">
        {!novo && <Button size="sm" onClick={() => setNovo(true)}>+ Nova despesa</Button>}
      </div>
      {novo && (
        <Card className="mb-5">
          <h2 className="mb-3">Nova despesa</h2>
          <FormDespesa anoPadrao={anoPadrao} onFim={() => setNovo(false)} />
        </Card>
      )}

      <Card padding="none">
        {despesas.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nenhuma despesa encontrada para este filtro.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                  {['Descrição', 'Categoria', 'Competência', 'Valor', 'Situação', ''].map((h, i) => (
                    <th key={i} className={`px-5 py-3 text-xs font-semibold ${h === 'Valor' ? 'text-right' : 'text-left'}`} style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {despesas.map(d => <Linha key={d.id} d={d} anoPadrao={anoPadrao} />)}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
