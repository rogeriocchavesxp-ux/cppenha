'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import { exigirAdmin } from '@/lib/autorizacao'
import { chaveConfigurada, testarConexao, normalizarTelefone, garantirContato, definirCampos, dispararFluxo, ErroBotConversa } from '@/lib/botconversa'
import type { ConfigWhatsApp, DestinatarioWhatsApp, MensagemWhatsApp, Resultado, TipoWhatsApp } from '@/types'

class ErroUsuario extends Error {}

const LOTE_MAXIMO = 5          // por chamada: a hospedagem limita o tempo de cada execução
const LISTA_MAXIMA = 300
const MESES = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBr = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR')

async function exigirSecretaria() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) throw new ErroUsuario('Sem permissão.')
  return { sb, userId: user.id }
}

async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario || e instanceof ErroBotConversa) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[whatsapp]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

// ── Configuração ────────────────────────────────────────────────────────────

export async function lerConfigWhatsApp(): Promise<ConfigWhatsApp> {
  const { sb } = await exigirSecretaria()
  const { data } = await sb.from('config_whatsapp').select('chave, valor')
  const m = new Map((data ?? []).map(r => [r.chave, r.valor ?? '']))
  return {
    envioAtivo: m.get('envio_ativo') === 'true',
    fluxoInteressados: m.get('fluxo_interessados') ?? '',
    fluxoMensalidade: m.get('fluxo_mensalidade') ?? '',
    fluxoComunicado: m.get('fluxo_comunicado') ?? '',
    chaveConfigurada: chaveConfigurada(),
  }
}

export async function salvarConfigWhatsApp(c: { envioAtivo: boolean; fluxoInteressados: string; fluxoMensalidade: string; fluxoComunicado: string }) {
  return executar(async () => {
    const { sb } = await exigirAdmin()
    const fluxo = (v: string) => {
      const t = v.trim()
      if (t && !/^\d{1,12}$/.test(t)) throw new ErroUsuario('O ID do fluxo deve conter apenas números.')
      return t || null
    }
    const linhas = [
      { chave: 'envio_ativo', valor: c.envioAtivo ? 'true' : 'false' },
      { chave: 'fluxo_interessados', valor: fluxo(c.fluxoInteressados) },
      { chave: 'fluxo_mensalidade', valor: fluxo(c.fluxoMensalidade) },
      { chave: 'fluxo_comunicado', valor: fluxo(c.fluxoComunicado) },
    ].map(l => ({ ...l, atualizado_em: new Date().toISOString() }))
    const { error } = await sb.from('config_whatsapp').upsert(linhas, { onConflict: 'chave' })
    if (error) throw new Error(error.message)
    revalidatePath('/secretaria/whatsapp')
    return {}
  })
}

export async function testarConexaoBotConversa() {
  return executar(async () => {
    await exigirSecretaria()
    if (!chaveConfigurada()) throw new ErroUsuario('A chave do BotConversa não está configurada no servidor.')
    return await testarConexao()
  })
}

// ── Destinatários (sempre montados no servidor) ─────────────────────────────

type Base = Awaited<ReturnType<typeof exigirSecretaria>>

async function jaEnviadosRecentemente(sb: Base['sb'], tipo: TipoWhatsApp, refs: string[], janelaHoras: number | null) {
  if (!refs.length) return new Set<string>()
  let q = sb.from('mensagens_whatsapp').select('referencia').eq('tipo', tipo).eq('status', 'enviado').in('referencia', refs)
  if (janelaHoras) q = q.gte('criado_em', new Date(Date.now() - janelaHoras * 3600_000).toISOString())
  const { data } = await q
  return new Set((data ?? []).map(r => r.referencia as string))
}

async function montarInteressados({ sb }: Base, ano: number): Promise<DestinatarioWhatsApp[]> {
  const { data, error } = await sb.from('pre_matriculas')
    .select('id, aluno_nome, serie_pretendida, responsavel_nome, telefone, autoriza_contato, status')
    .eq('ano_pretendido', ano).in('status', ['interessado', 'contatado', 'aguardando_pagamento'])
    .order('aluno_nome').limit(LISTA_MAXIMA)
  if (error) throw new Error(error.message)
  const refs = (data ?? []).map(p => p.id)
  const enviados = await jaEnviadosRecentemente(sb, 'interessado', refs, 24)
  return (data ?? []).map(p => {
    const tel = normalizarTelefone(p.telefone)
    const bloqueio =
      p.autoriza_contato !== true ? 'Sem autorização de contato' :
      !tel ? 'Telefone ausente ou sem DDD' :
      enviados.has(p.id) ? 'Já enviado nas últimas 24 h' : null
    return {
      chave: p.id, nome: p.aluno_nome, responsavel: p.responsavel_nome ?? 'Responsável', telefone: tel,
      resumo: [p.serie_pretendida, p.status === 'contatado' ? 'já contatado' : null].filter(Boolean).join(' · ') || '—', bloqueio,
    }
  })
}

