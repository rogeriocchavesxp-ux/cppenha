import { headers } from 'next/headers'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { sendEmail, emailLayout } from '@/lib/mailer'
import { escaparHtml } from '@/lib/html'

export type TipoAcesso = 'invite' | 'recovery'

// O endereço do link vem da configuração, nunca do cabeçalho da requisição
// (evita que alguém peça um e-mail com link para outro site). Só localhost é aceito para testes.
async function urlBase(): Promise<string> {
  const host = (await headers()).get('host') ?? ''
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`
  const url = process.env.NEXT_PUBLIC_APP_URL
  if (!url) throw new Error('NEXT_PUBLIC_APP_URL não configurada.')
  return url.replace(/\/$/, '')
}

export async function gerarLinkAcesso(tipo: TipoAcesso, email: string, nome?: string) {
  const admin = createSupabaseAdmin()
  const { data, error } = await admin.auth.admin.generateLink(
    tipo === 'invite'
      ? { type: 'invite', email, options: { data: { nome } } }
      : { type: 'recovery', email },
  )
  if (error || !data?.properties?.hashed_token || !data.user) {
    throw new Error(error?.message ?? 'Não foi possível gerar o link de acesso.')
  }
  const base = await urlBase()
  const link = `${base}/auth/confirmar?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=${tipo}`
  return { userId: data.user.id, link }
}

export async function enviarEmailAcesso(tipo: TipoAcesso, email: string, nome: string, link: string) {
  const convite = tipo === 'invite'
  const corpo = `
    <h2 style="margin:0 0 16px;font-size:20px;color:#0D2A4D;">${convite ? 'Seu acesso ao sistema' : 'Redefinição de senha'}</h2>
    <p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.7;">
      Olá, ${escaparHtml(nome)}.<br/><br/>
      ${convite
        ? 'Você foi cadastrado no sistema do Colégio Presbiteriano da Penha. Para começar, defina a sua senha.'
        : 'Recebemos um pedido para redefinir a sua senha. Se não foi você, ignore este e-mail.'}
    </p>
    <a href="${link}" style="display:inline-block;background:#0D2A4D;color:#FFFFFF;padding:12px 24px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;">Definir minha senha</a>
    <p style="margin:24px 0 0;font-size:13px;color:#6B7280;line-height:1.6;">O link vale por tempo limitado e só pode ser usado uma vez.</p>
  `
  await sendEmail({
    to: email,
    subject: convite ? '[CPP] Seu acesso ao sistema' : '[CPP] Redefinição de senha',
    html: emailLayout(corpo),
  })
}
