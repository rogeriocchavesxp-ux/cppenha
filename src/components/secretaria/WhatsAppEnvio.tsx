'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { enviarLoteWhatsApp } from '@/actions/whatsapp'
import type { ConfigWhatsApp, DestinatarioWhatsApp, TipoWhatsApp } from '@/types'

const LOTE = 5
const TEXTO_TIPO: Record<TipoWhatsApp, string> = {
  interessado: 'contato com interessados', mensalidade: 'aviso de mensalidade em atraso', comunicado: 'comunicado',
}

type Props = { tipo: TipoWhatsApp; param: string; destinatarios: DestinatarioWhatsApp[]; config: ConfigWhatsApp; fluxo: string }

export function WhatsAppEnvio({ tipo, param, destinatarios, config, fluxo }: Props) {
  const router = useRouter()
  const aptos = destinatarios.filter(d => !d.bloqueio)
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [revisando, setRevisando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [resultado, setResultado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const real = config.envioAtivo && config.chaveConfigurada && /^\d+$/.test(fluxo)
  const faltas = [
    !config.chaveConfigurada && 'chave de API do BotConversa',
    !/^\d+$/.test(fluxo) && 'ID do fluxo deste envio',
    !config.envioAtivo && 'envio ligado',
  ].filter(Boolean) as string[]

  function alternar(chave: string) {
    setMarcados(prev => { const n = new Set(prev); if (n.has(chave)) n.delete(chave); else n.add(chave); return n })
  }
  function todos() {
    setMarcados(prev => prev.size === aptos.length ? new Set() : new Set(aptos.map(d => d.chave)))
  }

  async function enviar() {
    setEnviando(true); setErro(null); setResultado(null); setProgresso(0)
    const chaves = [...marcados]
    const total = { enviados: 0, simulados: 0, bloqueados: 0, erros: 0 }
    const problemas: string[] = []
    try {
      for (let i = 0; i < chaves.length; i += LOTE) {
        const res = await enviarLoteWhatsApp(tipo, param, chaves.slice(i, i + LOTE))
        if (!res.ok) { setErro(res.erro); break }
        total.enviados += res.enviados; total.simulados += res.simulados; total.bloqueados += res.bloqueados; total.erros += res.erros
        problemas.push(...res.mensagens)
        setProgresso(Math.min(i + LOTE, chaves.length))
        if (res.erros && problemas.some(m => /Chave de API/.test(m))) break
      }
      setResultado(
        `${total.enviados} enviado(s), ${total.simulados} simulado(s), ${total.bloqueados} bloqueado(s), ${total.erros} com erro.` +
        (problemas.length ? ` ${problemas.slice(0, 3).join(' | ')}` : ''),
      )
    } catch {
      setErro('Não foi possível concluir. Veja o histórico para saber o que já foi enviado.')
    } finally {
      setEnviando(false); setRevisando(false); setMarcados(new Set()); router.refresh()
    }
  }

  if (!destinatarios.length) {
    return <Card><p className="text-sm py-8 text-center" style={{ color: 'var(--text-muted)' }}>Nenhum destinatário para este envio.</p></Card>
  }

  return (
    <>
      {!real && (
        <p className="text-sm px-4 py-3 rounded-md mb-4" style={{ background: 'var(--amber-100)', color: 'var(--amber-600)' }}>
          <strong>Modo simulação:</strong> nada será enviado de verdade. Falta: {faltas.join(', ')}. O envio fica registrado no histórico como simulado.
        </p>
      )}
      {resultado && <p role="status" className="text-sm px-4 py-3 rounded-md mb-4" style={{ background: 'var(--green-100)', color: 'var(--green-600)' }}>{resultado}</p>}
      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-4" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}

      <Card padding="none">
        <div className="flex items-center justify-between px-5 py-3 flex-wrap gap-2" style={{ borderBottom: '1px solid var(--border-soft)' }}>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={aptos.length > 0 && marcados.size === aptos.length} onChange={todos} disabled={!aptos.length || enviando} />
            Marcar todos os aptos ({aptos.length} de {destinatarios.length})
          </label>
          <Button size="sm" disabled={!marcados.size || enviando} onClick={() => setRevisando(true)}>Revisar envio ({marcados.size})</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                {['', 'Aluno', 'Responsável', 'Detalhe', 'Situação'].map((h, i) => (
                  <th key={i} className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {destinatarios.map(d => (
                <tr key={d.chave} style={{ borderBottom: '1px solid var(--border-soft)', opacity: d.bloqueio ? 0.7 : 1 }}>
                  <td className="px-5 py-3">
                    <input type="checkbox" aria-label={`Selecionar ${d.responsavel}`} disabled={!!d.bloqueio || enviando} checked={marcados.has(d.chave)} onChange={() => alternar(d.chave)} />
                  </td>
                  <td className="px-5 py-3 font-medium">{d.nome}</td>
                  <td className="px-5 py-3">{d.responsavel}<p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{d.telefone ? `+${d.telefone}` : '—'}</p></td>
                  <td className="px-5 py-3" style={{ color: 'var(--text-secondary)' }}>{d.resumo}</td>
                  <td className="px-5 py-3 text-xs font-semibold" style={{ color: d.bloqueio ? 'var(--red-600)' : 'var(--green-600)' }}>{d.bloqueio ?? 'Apto'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {revisando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(7,27,53,0.55)' }} role="dialog" aria-modal="true" aria-label="Confirmar envio">
          <div className="w-full max-w-md p-6" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-pop)' }}>
            <h2 className="mb-2">Confirmar envio</h2>
            <p className="text-sm mb-2">
              {real ? 'Serão enviadas' : 'Serão simuladas'} <strong>{marcados.size}</strong> mensagem(ns) de {TEXTO_TIPO[tipo]} pelo WhatsApp.
            </p>
            {real && (
              <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
                Ao confirmar, você declara que estes responsáveis autorizaram receber mensagens da escola por WhatsApp.
              </p>
            )}
            {enviando && <p className="text-sm mb-3" role="status">Processando {progresso} de {marcados.size}…</p>}
            <div className="flex gap-2 justify-end">
              <Button variant="secondary" size="sm" disabled={enviando} onClick={() => setRevisando(false)}>Voltar</Button>
              <Button size="sm" loading={enviando} onClick={enviar}>{real ? 'Enviar agora' : 'Simular envio'}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
