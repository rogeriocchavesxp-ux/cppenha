'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { salvarConfigWhatsApp, testarConexaoBotConversa } from '@/actions/whatsapp'
import type { ConfigWhatsApp } from '@/types'

export function WhatsAppConfig({ config, podeEditar }: { config: ConfigWhatsApp; podeEditar: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<{ erro: boolean; texto: string } | null>(null)
  const [ativo, setAtivo] = useState(config.envioAtivo)
  const [testando, iniciarTeste] = useTransition()
  const [teste, setTeste] = useState<{ erro: boolean; texto: string } | null>(null)

  function testar() {
    setTeste(null)
    iniciarTeste(async () => {
      try {
        const r = await testarConexaoBotConversa()
        if (!r.ok) { setTeste({ erro: true, texto: r.erro }); return }
        setTeste({
          erro: r.faltando.length > 0,
          texto: `Chave aceita pelo BotConversa. Campos encontrados: ${r.encontrados.length} de 7.` +
            (r.faltando.length ? ` Faltam: ${r.faltando.join(', ')}.` : ' Todos os campos esperados existem.'),
        })
      } catch { setTeste({ erro: true, texto: 'Não foi possível testar. Tente novamente.' }) }
    })
  }

  function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const g = (k: string) => String(fd.get(k) ?? '')
    startTransition(async () => {
      const res = await salvarConfigWhatsApp({
        envioAtivo: ativo, fluxoInteressados: g('fi'), fluxoMensalidade: g('fm'), fluxoComunicado: g('fc'),
      })
      setMsg(res.ok ? { erro: false, texto: 'Configuração salva.' } : { erro: true, texto: res.erro })
      if (res.ok) router.refresh()
    })
  }

  return (
    <Card>
      <h2 className="mb-1">Configuração do WhatsApp</h2>
      <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
        Chave de API do BotConversa: {config.chaveConfigurada ? 'configurada no servidor' : 'NÃO configurada no servidor'}.
        {!podeEditar && ' Somente o administrador altera estas opções.'}
      </p>
      <div className="mb-5 flex items-center gap-3 flex-wrap">
        <Button type="button" size="sm" variant="secondary" loading={testando} onClick={testar} disabled={!config.chaveConfigurada}>Testar conexão</Button>
        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Consulta só de leitura. Não envia mensagem.</span>
      </div>
      {teste && <p role={teste.erro ? 'alert' : 'status'} className="text-xs mb-4" style={{ color: teste.erro ? 'var(--red-600)' : 'var(--green-600)' }}>{teste.texto}</p>}
      <form onSubmit={salvar} className="flex flex-col gap-4 max-w-xl">
        <Input label="ID do fluxo: interessados" name="fi" defaultValue={config.fluxoInteressados} inputMode="numeric" disabled={!podeEditar} hint="Número do fluxo criado no BotConversa." />
        <Input label="ID do fluxo: mensalidade em atraso" name="fm" defaultValue={config.fluxoMensalidade} inputMode="numeric" disabled={!podeEditar} />
        <Input label="ID do fluxo: comunicado" name="fc" defaultValue={config.fluxoComunicado} inputMode="numeric" disabled={!podeEditar} />
        <label className="flex items-start gap-3 text-sm cursor-pointer">
          <input type="checkbox" checked={ativo} onChange={e => setAtivo(e.target.checked)} disabled={!podeEditar} className="mt-1" />
          <span>
            <strong>Envio ligado</strong>
            <span className="block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Desligado, todos os envios são só simulados. Ligue apenas depois de testar com o seu próprio número.
            </span>
          </span>
        </label>
        {msg && <p role={msg.erro ? 'alert' : 'status'} className="text-xs" style={{ color: msg.erro ? 'var(--red-600)' : 'var(--green-600)' }}>{msg.texto}</p>}
        {podeEditar && <div><Button type="submit" loading={isPending}>Salvar configuração</Button></div>}
      </form>
    </Card>
  )
}
