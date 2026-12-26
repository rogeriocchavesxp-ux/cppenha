'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { Card } from '@/components/ui/Card'
import { ExportarDespesasCsv } from '@/components/financeiro/ExportarDespesasCsv'
import { Input } from '@/components/ui/Input'
import { criarDespesa, atualizarDespesa, marcarComoPaga, excluirDespesa, anexarComprovante, removerComprovante, linkComprovante } from '@/actions/despesas'
import { CATEGORIAS_DESPESA } from '@/types'
import type { Despesa, CategoriaDespesa, StatusDespesa } from '@/types'

export type OpcaoLista = { id: string; nome: string; ativo: boolean }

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

type Listas = { favorecidos: OpcaoLista[]; parcelamentos: OpcaoLista[] }
type FormProps = { inicial?: Despesa; anoPadrao: number; onFim: () => void; listas: Listas }

function FormDespesa({ inicial, anoPadrao, onFim, listas }: FormProps) {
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
      favorecido_id: String(fd.get('favorecido_id') ?? '') || null,
      parcelamento_id: String(fd.get('parcelamento_id') ?? '') || null,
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="favorecido_id" className="font-semibold" style={{ fontSize: '12.5px' }}>Favorecido</label>
          <select id="favorecido_id" name="favorecido_id" defaultValue={inicial?.favorecido_id ?? ''} style={campo}>
            <option value="">— sem favorecido —</option>
            {listas.favorecidos.filter(f => f.ativo || f.id === inicial?.favorecido_id).map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="parcelamento_id" className="font-semibold" style={{ fontSize: '12.5px' }}>Parcelamento</label>
          <select id="parcelamento_id" name="parcelamento_id" defaultValue={inicial?.parcelamento_id ?? ''} style={campo}>
            <option value="">— não é parcela —</option>
            {listas.parcelamentos.filter(f => f.ativo || f.id === inicial?.parcelamento_id).map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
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

function Linha({ d, anoPadrao, listas }: { d: Despesa; anoPadrao: number; listas: Listas }) {
  const arquivo = useRef<HTMLInputElement>(null)
  const nomeFav = listas.favorecidos.find(f => f.id === d.favorecido_id)?.nome
  const nomeParc = listas.parcelamentos.find(f => f.id === d.parcelamento_id)?.nome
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

  function enviarArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0]
    e.target.value = ''
    if (!arq) return
    if (arq.size > 4 * 1024 * 1024) { setAviso('O arquivo passa de 4 MB.'); return }
    const fd = new FormData()
    fd.set('arquivo', arq)
    startTransition(async () => {
      const res = await anexarComprovante(d.id, fd)
      if (!res.ok) setAviso(res.erro)
      else { setAviso(null); router.refresh() }
    })
  }

  function verComprovante() {
    startTransition(async () => {
      const res = await linkComprovante(d.id)
      if (!res.ok) setAviso(res.erro)
      else { setAviso(null); window.open(res.url, '_blank', 'noopener') }
    })
  }

  function tirarComprovante() {
    if (!confirm('Remover o comprovante desta despesa?')) return
    startTransition(async () => {
      const res = await removerComprovante(d.id)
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
          <FormDespesa inicial={d} anoPadrao={anoPadrao} onFim={() => setEditando(false)} listas={listas} />
        </td>
      </tr>
    )
  }

  return (
    <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <td className="px-5 py-3">
        <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{d.descricao}</p>
        {(nomeFav || nomeParc) && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{[nomeFav, nomeParc && `parcelamento: ${nomeParc}`].filter(Boolean).join(' · ')}</p>}
        {d.observacao && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{d.observacao}</p>}
        {aviso && <p role="alert" className="text-xs mt-1" style={{ color: 'var(--red-600)' }}>{aviso}</p>}
      </td>
      <td className="px-5 py-3" style={{ color: 'var(--text-secondary)' }}>{d.categoria}</td>
      <td className="px-5 py-3" style={{ color: 'var(--text-secondary)' }}>{mesAno(d.competencia)}</td>
      <td className="px-5 py-3 text-right font-semibold" style={{ fontVariantNumeric: 'tabular-nums', color: d.status === 'cancelado' ? 'var(--text-muted)' : 'var(--text-primary)' }}>
        {brl(d.valor)}
      </td>
      <td className="px-5 py-3">
        <div className="flex flex-col items-start gap-1">
          <Badge variant={VARIANTE[d.status]}>{ROTULO[d.status]}</Badge>
          {d.status === 'pago' && (d.data_pagamento
            ? <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{dataBr(d.data_pagamento)}</span>
            : <span className="text-xs" style={{ color: 'var(--amber-600)' }}>data não informada</span>)}
          {d.comprovante_path && <span className="text-xs" style={{ color: 'var(--green-600)' }}>com comprovante</span>}
        </div>
      </td>
      <td className="px-3 py-3 sticky right-0" style={{ background: 'var(--surface)' }}>
        <input ref={arquivo} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={enviarArquivo} aria-label="Anexar comprovante" />
        <MenuAcoes carregando={isPending} itens={[
          { rotulo: 'Marcar como paga', onClick: pagar, oculto: d.status !== 'previsto' },
          { rotulo: 'Editar', onClick: () => setEditando(true) },
          { rotulo: 'Ver comprovante', onClick: verComprovante, oculto: !d.comprovante_path },
          { rotulo: d.comprovante_path ? 'Trocar comprovante' : 'Anexar comprovante', onClick: () => arquivo.current?.click() },
          { rotulo: 'Remover comprovante', onClick: tirarComprovante, oculto: !d.comprovante_path },
          { rotulo: 'Excluir', onClick: excluir, perigo: true, separador: true },
        ]} />
      </td>
    </tr>
  )
}

export function DespesasTabela({ despesas, anoPadrao, listas, filtros }: { despesas: Despesa[]; anoPadrao: number; listas: Listas; filtros?: React.ReactNode }) {
  const [novo, setNovo] = useState(false)

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div>{filtros}</div>
        <div className="flex items-center gap-2">
          <ExportarDespesasCsv despesas={despesas} nome={`despesas-${anoPadrao}`} />
          {!novo && <Button size="sm" onClick={() => setNovo(true)}>+ Nova despesa</Button>}
        </div>
      </div>
      {novo && (
        <Card className="mb-5">
          <h2 className="mb-3">Nova despesa</h2>
          <FormDespesa anoPadrao={anoPadrao} onFim={() => setNovo(false)} listas={listas} />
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
                {despesas.map(d => <Linha key={d.id} d={d} anoPadrao={anoPadrao} listas={listas} />)}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
