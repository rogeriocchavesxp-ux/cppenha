'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { sendEmail, emailLayout } from '@/lib/mailer'
import { escaparHtml } from '@/lib/html'
import type { DestinoComunicado, PreviaEnvio, Resultado } from '@/types'

class ErroUsuario extends Error {}

const GESTORES = ['admin', 'secretaria', 'coordenador']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LOTE = 20

async function exigirGestor() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !GESTORES.includes(perfil.papel)) throw new ErroUsuario('Sem permissão para gerenciar comunicados.')
  return { sb, userId: user.id }
}

async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[comunicados]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

export async function listarComunicados(opcoes: { limit?: number; busca?: string; destino?: string; situacao?: string } = {}) {
  const sb = await createSupabaseServer()
  let q = sb
    .from('comunicados')
    .select('id, titulo, conteudo, destino, serie, turma_id, rascunho, publicado_em, atualizado_em, perfis ( nome ), turmas ( nome )')
    .order('publicado_em', { ascending: false })
    .limit(opcoes.limit ?? 50)
  const busca = opcoes.busca?.trim().replace(/[%,()]/g, ' ')
  if (busca) q = q.or(`titulo.ilike.%${busca}%,conteudo.ilike.%${busca}%`)
  if (opcoes.destino && ['todos', 'serie', 'turma', 'colaboradores'].includes(opcoes.destino)) q = q.eq('destino', opcoes.destino)
  if (opcoes.situacao === 'rascunho') q = q.eq('rascunho', true)
  if (opcoes.situacao === 'publicado') q = q.eq('rascunho', false)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data ?? []
}

type DadosComunicado = { titulo: string; conteudo: string; destino: DestinoComunicado; turma_id?: string; serie?: string }

function validar(d: DadosComunicado) {
  const titulo = d.titulo.replace(/[\u0000-\u001f]/g, ' ').trim()
  const conteudo = d.conteudo.replace(/\u0000/g, '').trim()
  if (!titulo || titulo.length > 150) throw new ErroUsuario('Informe um título de até 150 caracteres.')
  if (!conteudo || conteudo.length > 5000) throw new ErroUsuario('Informe a mensagem (até 5.000 caracteres).')
  if (!['todos', 'serie', 'turma', 'colaboradores'].includes(d.destino)) throw new ErroUsuario('Destinatários inválidos.')
  if (d.destino === 'turma' && !d.turma_id) throw new ErroUsuario('Escolha a turma.')
  const serie = d.destino === 'serie' ? (d.serie ?? '').trim().slice(0, 60) : null
  if (d.destino === 'serie' && !serie) throw new ErroUsuario('Escolha a série.')
  return { titulo, conteudo, destino: d.destino, serie, turma_id: d.destino === 'turma' ? d.turma_id! : null }
}

export async function criarComunicado(d: DadosComunicado, rascunho = false) {
  return executar(async () => {
    const { sb, userId } = await exigirGestor()
    const { error } = await sb.from('comunicados').insert({
      ...validar(d), rascunho, publicado_por: userId, publicado_em: new Date().toISOString(),
    })
    if (error) throw new Error(error.message)
    revalidatePath('/comunicados')
    return {}
  })
}

