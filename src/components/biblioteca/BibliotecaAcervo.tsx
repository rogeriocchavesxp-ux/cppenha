'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { Input } from '@/components/ui/Input'
import { SeletorTomador } from './SeletorTomador'
import {
  criarLivro, atualizarLivro, adicionarExemplares, baixarExemplar, arquivarLivro, emprestarLivro, reservarLivro,
} from '@/actions/biblioteca'
import type { Livro, Tomador } from '@/types'

const PRAZO_PADRAO_DIAS = 14
const somarDias = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10)
const tombosDe = (t: string) => t.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean)

function useAcao() {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  function rodar(fn: () => Promise<{ ok: boolean; erro?: string }>, depois?: () => void) {
    iniciar(async () => {
      try {
        const r = await fn()
        if (!r.ok) { setErro(r.erro ?? 'Não foi possível concluir.'); return }
        setErro(null); depois?.(); router.refresh()
      } catch { setErro('Não foi possível concluir. Tente novamente.') }
    })
  }
  return { pendente, erro, setErro, rodar }
}

function FormLivro({ inicial, onFim }: { inicial?: Livro; onFim: () => void }) {
  const { pendente, erro, rodar } = useAcao()
  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const g = (k: string) => String(fd.get(k) ?? '')
    const dados = {
      titulo: g('titulo'), autor: g('autor'), editora: g('editora'), isbn: g('isbn'), ano_publicacao: g('ano'),
      categoria: g('categoria'), localizacao: g('localizacao'), observacao: g('observacao'),
    }
    rodar(() => (inicial ? atualizarLivro(inicial.id, dados) : criarLivro(dados, tombosDe(g('tombos')))), onFim)
  }
  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2"><Input label="Título *" name="titulo" defaultValue={inicial?.titulo} required autoComplete="off" /></div>
        <Input label="Autor" name="autor" defaultValue={inicial?.autor ?? ''} autoComplete="off" />
        <Input label="Editora" name="editora" defaultValue={inicial?.editora ?? ''} autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input label="ISBN" name="isbn" defaultValue={inicial?.isbn ?? ''} autoComplete="off" />
        <Input label="Ano" name="ano" type="number" min={1000} max={2100} defaultValue={inicial?.ano_publicacao ?? ''} />
        <Input label="Categoria" name="categoria" defaultValue={inicial?.categoria ?? ''} autoComplete="off" />
        <Input label="Localização (estante)" name="localizacao" defaultValue={inicial?.localizacao ?? ''} autoComplete="off" />
      </div>
      <Input label="Observação" name="observacao" defaultValue={inicial?.observacao ?? ''} autoComplete="off" />
      {!inicial && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tombos" className="font-semibold" style={{ fontSize: '12.5px' }}>Números de tombo dos exemplares (um por linha ou separados por vírgula)</label>
          <textarea id="tombos" name="tombos" rows={2} placeholder="Ex.: 0001, 0002" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 12px', fontSize: 14 }} />
        </div>
      )}
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pendente}>{inicial ? 'Salvar alterações' : 'Cadastrar livro'}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onFim}>Cancelar</Button>
      </div>
    </form>
  )
}

type Painel = 'detalhe' | 'editar' | 'emprestar' | 'reservar'

