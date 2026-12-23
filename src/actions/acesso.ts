'use server'

import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { gerarLinkAcesso, enviarEmailAcesso } from '@/lib/acesso'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// A resposta é sempre a mesma, exista o e-mail ou não, para não revelar quem tem cadastro.
export async function solicitarRecuperacao(email: string): Promise<void> {
  const endereco = email.trim().toLowerCase()
  if (!EMAIL_RE.test(endereco)) return
  try {
    const { userId, link } = await gerarLinkAcesso('recovery', endereco)
    const { data: perfil } = await createSupabaseAdmin()
      .from('perfis')
      .select('nome, ativo')
      .eq('id', userId)
      .single()
    if (!perfil?.ativo) return
    await enviarEmailAcesso('recovery', endereco, perfil.nome, link)
  } catch {
    // usuário inexistente, convite pendente ou falha de envio: nada a informar
  }
}