async function montarMensalidades({ sb }: Base): Promise<DestinatarioWhatsApp[]> {
  const hoje = new Date().toISOString().slice(0, 10)
  const { data, error } = await sb.from('mensalidades')
    .select('id, aluno_id, mes, valor, vencimento, status, alunos ( nome_completo ), anos_letivos ( ano )')
    .or(`status.eq.atrasado,and(status.eq.pendente,vencimento.lt.${hoje})`)
    .order('vencimento').limit(LISTA_MAXIMA)
  if (error) throw new Error(error.message)
  const lista = (data ?? []) as any[]
  const alunoIds = [...new Set(lista.map(m => m.aluno_id))]
  const { data: resp } = alunoIds.length
    ? await sb.from('responsaveis').select('aluno_id, nome, telefone, financeiro').in('aluno_id', alunoIds)
    : { data: [] as any[] }
  const porAluno = new Map<string, { nome: string; telefone: string }>()
  for (const r of (resp ?? []).sort((a: any, b: any) => Number(b.financeiro) - Number(a.financeiro))) {
    const tel = normalizarTelefone(r.telefone)
    if (tel && !porAluno.has(r.aluno_id)) porAluno.set(r.aluno_id, { nome: r.nome, telefone: tel })
  }
  const enviados = await jaEnviadosRecentemente(sb, 'mensalidade', lista.map(m => m.id), 72)
  return lista.map(m => {
    const r = porAluno.get(m.aluno_id)
    return {
      chave: m.id, nome: m.alunos?.nome_completo ?? 'Aluno', responsavel: r?.nome ?? '—', telefone: r?.telefone ?? null,
      resumo: `${MESES[m.mes]}/${m.anos_letivos?.ano ?? ''} · ${brl(m.valor)} · venc. ${dataBr(m.vencimento)}`,
      bloqueio: !r ? 'Responsável sem telefone válido' : enviados.has(m.id) ? 'Já avisado nas últimas 72 h' : null,
    }
  })
}

async function montarComunicado({ sb }: Base, comunicadoId: string): Promise<DestinatarioWhatsApp[]> {
  const { data: com } = await sb.from('comunicados').select('id, destino, rascunho').eq('id', comunicadoId).single()
  if (!com) throw new ErroUsuario('Comunicado não encontrado.')
  if (com.rascunho) throw new ErroUsuario('Publique o rascunho antes de enviar.')
  if (com.destino !== 'todos') throw new ErroUsuario('Por enquanto só comunicados para "Todos" podem ir por WhatsApp.')
  const { data: mats } = await sb.from('matriculas').select('aluno_id').eq('status', 'ativa')
  const alunoIds = [...new Set((mats ?? []).map(m => m.aluno_id))]
  if (!alunoIds.length) return []
  const { data: resp, error } = await sb.from('responsaveis').select('nome, telefone, aluno_id, alunos ( nome_completo )').in('aluno_id', alunoIds)
  if (error) throw new Error(error.message)
  const porTel = new Map<string, { nome: string; alunos: string[] }>()
  const semTel: DestinatarioWhatsApp[] = []
  for (const r of (resp ?? []) as any[]) {
    const tel = normalizarTelefone(r.telefone)
    if (!tel) { semTel.push({ chave: `sem-${r.aluno_id}-${r.nome}`, nome: r.nome, responsavel: r.nome, telefone: null, resumo: r.alunos?.nome_completo ?? '', bloqueio: 'Telefone ausente ou sem DDD' }); continue }
    const e: { nome: string; alunos: string[] } = porTel.get(tel) ?? { nome: r.nome, alunos: [] }
    e.alunos.push(r.alunos?.nome_completo ?? '')
    porTel.set(tel, e)
  }
  const refs = [...porTel.keys()].map(t => `${comunicadoId}:${t}`)
  const enviados = await jaEnviadosRecentemente(sb, 'comunicado', refs, null)
  const lista: DestinatarioWhatsApp[] = [...porTel.entries()].map(([tel, e]) => ({
    chave: tel, nome: e.nome, responsavel: e.nome, telefone: tel, resumo: `Responsável por ${e.alunos.filter(Boolean).join(', ')}`,
    bloqueio: enviados.has(`${comunicadoId}:${tel}`) ? 'Já recebeu este comunicado' : null,
  }))
  return [...lista, ...semTel].slice(0, LISTA_MAXIMA)
}

export async function listarDestinatarios(tipo: TipoWhatsApp, param: string): Promise<DestinatarioWhatsApp[]> {
  const base = await exigirSecretaria()
  if (tipo === 'interessado') return montarInteressados(base, Number(param) || 2027)
  if (tipo === 'mensalidade') return montarMensalidades(base)
  return param ? montarComunicado(base, param) : []
}

export async function listarComunicadosParaWhatsApp() {
  const { sb } = await exigirSecretaria()
  const { data } = await sb.from('comunicados').select('id, titulo, destino, publicado_em').eq('destino', 'todos').eq('rascunho', false).order('publicado_em', { ascending: false }).limit(20)
  return data ?? []
}

