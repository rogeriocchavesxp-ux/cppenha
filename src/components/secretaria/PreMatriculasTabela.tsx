'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import {
  criarPreMatricula, atualizarPreMatricula, mudarStatusPreMatricula,
  excluirPreMatricula, registrarPagamentoEMatricular,
} from '@/actions/pre-matriculas'
import type { PreMatricula, StatusPreMatricula } from '@/types'

type Turma = { id: string; nome: string; serie: string; turno: string; ano_letivo_id: string }
type Ano = { id: string; ano: number }

const ROTULO: Record<StatusPreMatricula, string> = {
  interessado: 'Interessado', contatado: 'Contatado', aguardando_pagamento: 'Aguardando pagamento',
  matriculado: 'Matriculado', desistiu: 'Desistiu',
}
const VARIANTE: Record<StatusPreMatricula, 'default' | 'info' | 'warning' | 'success'> = {
  interessado: 'default', contatado: 'info', aguardando_pagamento: 'warning', matriculado: 'success', desistiu: 'default',
}
const PARENTESCOS = ['Pai', 'Mãe', 'Avô', 'Avó', 'Tio', 'Tia', 'Padrasto', 'Madrasta', 'Outro']
const FORMAS = ['PIX', 'Dinheiro', 'Cartão', 'Boleto', 'Transferência']
const TURNO: Record<string, string> = { manha: 'Manhã', tarde: 'Tarde', integral: 'Integral' }
const hoje = () => new Date().toISOString().slice(0, 10)
const dataBr = (iso: string | null) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR') : '—')
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const campo: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  borderRadius: '6px', padding: '0 12px', height: '40px', fontSize: '14px', width: '100%', outline: 'none',
}
const rotuloCampo = { fontSize: '12.5px' } as const

function Selecao({ id, rotulo, children, ...rest }: { id: string; rotulo: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold" style={rotuloCampo}>{rotulo}</label>
      <select id={id} style={campo} {...rest}>{children}</select>
    </div>
  )
}

function FormPre({ inicial, anoPadrao, onFim }: { inicial?: PreMatricula; anoPadrao: number; onFim: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const g = (k: string) => String(fd.get(k) ?? '')
    const dados = {
      aluno_nome: g('aluno_nome'), data_nascimento: g('data_nascimento') || null,
      serie_pretendida: g('serie_pretendida'), ano_pretendido: Number(g('ano_pretendido')),
      responsavel_nome: g('responsavel_nome'), responsavel_parentesco: g('responsavel_parentesco'),
      telefone: g('telefone'), email: g('email'), origem: g('origem'), observacao: g('observacao'),
      escola_atual: g('escola_atual'), segmento: g('segmento'), periodo: g('periodo'),
      autoriza_contato: g('autoriza_contato') === '' ? null : g('autoriza_contato') === 'sim',
    }
    startTransition(async () => {
      try {
        const res = inicial ? await atualizarPreMatricula(inicial.id, dados) : await criarPreMatricula(dados)
        if (!res.ok) { setErro(res.erro); return }
        setErro(null); onFim(); router.refresh()
      } catch { setErro('Não foi possível salvar. Tente novamente.') }
    })
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2"><Input label="Nome do aluno *" name="aluno_nome" defaultValue={inicial?.aluno_nome} required autoComplete="off" /></div>
        <Input label="Nascimento" name="data_nascimento" type="date" defaultValue={inicial?.data_nascimento ?? ''} />
        <Input label="Série pretendida" name="serie_pretendida" defaultValue={inicial?.serie_pretendida ?? ''} autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2"><Input label="Responsável" name="responsavel_nome" defaultValue={inicial?.responsavel_nome ?? ''} autoComplete="off" /></div>
        <Selecao id="parentesco" rotulo="Parentesco" name="responsavel_parentesco" defaultValue={inicial?.responsavel_parentesco ?? ''}>
          <option value="">—</option>
          {PARENTESCOS.map(p => <option key={p} value={p}>{p}</option>)}
        </Selecao>
        <Input label="Ano pretendido *" name="ano_pretendido" type="number" min={2020} max={2100} defaultValue={inicial?.ano_pretendido ?? anoPadrao} required />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input label="Telefone" name="telefone" defaultValue={inicial?.telefone ?? ''} autoComplete="off" />
        <Input label="E-mail" name="email" type="email" defaultValue={inicial?.email ?? ''} autoComplete="off" />
        <Input label="Como conheceu" name="origem" defaultValue={inicial?.origem ?? ''} autoComplete="off" />
        <Input label="Observação" name="observacao" defaultValue={inicial?.observacao ?? ''} autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input label="Escola atual" name="escola_atual" defaultValue={inicial?.escola_atual ?? ''} autoComplete="off" />
        <Input label="Segmento" name="segmento" defaultValue={inicial?.segmento ?? ''} autoComplete="off" />
        <Selecao id="periodo" rotulo="Período" name="periodo" defaultValue={inicial?.periodo ?? ''}>
          <option value="">—</option>
          {['Meio período', 'Integral', 'A definir'].map(x => <option key={x} value={x}>{x}</option>)}
        </Selecao>
        <Selecao id="autoriza" rotulo="Autoriza contato?" name="autoriza_contato" defaultValue={inicial?.autoriza_contato == null ? '' : inicial.autoriza_contato ? 'sim' : 'nao'}>
          <option value="">Não informado</option>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Selecao>
      </div>
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={isPending}>{inicial ? 'Salvar alterações' : 'Cadastrar'}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onFim}>Cancelar</Button>
      </div>
    </form>
  )
}