export async function atualizarComunicado(id: string, d: DadosComunicado) {
  return executar(async () => {
    const { sb } = await exigirGestor()
    const { error } = await sb.from('comunicados').update({ ...validar(d), atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
    revalidatePath('/comunicados')
    return {}
  })
}

export async function publicarRascunho(id: string) {
  return executar(async () => {
    const { sb } = await exigirGestor()
    const { data, error } = await sb.from('comunicados')
      .update({ rascunho: false, publicado_em: new Date().toISOString() }).eq('id', id).eq('rascunho', true).select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new ErroUsuario('Este comunicado já está publicado.')
    revalidatePath('/comunicados')
    return {}
  })
}

export async function excluirComunicado(id: string) {
  return executar(async () => {
    const { sb } = await exigirGestor()
    const { error } = await sb.from('comunicados').delete().eq('id', id)
    if (error) throw new Error(error.message)
    revalidatePath('/comunicados')
    return {}
  })
}

// ── Destinatários (sempre calculados no servidor) ───────────────────────────

async function emailsDosColaboradores() {
  const admin = createSupabaseAdmin()
  const { data: perfis } = await admin.from('perfis').select('id').neq('papel', 'pai').eq('ativo', true)
  const ids = new Set((perfis ?? []).map(p => p.id))
  const emails: string[] = []
  for (let pagina = 1; pagina <= 20; pagina++) {
    const { data, error } = await admin.auth.admin.listUsers({ page: pagina, perPage: 200 })
    if (error) throw new Error(error.message)
    for (const u of data.users) if (ids.has(u.id) && u.email) emails.push(u.email)
    if (data.users.length < 200) break
  }
  return { emails, semEmail: Math.max(0, ids.size - emails.length) }
}

async function emailsDasFamilias(sb: Awaited<ReturnType<typeof exigirGestor>>['sb'], c: { destino: string; turma_id: string | null; serie: string | null }) {
  const { data: ano } = await sb.from('anos_letivos').select('id').eq('ativo', true).maybeSingle()
  if (!ano) throw new ErroUsuario('Não há ano letivo ativo para definir as famílias.')

  let q = sb.from('matriculas').select('aluno_id, turma_id, turmas ( serie )').eq('ano_letivo_id', ano.id).eq('status', 'ativa')
  if (c.destino === 'turma') q = q.eq('turma_id', c.turma_id!)
  const { data: mats, error } = await q.limit(5000)
  if (error) throw new Error(error.message)
  let alunoIds = ((mats ?? []) as any[])
    .filter(m => c.destino !== 'serie' || m.turmas?.serie === c.serie)
    .map(m => m.aluno_id as string)
  alunoIds = [...new Set(alunoIds)]
  if (!alunoIds.length) return { emails: [] as string[], semEmail: 0 }

  const { data: resp, error: e2 } = await sb.from('responsaveis').select('aluno_id, email').in('aluno_id', alunoIds).limit(10000)
  if (e2) throw new Error(e2.message)
  const unicos = new Map<string, string>()
  let semEmail = 0
  const alunosComEmail = new Set<string>()
  for (const r of resp ?? []) {
    const e = (r.email ?? '').trim()
    if (e && EMAIL_RE.test(e)) { unicos.set(e.toLowerCase(), e); alunosComEmail.add(r.aluno_id) }
  }
  semEmail = alunoIds.filter(a => !alunosComEmail.has(a)).length
  return { emails: [...unicos.values()].sort(), semEmail }
}

async function destinatarios(sb: Awaited<ReturnType<typeof exigirGestor>>['sb'], comunicadoId: string) {
  const { data: c } = await sb.from('comunicados')
    .select('id, titulo, conteudo, destino, serie, turma_id, rascunho, publicado_em, perfis ( nome ), turmas ( nome )').eq('id', comunicadoId).single()
  if (!c) throw new ErroUsuario('Comunicado não encontrado.')
  if (c.rascunho) throw new ErroUsuario('Publique o rascunho antes de enviar por email.')
  if (c.destino === 'aluno') throw new ErroUsuario('Envio por email não está disponível para este tipo de destinatário.')
  const r = c.destino === 'colaboradores' ? await emailsDosColaboradores() : await emailsDasFamilias(sb, c as any)
  const descricao =
    c.destino === 'colaboradores' ? 'Colaboradores (equipe)' :
    c.destino === 'todos' ? 'Todas as famílias (responsáveis de alunos com matrícula ativa)' :
    c.destino === 'serie' ? `Famílias da série ${c.serie}` : `Famílias da turma ${(c as any).turmas?.nome ?? ''}`
  return { c: c as any, emails: r.emails, semEmail: r.semEmail, descricao }
}

export async function previaEnvioComunicado(id: string) {
  return executar<PreviaEnvio>(async () => {
    const { sb } = await exigirGestor()
    const { emails, semEmail, descricao } = await destinatarios(sb, id)
    const { data: envios } = await sb.from('envios_comunicado').select('enviados, criado_em').eq('comunicado_id', id).order('criado_em', { ascending: false })
    return {
      total: emails.length, semEmail, descricao,
      jaEnviado: {
        vezes: envios?.length ?? 0, ultimo: envios?.[0]?.criado_em ?? null,
        enviados: (envios ?? []).reduce((s, e) => s + e.enviados, 0),
      },
    }
  })
}

// Envia um lote por chamada (o navegador repete até acabar), para não estourar o tempo da função.
export async function enviarLoteComunicado(id: string, inicio: number) {
  return executar(async () => {
    const { sb } = await exigirGestor()
    if (!Number.isInteger(inicio) || inicio < 0) throw new ErroUsuario('Posição inválida.')
    const { c, emails } = await destinatarios(sb, id)
    const lote = emails.slice(inicio, inicio + LOTE)
    if (!lote.length) return { enviados: 0, falhas: 0, proximo: null as number | null, total: emails.length }

    const data = new Date(c.publicado_em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
    const corpo = `
      <h2 style="margin:0 0 8px;font-size:20px;color:#0D2A4D;">${escaparHtml(c.titulo)}</h2>
      <p style="margin:0 0 20px;font-size:13px;color:#9CA3AF;">Publicado por ${escaparHtml(c.perfis?.nome ?? 'Secretaria')} em ${data}</p>
      <div style="font-size:15px;color:#374151;line-height:1.7;white-space:pre-wrap;">${escaparHtml(c.conteudo)}</div>`
    const html = emailLayout(corpo)
    const assunto = `[CPP] ${String(c.titulo).replace(/[\r\n]+/g, ' ')}`

    let enviados = 0, falhas = 0
    for (const para of lote) {
      try { await sendEmail({ to: para, subject: assunto, html }); enviados++ } catch { falhas++ }
    }
    await sb.from('envios_comunicado').insert({ comunicado_id: id, canal: 'email', enviados, falhas })
    revalidatePath('/comunicados')
    const proximo = inicio + LOTE < emails.length ? inicio + LOTE : null
    return { enviados, falhas, proximo, total: emails.length }
  })
}
