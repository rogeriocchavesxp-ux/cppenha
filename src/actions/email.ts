'use server'

import { sendEmail, emailLayout } from '@/lib/mailer'
import { createSupabaseServer } from '@/lib/supabase-server'
import { escaparHtml } from '@/lib/html'
import type { Resultado } from '@/types'

class ErroUsuario extends Error {}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function exigirFinanceiro() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) throw new ErroUsuario('Sem permissão para enviar avisos de cobrança.')
  return sb
}

export async function enviarAvisoInadimplencia(mensalidadeId: string): Promise<Resultado<{ enviados: number }>> {
  try {
    return { ok: true, ...(await enviarAviso(mensalidadeId)) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    console.error('[aviso inadimplência]', e instanceof Error ? e.message : e)
    return { ok: false, erro: 'Falha no servidor ao enviar o aviso.' }
  }
}

async function enviarAviso(mensalidadeId: string) {
  const sb = await exigirFinanceiro()

  const { data: m, error } = await sb
    .from('mensalidades')
    .select('*, alunos ( id, nome_completo ), anos_letivos ( ano )')
    .eq('id', mensalidadeId)
    .single()

  if (error || !m) throw new ErroUsuario('Mensalidade não encontrada.')
  if (m.status === 'pago') throw new ErroUsuario('Esta mensalidade já está paga.')

  // emails do(s) responsável(is) financeiro(s), direto do cadastro
  const { data: resps } = await sb
    .from('responsaveis')
    .select('email')
    .eq('aluno_id', (m as any).alunos?.id)
    .eq('financeiro', true)

  if (!resps || resps.length === 0) throw new ErroUsuario('Responsável financeiro não cadastrado.')
  const emails = [...new Set(resps.map(r => (r.email ?? '').trim()).filter(e => e && EMAIL_RE.test(e)))]
  if (emails.length === 0) throw new ErroUsuario('O responsável financeiro não tem email cadastrado.')

  const MES_LABEL = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

  const aluno     = escaparHtml((m as any).alunos?.nome_completo ?? 'seu filho(a)')
  const mes       = MES_LABEL[m.mes] ?? String(m.mes)
  const ano       = (m as any).anos_letivos?.ano ?? ''
  const valor     = m.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const vencimento = new Date(m.vencimento + 'T12:00:00').toLocaleDateString('pt-BR')
  const appUrl    = process.env.NEXT_PUBLIC_APP_URL ?? ''

  const corpo = `
    <h2 style="margin:0 0 16px;font-size:20px;color:#991B1B;">Aviso de Mensalidade em Atraso</h2>
    <p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.7;">
      Prezado(a) responsável,<br/><br/>
      Identificamos que a mensalidade de <strong>${mes}/${ano}</strong> referente ao aluno
      <strong>${aluno}</strong> encontra-se em aberto.
    </p>
    <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
      <tr style="background:#F9FAFB;">
        <td style="padding:10px 16px;font-size:13px;color:#6B7280;border:1px solid #E5E7EB;">Aluno</td>
        <td style="padding:10px 16px;font-size:14px;color:#111827;font-weight:600;border:1px solid #E5E7EB;">${aluno}</td>
      </tr>
      <tr>
        <td style="padding:10px 16px;font-size:13px;color:#6B7280;border:1px solid #E5E7EB;">Referência</td>
        <td style="padding:10px 16px;font-size:14px;color:#111827;border:1px solid #E5E7EB;">${mes}/${ano}</td>
      </tr>
      <tr style="background:#F9FAFB;">
        <td style="padding:10px 16px;font-size:13px;color:#6B7280;border:1px solid #E5E7EB;">Valor</td>
        <td style="padding:10px 16px;font-size:14px;color:#111827;font-weight:600;border:1px solid #E5E7EB;">${valor}</td>
      </tr>
      <tr>
        <td style="padding:10px 16px;font-size:13px;color:#6B7280;border:1px solid #E5E7EB;">Vencimento</td>
        <td style="padding:10px 16px;font-size:14px;color:#991B1B;font-weight:600;border:1px solid #E5E7EB;">${vencimento}</td>
      </tr>
    </table>
    <p style="margin:0 0 24px;font-size:14px;color:#374151;line-height:1.7;">
      Regularize sua situação pelo portal do responsável ou entre em contato com a secretaria.
    </p>
    ${appUrl ? `<a href="${appUrl}/pais/financeiro" style="display:inline-block;background:#0D2A4D;color:#FFFFFF;padding:12px 24px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;">Acessar Portal do Responsável</a>` : ''}
  `

  const envios = await Promise.allSettled(
    emails.map(email =>
      sendEmail({
        to:      email,
        subject: `[CPP] Mensalidade em atraso — ${mes}/${ano}`,
        html:    emailLayout(corpo),
      })
    )
  )

  const enviados = envios.filter(e => e.status === 'fulfilled').length
  if (enviados === 0) throw new ErroUsuario('Não foi possível enviar o email. Tente novamente mais tarde.')
  return { enviados }
}
