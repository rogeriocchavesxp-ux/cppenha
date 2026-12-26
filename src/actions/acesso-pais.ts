'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabase-server'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { gerarLinkAcesso, enviarEmailAcesso } from '@/lib/acesso'
import type { Resultado } from '@/types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

class ErroUsuario extends Error {}

async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[acesso-pais]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

async function exigirSecretaria() {
  const sb = await createSupabaseServer()
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) throw new ErroUsuario('Sessão expirada. Entre novamente.')
  const { data: perfil } = await sb.from('perfis').select('papel, ativo').eq('id', user.id).single()
  if (!perfil?.ativo || !['admin', 'secretaria'].includes(perfil.papel)) {
    throw new ErroUsuario('Sem permissão para gerenciar o acesso das famílias.')
  }
  return sb
}

const escaparLike = (v: string) => v.replace(/[\\%_]/g, c => `\\${c}`)

export async function convidarResponsavel(responsavelId: string) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const admin = createSupabaseAdmin()

    const { data: r } = await sb
      .from('responsaveis')
      .select('id, nome, email, perfil_id')
      .eq('id', responsavelId)
      .maybeSingle()
    if (!r) throw new ErroUsuario('Responsável não encontrado.')

    const email = (r.email ?? '').trim().toLowerCase()
    if (!EMAIL_RE.test(email)) throw new ErroUsuario('Cadastre um e-mail válido para este responsável antes de convidar.')

    // Mesmo e-mail em outro cadastro (pai com dois filhos): reaproveita a conta.
    let perfilId: string | null = r.perfil_id
    if (!perfilId) {
      const { data: irmao } = await sb
        .from('responsaveis')
        .select('perfil_id')
        .ilike('email', escaparLike(email))
        .not('perfil_id', 'is', null)
        .limit(1)
        .maybeSingle()
      perfilId = irmao?.perfil_id ?? null
    }

    if (perfilId) {
      const { data: perfil } = await admin.from('perfis').select('papel, ativo').eq('id', perfilId).single()
      if (!perfil || perfil.papel !== 'pai') throw new ErroUsuario('Este e-mail pertence a um usuário que não é responsável. Use outro e-mail.')
      if (!perfil.ativo) throw new ErroUsuario('O acesso deste responsável está revogado. Reative-o antes de reenviar.')
      if (!r.perfil_id) {
        await admin.from('responsaveis').update({ perfil_id: perfilId }).eq('id', r.id)
      }
      const { data: u, error } = await admin.auth.admin.getUserById(perfilId)
      if (error || !u?.user?.email) throw new ErroUsuario('Conta de acesso não encontrada.')
      const tipo = u.user.email_confirmed_at ? 'recovery' : 'invite'
      const acesso = await gerarLinkAcesso(tipo, u.user.email, r.nome)
      try {
        await enviarEmailAcesso(tipo, u.user.email, r.nome, acesso.link)
      } catch {
        throw new ErroUsuario('Não foi possível enviar o e-mail. Tente novamente em instantes.')
      }
      revalidatePath('/secretaria/alunos')
      return { email, novo: false }
    }

    let acesso
    try {
      acesso = await gerarLinkAcesso('invite', email, r.nome)
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      if (/already|registered|exists/i.test(msg)) throw new ErroUsuario('Este e-mail já pertence a outro usuário do sistema. Use outro e-mail.')
      throw e
    }

    const { error: ePerfil } = await admin.from('perfis').insert({ id: acesso.userId, nome: r.nome, papel: 'pai', ativo: true })
    if (ePerfil) {
      await admin.auth.admin.deleteUser(acesso.userId)
      throw new Error('Não foi possível criar o perfil: ' + ePerfil.message)
    }
    await admin.from('responsaveis').update({ perfil_id: acesso.userId }).eq('id', r.id)
    await admin.from('responsaveis').update({ perfil_id: acesso.userId }).ilike('email', escaparLike(email)).is('perfil_id', null)

    revalidatePath('/secretaria/alunos')
    try {
      await enviarEmailAcesso('invite', email, r.nome, acesso.link)
    } catch {
      throw new ErroUsuario('Acesso criado, mas o e-mail não pôde ser enviado. Use "Reenviar acesso".')
    }
    return { email, novo: true }
  })
}

export async function alternarAcessoResponsavel(responsavelId: string, ativo: boolean) {
  return executar(async () => {
    const sb = await exigirSecretaria()
    const { data: r } = await sb.from('responsaveis').select('perfil_id').eq('id', responsavelId).maybeSingle()
    if (!r?.perfil_id) throw new ErroUsuario('Este responsável ainda não tem acesso.')
    const admin = createSupabaseAdmin()
    const { data: perfil } = await admin.from('perfis').select('papel').eq('id', r.perfil_id).single()
    if (perfil?.papel !== 'pai') throw new ErroUsuario('Este usuário não é um responsável.')
    const { error } = await admin.from('perfis').update({ ativo }).eq('id', r.perfil_id)
    if (error) throw new Error(error.message)
    revalidatePath('/secretaria/alunos')
    return {}
  })
}

export async function situacaoAcessoResponsaveis(perfilIds: string[]): Promise<Record<string, boolean>> {
  const sb = await exigirSecretaria()
  const ids = perfilIds.filter(Boolean)
  if (ids.length === 0) return {}
  const { data } = await createSupabaseAdmin().from('perfis').select('id, ativo').in('id', ids)
  return Object.fromEntries((data ?? []).map(p => [p.id, p.ativo !== false]))
}
