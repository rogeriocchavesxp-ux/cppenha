import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { WhatsAppEnvio } from '@/components/secretaria/WhatsAppEnvio'
import { WhatsAppConfig } from '@/components/secretaria/WhatsAppConfig'
import { lerConfigWhatsApp, listarDestinatarios, listarComunicadosParaWhatsApp, listarHistoricoWhatsApp } from '@/actions/whatsapp'

const ABAS = [
  { chave: 'interessados', rotulo: 'Interessados' },
  { chave: 'mensalidades', rotulo: 'Mensalidades' },
  { chave: 'comunicados', rotulo: 'Comunicados' },
  { chave: 'historico', rotulo: 'Histórico' },
  { chave: 'config', rotulo: 'Configuração' },
] as const

const VARIANTE = { enviado: 'success', simulado: 'info', erro: 'danger', bloqueado: 'warning' } as const

type Props = { searchParams: Promise<{ aba?: string; ano?: string; comunicado?: string }> }

export default async function WhatsAppPage({ searchParams }: Props) {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (!perfil.ativo || !['admin', 'secretaria'].includes(perfil.papel)) redirect('/')

  const sp = await searchParams
  const aba = ABAS.some(a => a.chave === sp.aba) ? sp.aba! : 'interessados'
  const ano = [2026, 2027, 2028].includes(Number(sp.ano)) ? sp.ano! : '2027'

  let erro: string | null = null
  const tentar = <T,>(p: Promise<T>, vazio: T) => p.catch((e: unknown) => { erro = e instanceof Error ? e.message : 'erro desconhecido'; return vazio })

  const config = await tentar(lerConfigWhatsApp(), { envioAtivo: false, fluxoInteressados: '', fluxoMensalidade: '', fluxoComunicado: '', chaveConfigurada: false })
  const comunicados = aba === 'comunicados' ? await tentar(listarComunicadosParaWhatsApp(), []) : []
  const comunicadoId = aba === 'comunicados' ? (sp.comunicado ?? '') : ''
  const destinatarios = aba === 'interessados' ? await tentar(listarDestinatarios('interessado', ano), [])
    : aba === 'mensalidades' ? await tentar(listarDestinatarios('mensalidade', ''), [])
    : aba === 'comunicados' && comunicadoId ? await tentar(listarDestinatarios('comunicado', comunicadoId), []) : []
  const historico = aba === 'historico' ? await tentar(listarHistoricoWhatsApp(), []) : []

  const tipo = aba === 'interessados' ? 'interessado' : aba === 'mensalidades' ? 'mensalidade' : 'comunicado'
  const fluxo = aba === 'interessados' ? config.fluxoInteressados : aba === 'mensalidades' ? config.fluxoMensalidade : config.fluxoComunicado
  const param = aba === 'interessados' ? ano : aba === 'comunicados' ? comunicadoId : ''
  const dt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="WhatsApp"
      descricao="Mensagens às famílias pelo BotConversa, sempre com revisão antes de enviar."
      breadcrumb={[{ label: 'Secretaria', href: '/secretaria' }, { label: 'WhatsApp' }]}
    >
      <nav aria-label="Seções do WhatsApp" className="flex gap-1 mb-6 flex-wrap" style={{ borderBottom: '1px solid var(--border-soft)' }}>
        {ABAS.map(a => (
          <Link key={a.chave} href={`/secretaria/whatsapp?aba=${a.chave}`} aria-current={a.chave === aba ? 'page' : undefined}
            className="px-4 py-2.5 text-sm font-semibold -mb-px"
            style={{ color: a.chave === aba ? 'var(--navy-900)' : 'var(--text-secondary)', borderBottom: `2px solid ${a.chave === aba ? 'var(--gold-500)' : 'transparent'}` }}>
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>Não foi possível carregar: {erro}</p>}

      {aba === 'interessados' && (
        <>
          <form method="get" className="flex gap-3 mb-4">
            <input type="hidden" name="aba" value="interessados" />
            <select name="ano" defaultValue={ano} aria-label="Ano pretendido" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13 }}>
              {[2026, 2027, 2028].map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <button type="submit" className="text-xs font-semibold px-4 rounded-md cursor-pointer" style={{ background: 'var(--navy-900)', color: '#fff', height: 40 }}>Filtrar</button>
          </form>
          <WhatsAppEnvio tipo="interessado" param={param} destinatarios={destinatarios} config={config} fluxo={fluxo} />
        </>
      )}

      {aba === 'mensalidades' && <WhatsAppEnvio tipo="mensalidade" param="" destinatarios={destinatarios} config={config} fluxo={fluxo} />}

      {aba === 'comunicados' && (
        <>
          <form method="get" className="flex gap-3 mb-4 flex-wrap">
            <input type="hidden" name="aba" value="comunicados" />
            <select name="comunicado" defaultValue={comunicadoId} aria-label="Comunicado" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13, minWidth: 280 }}>
              <option value="">Escolha um comunicado…</option>
              {comunicados.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}
            </select>
            <button type="submit" className="text-xs font-semibold px-4 rounded-md cursor-pointer" style={{ background: 'var(--navy-900)', color: '#fff', height: 40 }}>Carregar destinatários</button>
          </form>
          {comunicadoId
            ? <WhatsAppEnvio tipo="comunicado" param={comunicadoId} destinatarios={destinatarios} config={config} fluxo={fluxo} />
            : <Card><p className="text-sm py-8 text-center" style={{ color: 'var(--text-muted)' }}>Escolha um comunicado publicado para todos.</p></Card>}
        </>
      )}

      {aba === 'historico' && (
        <Card padding="none">
          {historico.length === 0 ? (
            <p className="text-sm py-12 text-center" style={{ color: 'var(--text-muted)' }}>Nenhuma mensagem registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr>{['Quando', 'Tipo', 'Destinatário', 'Situação', 'Detalhe'].map(h => <th key={h} className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{h}</th>)}</tr></thead>
                <tbody>
                  {historico.map(m => (
                    <tr key={m.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                      <td className="px-5 py-3 whitespace-nowrap">{dt(m.criado_em)}</td>
                      <td className="px-5 py-3">{m.tipo}</td>
                      <td className="px-5 py-3">{m.destinatario}<p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{m.telefone ? `+${m.telefone}` : ''}</p></td>
                      <td className="px-5 py-3"><Badge variant={VARIANTE[m.status]}>{m.status}</Badge></td>
                      <td className="px-5 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>{m.detalhe ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {aba === 'config' && <WhatsAppConfig config={config} podeEditar={perfil.papel === 'admin'} />}
    </AppShell>
  )
}
