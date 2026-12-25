'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { criarComunicado, atualizarComunicado } from '@/actions/comunicados'
import type { DestinoComunicado } from '@/types'

const campo: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  borderRadius: 6, padding: '8px 12px', fontSize: 14, width: '100%', outline: 'none',
}

const AJUDA: Record<string, string> = {
  todos: 'Responsáveis de todos os alunos com matrícula ativa no ano letivo atual.',
  serie: 'Responsáveis dos alunos de todas as turmas da série escolhida.',
  turma: 'Responsáveis dos alunos da turma escolhida.',
  colaboradores: 'Equipe do colégio (administração, secretaria, coordenação e professores).',
}

type Inicial = { id: string; titulo: string; conteudo: string; destino: DestinoComunicado; turma_id: string | null; serie: string | null; rascunho: boolean }
type Props = { turmas: { id: string; nome: string }[]; series: string[]; inicial?: Inicial; onFim?: () => void }

export function NovoComunicadoForm({ turmas, series, inicial, onFim }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState(false)
  const [destino, setDestino] = useState<DestinoComunicado>(inicial?.destino ?? 'todos')
  const [previa, setPrevia] = useState(false)
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [conteudo, setConteudo] = useState(inicial?.conteudo ?? '')

  async function salvar(rascunho: boolean, form: HTMLFormElement) {
    setErro(null); setSucesso(false); setLoading(true)
    const fd = new FormData(form)
    const dados = {
      titulo, conteudo, destino,
      turma_id: String(fd.get('turma_id') ?? '') || undefined, serie: String(fd.get('serie') ?? '') || undefined,
    }
    try {
      const r = inicial ? await atualizarComunicado(inicial.id, dados) : await criarComunicado(dados, rascunho)
      if (!r.ok) { setErro(r.erro); return }
      if (inicial) { onFim?.(); router.refresh(); return }
      setSucesso(true); setTitulo(''); setConteudo(''); setDestino('todos'); form.reset(); router.refresh()
    } catch { setErro('Não foi possível salvar. Tente novamente.') }
    finally { setLoading(false) }
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const botao = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    salvar(botao?.value === 'rascunho', e.currentTarget)
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <Input label="Título *" name="titulo" required maxLength={150} placeholder="Assunto do comunicado" value={titulo} onChange={e => setTitulo(e.target.value)} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="conteudo" className="text-xs font-semibold">Mensagem *</label>
        <textarea id="conteudo" name="conteudo" required maxLength={5000} rows={10} value={conteudo} onChange={e => setConteudo(e.target.value)} placeholder="Mensagem completa…" style={{ ...campo, resize: 'vertical', minHeight: 160, lineHeight: 1.6, fontFamily: 'inherit' }} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="destino" className="text-xs font-semibold">Destinatários *</label>
        <select id="destino" value={destino} onChange={e => setDestino(e.target.value as DestinoComunicado)} style={campo}>
          <option value="todos">Todas as famílias</option>
          <option value="serie">Por série</option>
          <option value="turma">Por turma</option>
          <option value="colaboradores">Colaboradores</option>
        </select>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{AJUDA[destino]}</p>
      </div>
      {destino === 'serie' && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="serie" className="text-xs font-semibold">Série *</label>
          <select id="serie" name="serie" required style={campo} defaultValue={inicial?.serie ?? ''}>
            <option value="" disabled>Escolha a série…</option>
            {series.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      )}
      {destino === 'turma' && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="turma_id" className="text-xs font-semibold">Turma *</label>
          <select id="turma_id" name="turma_id" required style={campo} defaultValue={inicial?.turma_id ?? ''}>
            <option value="" disabled>Escolha a turma…</option>
            {turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        </div>
      )}
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{conteudo.length}/5000 caracteres. Publicar só registra o comunicado. O envio por email é feito depois, com confirmação.</p>
      <button type="button" className="text-xs font-semibold underline self-start cursor-pointer" onClick={() => setPrevia(v => !v)}>{previa ? 'Ocultar pré-visualização' : 'Pré-visualizar'}</button>
      {previa && (
        <div className="rounded-md p-4" style={{ border: '1px solid var(--border-soft)', background: 'var(--bg)' }} aria-label="Pré-visualização">
          <p className="font-semibold mb-1" style={{ color: 'var(--navy-900)' }}>{titulo || 'Título do comunicado'}</p>
          <p className="text-sm" style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', lineHeight: 1.7 }}>{conteudo || 'A mensagem aparecerá aqui.'}</p>
        </div>
      )}
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      {sucesso && <p role="status" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--green-100)', color: 'var(--green-600)' }}>Comunicado publicado.</p>}
      {inicial ? (
        <div className="flex gap-2">
          <Button type="submit" loading={loading} value="salvar">Salvar alterações</Button>
          <Button type="button" variant="secondary" onClick={onFim}>Cancelar</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button type="submit" loading={loading} value="publicar">Publicar</Button>
          <Button type="submit" variant="secondary" disabled={loading} value="rascunho">Salvar rascunho</Button>
        </div>
      )}
    </form>
  )
}
