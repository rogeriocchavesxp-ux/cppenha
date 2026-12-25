'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { Button } from '@/components/ui/Button'
import { NovoComunicadoForm } from './NovoComunicadoForm'
import { excluirComunicado, previaEnvioComunicado, enviarLoteComunicado, publicarRascunho } from '@/actions/comunicados'
import type { PreviaEnvio } from '@/types'

type Fase = 'fechado' | 'carregando' | 'confirmar' | 'enviando' | 'fim'

type Dados = { id: string; titulo: string; conteudo: string; destino: any; turma_id: string | null; serie: string | null; rascunho: boolean }

export function AcoesComunicado({ c, turmas, series }: { c: Dados; turmas: { id: string; nome: string }[]; series: string[] }) {
  const { id, titulo } = c
  const [editando, setEditando] = useState(false)
  const router = useRouter()
  const [fase, setFase] = useState<Fase>('fechado')
  const [previa, setPrevia] = useState<PreviaEnvio | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [feitos, setFeitos] = useState(0)
  const [ocupado, setOcupado] = useState(false)

  async function abrirEnvio() {
    setErro(null); setMsg(null); setPrevia(null); setFase('carregando')
    try {
      const r = await previaEnvioComunicado(id)
      if (!r.ok) { setErro(r.erro); setFase('confirmar'); return }
      setPrevia(r); setFase('confirmar')
    } catch { setErro('Não foi possível calcular os destinatários.'); setFase('confirmar') }
  }

  async function enviar() {
    setFase('enviando'); setErro(null); setFeitos(0)
    let inicio: number | null = 0, enviados = 0, falhas = 0
    try {
      while (inicio !== null) {
        const r = await enviarLoteComunicado(id, inicio)
        if (!r.ok) { setErro(r.erro); break }
        enviados += r.enviados; falhas += r.falhas; setFeitos(enviados + falhas)
        inicio = r.proximo
      }
      setMsg(`${enviados} email(s) enviado(s)${falhas ? `, ${falhas} com falha` : ''}.`)
    } catch { setErro('A conexão foi interrompida. Veja o histórico antes de enviar de novo.') }
    setFase('fim'); router.refresh()
  }

  async function publicar() {
    setOcupado(true)
    try {
      const r = await publicarRascunho(id)
      if (!r.ok) alert(r.erro); else router.refresh()
    } finally { setOcupado(false) }
  }

  async function excluir() {
    if (!window.confirm(`Excluir o comunicado "${titulo}"? Esta ação não pode ser desfeita.`)) return
    setOcupado(true)
    try {
      const r = await excluirComunicado(id)
      if (!r.ok) alert(r.erro); else router.refresh()
    } finally { setOcupado(false) }
  }

  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '')

  return (
    <>
      <MenuAcoes carregando={ocupado} itens={[
        { rotulo: 'Publicar rascunho', onClick: publicar, oculto: !c.rascunho },
        { rotulo: 'Enviar por email…', onClick: abrirEnvio, oculto: c.rascunho },
        { rotulo: 'Editar', onClick: () => setEditando(true) },
        { rotulo: 'Excluir', onClick: excluir, perigo: true, separador: true },
      ]} />
      {editando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto" style={{ background: 'rgba(7,27,53,0.55)' }} role="dialog" aria-modal="true" aria-label="Editar comunicado">
          <div className="w-full max-w-lg p-6 my-8" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-pop)' }}>
            <h2 className="mb-1">Editar comunicado</h2>
            {!c.rascunho && <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>Editar não reenvia emails já enviados.</p>}
            <NovoComunicadoForm turmas={turmas} series={series} inicial={c} onFim={() => setEditando(false)} />
          </div>
        </div>
      )}
      {fase !== 'fechado' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(7,27,53,0.55)' }} role="dialog" aria-modal="true" aria-label="Enviar comunicado por email">
          <div className="w-full max-w-md p-6" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-pop)' }}>
            <h2 className="mb-1">Enviar por email</h2>
            <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>{titulo}</p>

            {fase === 'carregando' && <p className="text-sm" role="status">Calculando destinatários…</p>}

            {fase === 'confirmar' && previa && (
              <>
                <p className="text-sm mb-1">{previa.descricao}</p>
                <p className="text-sm mb-3"><strong>{previa.total}</strong> email(s) serão enviados{previa.semEmail > 0 && <>, e <strong>{previa.semEmail}</strong> aluno(s)/pessoa(s) ficam sem email cadastrado</>}.</p>
                {previa.jaEnviado.vezes > 0 && (
                  <p className="text-xs px-3 py-2 rounded-md mb-3" style={{ background: 'var(--amber-100)', color: 'var(--amber-600)' }}>
                    Atenção: este comunicado já foi enviado {previa.jaEnviado.vezes} vez(es), a última em {fmt(previa.jaEnviado.ultimo)}, para {previa.jaEnviado.enviados} email(s) no total. Enviar de novo repete a mensagem.
                  </p>
                )}
                {previa.total === 0 && <p className="text-xs mb-3" style={{ color: 'var(--red-600)' }}>Nenhum destinatário com email cadastrado.</p>}
              </>
            )}
            {fase === 'enviando' && <p className="text-sm mb-3" role="status">Enviando… {feitos} processado(s). Não feche esta janela.</p>}
            {fase === 'fim' && msg && <p className="text-sm mb-3" role="status">{msg}</p>}
            {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md mb-3" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}

            <div className="flex gap-2 justify-end">
              {(fase === 'confirmar' || fase === 'fim') && <Button variant="secondary" size="sm" onClick={() => setFase('fechado')}>{fase === 'fim' ? 'Fechar' : 'Cancelar'}</Button>}
              {fase === 'confirmar' && previa && previa.total > 0 && <Button size="sm" onClick={enviar}>Enviar para {previa.total}</Button>}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