export async function listarHistoricoWhatsApp(): Promise<MensagemWhatsApp[]> {
  const { sb } = await exigirSecretaria()
  const { data } = await sb.from('mensagens_whatsapp').select('id, tipo, destinatario, telefone, status, detalhe, criado_em').order('criado_em', { ascending: false }).limit(60)
  return (data ?? []) as MensagemWhatsApp[]
}

// ── Envio ───────────────────────────────────────────────────────────────────

export async function enviarLoteWhatsApp(tipo: TipoWhatsApp, param: string, chaves: string[]) {
  return executar(async () => {
    const base = await exigirSecretaria()
    const { sb, userId } = base
    if (!chaves.length || chaves.length > LOTE_MAXIMO) throw new ErroUsuario(`Envie de 1 a ${LOTE_MAXIMO} destinatários por vez.`)

    const config = await lerConfigWhatsApp()
    const fluxoTexto = tipo === 'interessado' ? config.fluxoInteressados : tipo === 'mensalidade' ? config.fluxoMensalidade : config.fluxoComunicado
    const real = config.envioAtivo && config.chaveConfigurada && /^\d+$/.test(fluxoTexto)

    // Reconstrói a lista no servidor: o navegador só informa quais itens marcar, nunca telefone nem texto.
    const todos = await listarDestinatarios(tipo, param)
    const mapa = new Map(todos.map(d => [d.chave, d]))

    let tituloComunicado = ''
    if (tipo === 'comunicado') {
      const { data } = await sb.from('comunicados').select('titulo').eq('id', param).single()
      tituloComunicado = (data?.titulo ?? '').slice(0, 60)
    }

    const resumo = { enviados: 0, simulados: 0, bloqueados: 0, erros: 0, mensagens: [] as string[] }
    for (const chave of chaves) {
      const d = mapa.get(chave)
      const registrar = (status: 'simulado' | 'enviado' | 'erro' | 'bloqueado', detalhe: string | null) =>
        sb.from('mensagens_whatsapp').insert({
          tipo, destinatario: d?.responsavel ?? chave, telefone: d?.telefone ?? null,
          referencia: tipo === 'comunicado' ? `${param}:${chave}` : chave, status, detalhe, enviado_por: userId,
        })

      if (!d) { resumo.bloqueados++; continue }
      if (d.bloqueio || !d.telefone) { await registrar('bloqueado', d.bloqueio ?? 'Sem telefone'); resumo.bloqueados++; continue }
      if (!real) { await registrar('simulado', 'Envio desligado ou não configurado'); resumo.simulados++; continue }

      try {
        const contatoId = await garantirContato(d.telefone, d.responsavel)
        const campos = await camposDoEnvio(sb, tipo, chave, d, tituloComunicado)
        await definirCampos(contatoId, campos)
        await dispararFluxo(contatoId, Number(fluxoTexto))
        await registrar('enviado', null)
        resumo.enviados++
        if (tipo === 'interessado') {
          await sb.from('pre_matriculas').update({ ultimo_contato: new Date().toISOString(), status: 'contatado', atualizado_em: new Date().toISOString() })
            .eq('id', chave).eq('status', 'interessado')
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'erro'
        await registrar('erro', msg.slice(0, 300))
        resumo.erros++
        resumo.mensagens.push(`${d.responsavel}: ${msg}`)
        if (/Chave de API/.test(msg)) break
      }
      await new Promise(r => setTimeout(r, 150))
    }
    revalidatePath('/secretaria/whatsapp')
    revalidatePath('/secretaria/pre-matriculas')
    return { ...resumo, real }
  })
}

async function camposDoEnvio(sb: Base['sb'], tipo: TipoWhatsApp, chave: string, d: DestinatarioWhatsApp, tituloComunicado: string): Promise<Record<string, string>> {
  if (tipo === 'interessado') {
    const { data } = await sb.from('pre_matriculas').select('aluno_nome, serie_pretendida').eq('id', chave).single()
    return { aluno: data?.aluno_nome ?? d.nome, responsavel: d.responsavel, serie: data?.serie_pretendida ?? '-' }
  }
  if (tipo === 'mensalidade') {
    const { data } = await sb.from('mensalidades').select('mes, valor, vencimento, alunos ( nome_completo ), anos_letivos ( ano )').eq('id', chave).single()
    const m = data as any
    return {
      aluno: m?.alunos?.nome_completo ?? d.nome, responsavel: d.responsavel, valor: brl(m?.valor ?? 0),
      vencimento: m ? dataBr(m.vencimento) : '-', mes_referencia: m ? `${MESES[m.mes]}/${m.anos_letivos?.ano ?? ''}` : '-',
    }
  }
  return { responsavel: d.responsavel, aviso_titulo: tituloComunicado || 'Comunicado do colégio' }
}
