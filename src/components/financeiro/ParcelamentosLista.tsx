'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { criarParcelamento, atualizarParcelamento, excluirParcelamento } from '@/actions/parcelamentos'
import type { ParcelamentoResumo } from '@/actions/parcelamentos'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const campo: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  borderRadius: '6px', padding: '0 12px', height: '40px', fontSize: '14px', width: '100%', outline: 'none',
}
type Fav = { id: string; nome: string }

function Form({ inicial, favorecidos, onFim }: { inicial?: ParcelamentoResumo; favorecidos: Fav[]; onFim: () => void }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const dados = {
      descricao: String(fd.get('descricao') ?? ''),
      favorecido_id: String(fd.get('favorecido_id') ?? '') || null,
      total_parcelas: Number(fd.get('total_parcelas')),
      valor_parcela: Number(String(fd.get('valor_parcela') ?? '').replace(',', '.')),
      primeira_competencia: String(fd.get('primeira_competencia') ?? '') || null,
      observacao: String(fd.get('observacao') ?? ''),
      ativo: inicial ? fd.get('ativo') === 'sim' : true,
    }
    iniciar(async () => {
      try {
        const res = inicial ? await atualizarParcelamento(inicial.id, dados) : await criarParcelamento(dados)
        if (!res.ok) { setErro(res.erro); return }
        onFim(); router.refresh()
      } catch { setErro('Não foi possível salvar. Tente novamente.') }
    })
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2"><Input label="Descrição *" name="descricao" defaultValue={inicial?.descricao} required autoComplete="off" /></div>
        <Input label="Nº de parcelas *" name="total_parcelas" type="number" min="1" max="600" defaultValue={inicial?.total_parcelas} required />
        <Input label="Valor da parcela (R$) *" name="valor_parcela" inputMode="decimal" defaultValue={inicial ? String(inicial.valor_parcela).replace('.', ',') : ''} required autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="favorecido_id" className="font-semibold" style={{ fontSize: '12.5px' }}>Favorecido</label>
          <select id="favorecido_id" name="favorecido_id" defaultValue={inicial?.favorecido_id ?? ''} style={campo}>
            <option value="">— nenhum —</option>
            {favorecidos.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </div>
        <Input label="Primeira competência" name="primeira_competencia" type="month" defaultValue={inicial?.primeira_competencia?.slice(0, 7) ?? ''} />
        <div className={inicial ? '' : 'md:col-span-2'}><Input label="Observação" name="observacao" defaultValue={inicial?.observacao ?? ''} autoComplete="off" /></div>
        {inicial && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ativo" className="font-semibold" style={{ fontSize: '12.5px' }}>Situação</label>
            <select id="ativo" name="ativo" defaultValue={inicial.ativo ? 'sim' : 'nao'} style={campo}>
              <option value="sim">Em andamento</option><option value="nao">Encerrado</option>
            </select>
          </div>
        )}
      </div>
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pendente}>{inicial ? 'Salvar alterações' : 'Cadastrar'}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onFim}>Cancelar</Button>
      </div>
    </form>
  )
}

function Cartao({ p, favorecidos }: { p: ParcelamentoResumo; favorecidos: Fav[] }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [editando, setEditando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  if (editando) return <Card className="mb-4"><Form inicial={p} favorecidos={favorecidos} onFim={() => setEditando(false)} /></Card>

  const pct = Math.min(100, Math.round((p.pagas / p.total_parcelas) * 100))
  function excluir() {
    if (!confirm(`Excluir o parcelamento "${p.descricao}"? As despesas vinculadas permanecem, sem o vínculo.`)) return
    iniciar(async () => {
      const res = await excluirParcelamento(p.id)
      if (!res.ok) setAviso(res.erro); else { setAviso(null); router.refresh() }
    })
  }
  return (
    <Card className="mb-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{p.descricao}</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {[p.favorecido_nome, `${p.total_parcelas}× de ${brl(p.valor_parcela)}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={p.ativo ? 'warning' : 'default'}>{p.ativo ? 'Em andamento' : 'Encerrado'}</Badge>
          <MenuAcoes carregando={pendente} itens={[
            { rotulo: 'Editar', onClick: () => setEditando(true) },
            { rotulo: 'Excluir', onClick: excluir, perigo: true, separador: true },
          ]} />
        </div>
      </div>
      <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ background: 'var(--border-soft)' }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Parcelas pagas">
        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--green-600)' }} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 text-sm">
        <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Pagas</p><p className="font-semibold">{p.pagas} de {p.total_parcelas}</p></div>
        <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Total pago</p><p className="font-semibold">{brl(p.valor_pago)}</p></div>
        <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Restantes</p><p className="font-semibold">{p.restantes}</p></div>
        <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Saldo devedor</p><p className="font-semibold" style={{ color: 'var(--red-600)' }}>{brl(p.saldo)}</p></div>
      </div>
      {aviso && <p role="alert" className="text-xs mt-2" style={{ color: 'var(--red-600)' }}>{aviso}</p>}
    </Card>
  )
}

export function ParcelamentosLista({ parcelamentos, favorecidos }: { parcelamentos: ParcelamentoResumo[]; favorecidos: Fav[] }) {
  const [novo, setNovo] = useState(false)
  const ativos = parcelamentos.filter(p => p.ativo)
  const saldo = ativos.reduce((s, p) => s + p.saldo, 0)
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {ativos.length} em andamento · saldo devedor total <strong style={{ color: 'var(--text-primary)' }}>{brl(saldo)}</strong>
        </p>
        {!novo && <Button size="sm" onClick={() => setNovo(true)}>+ Novo parcelamento</Button>}
      </div>
      <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
        As parcelas pagas vêm das despesas vinculadas ao parcelamento (campo &quot;Parcelamento&quot; ao editar a despesa). Saldo = parcelas restantes × valor da parcela.
      </p>
      {novo && <Card className="mb-5"><h2 className="mb-3">Novo parcelamento</h2><Form favorecidos={favorecidos} onFim={() => setNovo(false)} /></Card>}
      {parcelamentos.length === 0 && !novo
        ? <Card><div className="py-12 text-center"><p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nenhum parcelamento cadastrado.</p></div></Card>
        : parcelamentos.map(p => <Cartao key={p.id} p={p} favorecidos={favorecidos} />)}
    </>
  )
}