function PainelPagamento({ p, turmas, anos, onFim }: { p: PreMatricula; turmas: Turma[]; anos: Ano[]; onFim: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const anoInicial = anos.find(a => a.ano === p.ano_pretendido)?.id ?? ''
  const [anoId, setAnoId] = useState(anoInicial)
  const lista = turmas.filter(t => t.ano_letivo_id === anoId)

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const g = (k: string) => String(fd.get(k) ?? '')
    startTransition(async () => {
      try {
        const res = await registrarPagamentoEMatricular(p.id, {
          ano_letivo_id: anoId, turma_id: g('turma_id'), data_nascimento: g('data_nascimento'),
          valor_pago: Number(g('valor_pago').replace(',', '.')), pago_em: g('pago_em'), forma_pagamento: g('forma_pagamento'),
        })
        if (!res.ok) { setErro(res.erro); return }
        onFim(); router.refresh()
      } catch { setErro('Não foi possível concluir. Nada foi gravado. Tente novamente.') }
    })
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <p className="text-sm font-semibold">Registrar pagamento da matrícula de {p.aluno_nome}</p>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
        Ao confirmar, o aluno, o responsável e a matrícula são criados automaticamente.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input label="Valor pago (R$) *" name="valor_pago" inputMode="decimal" required autoComplete="off" />
        <Input label="Data do pagamento *" name="pago_em" type="date" defaultValue={hoje()} required />
        <Selecao id="forma" rotulo="Forma de pagamento *" name="forma_pagamento" required defaultValue="">
          <option value="" disabled>Selecionar…</option>
          {FORMAS.map(f => <option key={f} value={f}>{f}</option>)}
        </Selecao>
        <Input label="Nascimento do aluno *" name="data_nascimento" type="date" defaultValue={p.data_nascimento ?? ''} required />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Selecao id="ano" rotulo="Ano letivo *" value={anoId} onChange={e => setAnoId(e.target.value)} required>
          <option value="" disabled>Selecionar…</option>
          {anos.map(a => <option key={a.id} value={a.id}>{a.ano}</option>)}
        </Selecao>
        <Selecao id="turma" rotulo="Turma *" name="turma_id" required defaultValue="">
          <option value="" disabled>{lista.length ? 'Selecionar…' : 'Nenhuma turma neste ano'}</option>
          {lista.map(t => <option key={t.id} value={t.id}>{t.nome} · {t.serie} · {TURNO[t.turno] ?? t.turno}</option>)}
        </Selecao>
      </div>
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={isPending}>Confirmar pagamento e matricular</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onFim}>Cancelar</Button>
      </div>
    </form>
  )
}

