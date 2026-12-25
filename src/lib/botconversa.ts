// BotConversa — API REST (documentação oficial: https://backend.botconversa.com.br/swagger/?format=openapi)
// Autenticação: cabeçalho API-KEY. Todos os caminhos terminam em barra.
// O fluxo (send_flow) não aceita dados na chamada: os dados vão antes, em campos do contato.

const BASE_URL = 'https://backend.botconversa.com.br/api/v1/webhook'

export class ErroBotConversa extends Error {}

export function chaveConfigurada() {
  return !!process.env.BOTCONVERSA_API_KEY?.trim()
}

// Telefone no formato da API: só dígitos, com DDI 55. Devolve null se não der para confiar no número.
export function normalizarTelefone(bruto: string | null | undefined): string | null {
  const d = (bruto ?? '').replace(/\D/g, '').replace(/^0+/, '')
  if (d.length === 10 || d.length === 11) return `55${d}`
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d
  return null
}

async function chamar<T>(caminho: string, metodo: 'GET' | 'POST', corpo?: unknown): Promise<{ status: number; dados: T | null }> {
  const chave = process.env.BOTCONVERSA_API_KEY?.trim()
  if (!chave) throw new ErroBotConversa('BOTCONVERSA_API_KEY não configurada.')
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${caminho}`, {
      method: metodo,
      headers: { 'API-KEY': chave, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    })
  } catch {
    throw new ErroBotConversa('Sem resposta do BotConversa (rede ou tempo esgotado).')
  }
  if (res.status === 404) return { status: 404, dados: null }
  if (res.status === 401 || res.status === 403) {
    const corpo = (await res.text().catch(() => '')).slice(0, 300)
    const html = /<html|<!doctype|cloudflare/i.test(corpo)
    throw new ErroBotConversa(
      `Chave de API do BotConversa recusada (HTTP ${res.status}${html ? ', resposta de bloqueio e não da API' : ''}). ` +
      `A chave configurada no servidor tem ${chave.length} caracteres.`,
    )
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    let msg = ''
    try { msg = (JSON.parse(txt) as { error_message?: string }).error_message ?? '' } catch { /* corpo não é JSON */ }
    throw new ErroBotConversa(`BotConversa recusou (${res.status})${msg ? ': ' + msg.slice(0, 160) : ''}.`)
  }
  const texto = await res.text()
  return { status: res.status, dados: texto ? (JSON.parse(texto) as T) : null }
}

type Contato = { id: number }

export async function buscarContato(telefone: string): Promise<number | null> {
  const r = await chamar<Contato>(`/subscriber/get_by_phone/${encodeURIComponent(telefone)}/`, 'GET')
  return r.dados?.id ?? null
}

// Cria o contato se não existir. O envio só acontece para quem tem consentimento (opt-in) registrado pela escola.
export async function garantirContato(telefone: string, nomeCompleto: string): Promise<number> {
  const existente = await buscarContato(telefone)
  if (existente) return existente
  const partes = nomeCompleto.trim().split(/\s+/)
  await chamar('/subscriber/', 'POST', {
    phone: telefone,
    first_name: partes[0] ?? 'Responsável',
    last_name: partes.slice(1).join(' ') || '-',
    has_opt_in_whatsapp: true,
  })
  const criado = await buscarContato(telefone)
  if (!criado) throw new ErroBotConversa('Contato criado, mas não encontrado em seguida.')
  return criado
}

let camposCache: { em: number; porChave: Map<string, number> } | null = null

async function idDoCampo(chave: string): Promise<number> {
  if (!camposCache || Date.now() - camposCache.em > 5 * 60_000) {
    const r = await chamar<{ id: number; key: string }[]>('/custom_fields/', 'GET')
    camposCache = { em: Date.now(), porChave: new Map((r.dados ?? []).map(c => [c.key, c.id])) }
  }
  const id = camposCache.porChave.get(chave)
  if (!id) {
    camposCache = null
    throw new ErroBotConversa(`Campo "${chave}" não existe no BotConversa. Crie o campo com esse nome exato.`)
  }
  return id
}

export async function definirCampos(contatoId: number, campos: Record<string, string>) {
  for (const [chave, valor] of Object.entries(campos)) {
    const campoId = await idDoCampo(chave)
    await chamar(`/subscriber/${contatoId}/custom_fields/${campoId}/`, 'POST', { value: valor })
  }
}

export async function dispararFluxo(contatoId: number, fluxoId: number) {
  await chamar(`/subscriber/${contatoId}/send_flow/`, 'POST', { flow: fluxoId })
}

export const CAMPOS_ESPERADOS = ['aluno', 'responsavel', 'serie', 'valor', 'vencimento', 'mes_referencia', 'aviso_titulo']

// Chamada só de leitura: confirma que a chave é aceita e quais campos personalizados existem.
export async function testarConexao() {
  const r = await chamar<{ id: number; key: string }[]>('/custom_fields/', 'GET')
  const existentes = (r.dados ?? []).map(c => c.key)
  return {
    totalCampos: existentes.length,
    encontrados: CAMPOS_ESPERADOS.filter(c => existentes.includes(c)),
    faltando: CAMPOS_ESPERADOS.filter(c => !existentes.includes(c)),
  }
}
