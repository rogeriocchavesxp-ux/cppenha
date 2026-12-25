'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { criarFavorecido, atualizarFavorecido, excluirFavorecido } from '@/actions/favorecidos'
import { formatarDocumento } from '@/lib/documento'
import type { Favorecido, TipoFavorecido } from '@/types'

type Item = Favorecido & { qtd_despesas: number }

const TIPOS: { v: TipoFavorecido; l: string }[] = [
  { v: 'fornecedor', l: 'Fornecedor' }, { v: 'colaborador', l: 'Colaborador' },
  { v: 'prestador', l: 'Prestador de serviço' }, { v: 'orgao', l: 'Órgão / imposto' }, { v: 'outro', l: 'Outro' },
]
const campo: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  borderRadius: '6px', padding: '0 12px', height: '40px', fontSize: '14px', width: '100%', outline: 'none',
}

function Form({ inicial, onFim }: { inicial?: Item; onFim: () => void }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const dados = {
      nome: String(fd.get('nome') ?? ''), tipo: fd.get('tipo') as TipoFavorecido,
      documento: String(fd.get('documento') ?? ''), observacao: String(fd.get('observacao') ?? ''),
      ativo: inicial ? fd.get('ativo') === 'sim' : true,
    }
    iniciar(async () => {
      try {
        const res = inicial ? await atualizarFavorecido(inicial.id, dados) : await criarFavorecido(dados)
        if (!res.ok) { setErro(res.erro); return }
        onFim(); router.refresh()
      } catch { setErro('Não foi possível salvar. Tente novamente.') }
    })
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input label="Nome *" name="nome" defaultValue={inicial?.nome} required autoComplete="off" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tipo" className="font-semibold" style={{ fontSize: '12.5px' }}>Tipo *</label>
          <select id="tipo" name="tipo" defaultValue={inicial?.tipo ?? 'fornecedor'} style={campo}>
            {TIPOS.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
        </div>
        <Input label="CPF ou CNPJ" name="documento" inputMode="numeric" defaultValue={formatarDocumento(inicial?.documento ?? null)} autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2"><Input label="Observação" name="observacao" defaultValue={inicial?.observacao ?? ''} autoComplete="off" /></div>
        {inicial && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ativo" className="font-semibold" style={{ fontSize: '12.5px' }}>Situação</label>
            <select id="ativo" name="ativo" defaultValue={inicial.ativo ? 'sim' : 'nao'} style={campo}>
              <option value="sim">Ativo</option><option value="nao">Inativo</option>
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

function Linha({ f }: { f: Item }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [editando, setEditando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  if (editando) {
    return <tr style={{ borderBottom: '1px solid var(--border-soft)', background: 'var(--surface-raised)' }}><td className="px-5 py-4" colSpan={5}><Form inicial={f} onFim={() => setEditando(false)} /></td></tr>
  }
  function excluir() {
    if (!confirm(`Excluir o favorecido "${f.nome}"?`)) return
    iniciar(async () => {
      const res = await excluirFavorecido(f.id)
      if (!res.ok) setAviso(res.erro); else { setAviso(null); router.refresh() }
    })
  }
  return (
    <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <td className="px-5 py-3">
        <p className="font-medium">{f.nome}</p>
        {f.observacao && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{f.observacao}</p>}
        {aviso && <p role="alert" className="text-xs mt-1" style={{ color: 'var(--red-600)' }}>{aviso}</p>}
      </td>
      <td className="px-5 py-3" style={{ color: 'var(--text-secondary)' }}>{TIPOS.find(t => t.v === f.tipo)?.l}</td>
      <td className="px-5 py-3" style={{ color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{formatarDocumento(f.documento) || '—'}</td>
      <td className="px-5 py-3">
        <Badge variant={f.ativo ? 'success' : 'default'}>{f.ativo ? 'Ativo' : 'Inativo'}</Badge>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{f.qtd_despesas} despesa(s)</p>
      </td>
      <td className="px-5 py-3">
        <MenuAcoes carregando={pendente} itens={[
          { rotulo: 'Editar', onClick: () => setEditando(true) },
          { rotulo: 'Excluir', onClick: excluir, perigo: true, separador: true },
        ]} />
      </td>
    </tr>
  )
}

export function FavorecidosLista({ favorecidos }: { favorecidos: Item[] }) {
  const [novo, setNovo] = useState(false)
  return (
    <>
      <div className="flex justify-end mb-4">{!novo && <Button size="sm" onClick={() => setNovo(true)}>+ Novo favorecido</Button>}</div>
      {novo && <Card className="mb-5"><h2 className="mb-3">Novo favorecido</h2><Form onFim={() => setNovo(false)} /></Card>}
      <Card padding="none">
        {favorecidos.length === 0 ? (
          <div className="py-16 text-center"><p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nenhum favorecido cadastrado.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                {['Nome', 'Tipo', 'CPF / CNPJ', 'Situação', ''].map((h, i) => <th key={i} className="px-5 py-3 text-xs font-semibold text-left" style={{ color: 'var(--text-muted)' }}>{h}</th>)}
              </tr></thead>
              <tbody>{favorecidos.map(f => <Linha key={f.id} f={f} />)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
