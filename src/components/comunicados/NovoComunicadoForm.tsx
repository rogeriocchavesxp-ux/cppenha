'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { criarComunicado } from '@/actions/comunicados'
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

type Props = { turmas: { id: string; nome: string }[]; series: string[] }

export function NovoComunicadoForm({ turmas, series }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState(false)
  const [destino, setDestino] = useState<DestinoComunicado>('todos')

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro(null); setSucesso(false); setLoading(true)
    const form = e.currentTarget
    const fd = new FormData(form)
    try {
      const r = await criarComunicado({
        titulo: String(fd.get('titulo') ?? ''), conteudo: String(fd.get('conteudo') ?? ''), destino,
        turma_id: String(fd.get('turma_id') ?? '') || undefined, serie: String(fd.get('serie') ?? '') || undefined,
      })
      if (!r.ok) { setErro(r.erro); return }
      setSucesso(true); form.reset(); setDestino('todos'); router.refresh()
    } catch { setErro('Não foi possível publicar. Tente novamente.') }
    finally { setLoading(false) }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <Input label="Título *" name="titulo" required maxLength={150} placeholder="Assunto do comunicado" />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="conteudo" className="text-xs font-semibold">Mensagem *</label>
        <textarea id="conteudo" name="conteudo" required maxLength={5000} rows={8} placeholder="Mensagem completa…" style={{ ...campo, resize: 'vertical', minHeight: 160, lineHeight: 1.6, fontFamily: 'inherit' }} />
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
          <select id="serie" name="serie" required style={campo} defaultValue="">
            <option value="" disabled>Escolha a série…</option>
            {series.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      )}
      {destino === 'turma' && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="turma_id" className="text-xs font-semibold">Turma *</label>
          <select id="turma_id" name="turma_id" required style={campo} defaultValue="">
            <option value="" disabled>Escolha a turma…</option>
            {turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        </div>
      )}
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Publicar só registra o comunicado. O envio por email é feito depois, com confirmação.</p>
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      {sucesso && <p role="status" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--green-100)', color: 'var(--green-600)' }}>Comunicado publicado.</p>}
      <Button type="submit" loading={loading}>Publicar</Button>
    </form>
  )
}