function LinhaLivro({ l }: { l: Livro }) {
  const [painel, setPainel] = useState<Painel | null>(null)
  const { pendente, erro, setErro, rodar } = useAcao()
  const [tomador, setTomador] = useState<Tomador | null>(null)
  const [exemplarId, setExemplarId] = useState('')
  const [prazo, setPrazo] = useState(somarDias(PRAZO_PADRAO_DIAS))
  const [novos, setNovos] = useState('')
  const [baixando, setBaixando] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const livres = l.exemplares.filter(e => !e.baixado && !e.emprestado)

  function abrir(p: Painel) {
    setErro(null); setTomador(null)
    setExemplarId(livres[0]?.id ?? '')
    setPainel(painel === p ? null : p)
  }

  return (
    <div style={{ borderTop: '1px solid var(--border-soft)' }}>
      <div className="flex items-start justify-between gap-4 px-5 py-4 flex-wrap">
        <div className="min-w-0 flex-1 basis-64">
          <p className="font-semibold">{l.titulo}</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {[l.autor, l.editora, l.ano_publicacao, l.categoria].filter(Boolean).join(' · ') || '—'}
            {l.localizacao ? ` · Estante: ${l.localizacao}` : ''}{l.isbn ? ` · ISBN ${l.isbn}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap whitespace-nowrap shrink-0">
          <Badge variant={l.disponiveis > 0 ? 'success' : l.total > 0 ? 'warning' : 'default'}>
            {l.total === 0 ? 'Sem exemplares' : `${l.disponiveis} de ${l.total} disponíve${l.disponiveis === 1 ? 'l' : 'is'}`}
          </Badge>
          {l.reservas > 0 && <Badge variant="info">{l.reservas} reserva(s)</Badge>}
          {l.disponiveis > 0 && <Button size="sm" onClick={() => abrir('emprestar')}>Emprestar</Button>}
          {l.disponiveis === 0 && l.total > 0 && <Button size="sm" variant="secondary" onClick={() => abrir('reservar')}>Reservar</Button>}
          <MenuAcoes itens={[
            { rotulo: 'Exemplares', onClick: () => abrir('detalhe') },
            { rotulo: 'Editar livro', onClick: () => abrir('editar') },
          ]} />
        </div>
      </div>

      {painel && (
        <div className="px-5 pb-5 flex flex-col gap-3">
          {painel === 'editar' && (
            <>
              <FormLivro inicial={l} onFim={() => setPainel(null)} />
              <div>
                <Button size="sm" variant="danger" loading={pendente} onClick={() => {
                  if (window.confirm(`Arquivar "${l.titulo}"? Ele sai do acervo e as reservas ativas são canceladas.`)) rodar(() => arquivarLivro(l.id), () => setPainel(null))
                }}>Arquivar livro</Button>
              </div>
            </>
          )}

          {painel === 'emprestar' && (
            <>
              <SeletorTomador valor={tomador} onChange={setTomador} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`ex-${l.id}`} className="font-semibold" style={{ fontSize: '12.5px' }}>Exemplar</label>
                  <select id={`ex-${l.id}`} value={exemplarId} onChange={e => setExemplarId(e.target.value)} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, height: 40, padding: '0 10px', fontSize: 14 }}>
                    {livres.map(e => <option key={e.id} value={e.id}>Tombo {e.tombo}</option>)}
                  </select>
                </div>
                <Input label="Devolver até" type="date" value={prazo} min={new Date().toISOString().slice(0, 10)} onChange={e => setPrazo(e.target.value)} />
              </div>
              {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
              <div><Button size="sm" loading={pendente} disabled={!tomador || !exemplarId} onClick={() => tomador && rodar(() => emprestarLivro(l.id, exemplarId, { tipo: tomador.tipo, id: tomador.id }, prazo), () => setPainel(null))}>Confirmar empréstimo</Button></div>
            </>
          )}

          {painel === 'reservar' && (
            <>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Todos os exemplares estão emprestados. A reserva entra na fila.</p>
              <SeletorTomador valor={tomador} onChange={setTomador} />
              {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
              <div><Button size="sm" loading={pendente} disabled={!tomador} onClick={() => tomador && rodar(() => reservarLivro(l.id, { tipo: tomador.tipo, id: tomador.id }), () => setPainel(null))}>Confirmar reserva</Button></div>
            </>
          )}

          {painel === 'detalhe' && (
            <>
              <ul className="text-sm flex flex-col gap-1">
                {l.exemplares.length === 0 && <li style={{ color: 'var(--text-muted)' }}>Nenhum exemplar cadastrado.</li>}
                {l.exemplares.map(e => (
                  <li key={e.id} className="flex items-center gap-3 flex-wrap">
                    <span className="font-semibold">Tombo {e.tombo}</span>
                    {e.baixado ? <Badge variant="default">Baixado: {e.motivo_baixa}</Badge> : e.emprestado ? <Badge variant="warning">Emprestado</Badge> : <Badge variant="success">Disponível</Badge>}
                    {!e.baixado && !e.emprestado && baixando !== e.id && (
                      <button type="button" className="text-xs cursor-pointer" style={{ color: 'var(--red-600)' }} onClick={() => { setBaixando(e.id); setMotivo('') }}>Dar baixa</button>
                    )}
                    {baixando === e.id && (
                      <span className="flex gap-2 items-center">
                        <input value={motivo} onChange={x => setMotivo(x.target.value)} placeholder="Motivo (perdido, danificado…)" aria-label="Motivo da baixa" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: '4px 8px', fontSize: 13 }} />
                        <Button size="sm" variant="danger" loading={pendente} onClick={() => rodar(() => baixarExemplar(e.id, motivo), () => setBaixando(null))}>Confirmar baixa</Button>
                        <button type="button" className="text-xs cursor-pointer" onClick={() => setBaixando(null)}>Cancelar</button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex gap-2 items-end">
                <div className="flex-1 max-w-xs"><Input label="Adicionar exemplares (tombos)" value={novos} onChange={e => setNovos(e.target.value)} placeholder="Ex.: 0003, 0004" /></div>
                <Button size="sm" loading={pendente} disabled={!novos.trim()} onClick={() => rodar(() => adicionarExemplares(l.id, tombosDe(novos)), () => setNovos(''))}>Adicionar</Button>
              </div>
              {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
            </>
          )}
        </div>
      )}
    </div>
  )
}

const norm = (t: string | null) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function BibliotecaAcervo({ livros }: { livros: Livro[] }) {
  const [novo, setNovo] = useState(false)
  const [filtro, setFiltro] = useState('')
  const f = norm(filtro.trim())
  const visiveis = f ? livros.filter(l => [l.titulo, l.autor, l.editora, l.isbn, l.categoria].some(c => norm(c).includes(f))) : livros
  return (
    <>
      <div className="flex justify-between items-center gap-3 mb-3 flex-wrap">
        <input value={filtro} onChange={e => setFiltro(e.target.value)} placeholder="Filtrar a lista enquanto digita…" aria-label="Filtrar livros" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13, minWidth: 260 }} />
        {!novo && <Button size="sm" onClick={() => setNovo(true)}>Novo livro</Button>}
      </div>
      {novo && <Card className="mb-4"><h2 className="mb-3">Novo livro</h2><FormLivro onFim={() => setNovo(false)} /></Card>}
      <Card padding="none">
        {visiveis.length === 0
          ? <p className="text-sm py-12 text-center" style={{ color: 'var(--text-muted)' }}>Nenhum livro encontrado.</p>
          : visiveis.map(l => <LinhaLivro key={l.id} l={l} />)}
      </Card>
    </>
  )
}