function Linha({ p, turmas, anos, anoPadrao }: { p: PreMatricula; turmas: Turma[]; anos: Ano[]; anoPadrao: number }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [modo, setModo] = useState<'ver' | 'editar' | 'pagar'>('ver')
  const [aviso, setAviso] = useState<string | null>(null)

  function trocar(status: StatusPreMatricula) {
    startTransition(async () => {
      const res = await mudarStatusPreMatricula(p.id, status)
      if (!res.ok) setAviso(res.erro); else { setAviso(null); router.refresh() }
    })
  }
  function excluir() {
    if (!confirm(`Excluir a pré-matrícula de "${p.aluno_nome}"? Esta ação não pode ser desfeita.`)) return
    startTransition(async () => {
      const res = await excluirPreMatricula(p.id)
      if (!res.ok) setAviso(res.erro); else { setAviso(null); router.refresh() }
    })
  }

  if (modo !== 'ver') {
    return (
      <tr style={{ borderBottom: '1px solid var(--border-soft)', background: 'var(--surface-raised)' }}>
        <td className="px-5 py-4" colSpan={5}>
          {modo === 'editar'
            ? <FormPre inicial={p} anoPadrao={anoPadrao} onFim={() => setModo('ver')} />
            : <PainelPagamento p={p} turmas={turmas} anos={anos} onFim={() => setModo('ver')} />}
        </td>
      </tr>
    )
  }

  const matriculado = p.status === 'matriculado'
  const botao = 'text-xs font-medium cursor-pointer disabled:opacity-50'
  return (
    <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <td className="px-5 py-3">
        <p className="font-medium">{p.aluno_nome}</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          {[p.serie_pretendida, p.segmento, p.periodo, p.origem && `via ${p.origem}`].filter(Boolean).join(' · ') || '—'}
        </p>
        {p.escola_atual && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>Escola atual: {p.escola_atual}</p>}
        {p.observacao && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{p.observacao}</p>}
        {aviso && <p role="alert" className="text-xs mt-1" style={{ color: 'var(--red-600)' }}>{aviso}</p>}
      </td>
      <td className="px-5 py-3">
        <p>{p.responsavel_nome ?? '—'}{p.responsavel_parentesco ? ` (${p.responsavel_parentesco})` : ''}</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{[p.telefone, p.email].filter(Boolean).join(' · ')}</p>
        {p.autoriza_contato === false && <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--red-600)' }}>Contato não autorizado na ficha</p>}
      </td>
      <td className="px-5 py-3">
        <Badge variant={VARIANTE[p.status]}>{ROTULO[p.status]}</Badge>
        {matriculado && p.valor_pago !== null && (
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{brl(p.valor_pago)} · {dataBr(p.pago_em)} · {p.forma_pagamento}</p>
        )}
      </td>
      <td className="px-5 py-3">
        {!matriculado && (
          <select aria-label="Alterar situação" value={p.status} disabled={isPending} onChange={e => trocar(e.target.value as StatusPreMatricula)}
            style={{ ...campo, height: 34, fontSize: 13, width: 'auto' }}>
            {(['interessado', 'contatado', 'aguardando_pagamento', 'desistiu'] as StatusPreMatricula[]).map(s => <option key={s} value={s}>{ROTULO[s]}</option>)}
          </select>
        )}
      </td>
      <td className="px-5 py-3">
        <div className="flex gap-3 justify-end whitespace-nowrap">
          {matriculado ? (
            p.aluno_id && <Link href={`/secretaria/alunos/${p.aluno_id}`} className={botao} style={{ color: 'var(--navy-700)' }}>Ver aluno</Link>
          ) : (
            <>
              <button onClick={() => setModo('pagar')} disabled={isPending} className={botao} style={{ color: 'var(--green-600)' }}>Registrar pagamento</button>
              <button onClick={() => setModo('editar')} disabled={isPending} className={botao} style={{ color: 'var(--navy-700)' }}>Editar</button>
              <button onClick={excluir} disabled={isPending} className={botao} style={{ color: 'var(--red-600)' }}>Excluir</button>
            </>
          )}
        </div>
      </td>
    </tr>
  )
}

export function PreMatriculasTabela({ itens, turmas, anos, anoPadrao }: { itens: PreMatricula[]; turmas: Turma[]; anos: Ano[]; anoPadrao: number }) {
  const [novo, setNovo] = useState(false)
  return (
    <>
      <div className="flex justify-end mb-4">
        {!novo && <Button size="sm" onClick={() => setNovo(true)}>+ Nova pré-matrícula</Button>}
      </div>
      {novo && (
        <Card className="mb-5">
          <h2 className="mb-3">Nova pré-matrícula</h2>
          <FormPre anoPadrao={anoPadrao} onFim={() => setNovo(false)} />
        </Card>
      )}
      <Card padding="none">
        {itens.length === 0 ? (
          <div className="py-16 text-center"><p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nenhuma pré-matrícula encontrada para este filtro.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                  {['Aluno', 'Responsável', 'Situação', 'Alterar', ''].map((h, i) => (
                    <th key={i} className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{itens.map(p => <Linha key={p.id} p={p} turmas={turmas} anos={anos} anoPadrao={anoPadrao} />)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
