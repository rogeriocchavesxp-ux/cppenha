'use server'

import { revalidatePath } from 'next/cache'
import { exigirAdmin } from '@/lib/autorizacao'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { gerarLinkAcesso, enviarEmailAcesso } from '@/lib/acesso'
import type { Papel, ColaboradorListado, Resultado } from '@/types'

const PAPEIS_COLABORADOR: Papel[] = ['admin', 'secretaria', 'coordenador', 'professor']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SENHA_MINIMA = 10

// Erros esperados (validação) viram mensagem para o usuário.
class ErroUsuario extends Error {}

// Erros do servidor em produção chegam ao navegador mascarados. Por isso as ações
// devolvem um resultado com a mensagem, em vez de lançar exceção.
async function executar<T extends object>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    if (e instanceof ErroUsuario) return { ok: false, erro: e.message }
    const msg = e instanceof Error ? e.message : 'erro desconhecido'
    console.error('[colaboradores]', msg)
    return { ok: false, erro: `Falha no servidor: ${msg}` }
  }
}

function validarSenha(senha: string) {
  if (typeof senha !== 'string' || senha.length < SENHA_MINIMA) {
    throw new ErroUsuario(`A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`)
  }
}

export async function listarColaboradores(): Promise<ColaboradorListado[]> {
  const { sb } = await exigirAdmin()
  const { data, error } = await sb.from('perfis').select('*').neq('papel', 'pai').order('nome')
  if (error) throw new Error(error.message)

  const { data: lista } = await createSupabaseAdmin().auth.admin.listUsers({ perPage: 1000 })
  const usuarios = new Map((lista?.users ?? []).map(u => [u.id, u]))

  return (data ?? []).map(p => {
    const u = usuarios.get(p.id)
    return { ...p, email: u?.email ?? null, convitePendente: !!u && !u.email_confirmed_at }
  })
}

function validarDadosNovos(dados: { nome: string; email: string; papel: Papel }) {
  const nome = dados.nome.trim()
  const email = dados.email.trim().toLowerCase()
  if (!nome) throw new ErroUsuario('Informe o nome do colaborador.')
  if (!EMAIL_RE.test(email)) throw new ErroUsuario('Informe um e-mail válido.')
  if (!PAPEIS_COLABORADOR.includes(dados.papel)) throw new ErroUsuario('Papel inválido.')
  return { nome, email }
}

export async function convidarColaborador(dados: { nome: string; email: string; papel: Papel }) {
  return executar(async () => {
    const { sb } = await exigirAdmin()
    const { nome, email } = validarDadosNovos(dados)
    const admin = createSupabaseAdmin()

    let acesso
    try {
      acesso = await gerarLinkAcesso('invite', email, nome)
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      if (/already|registered|exists/i.test(msg)) throw new ErroUsuario('Já existe um usuário com este e-mail.')
      throw e
    }

    const { error } = await sb.from('perfis').insert({ id: acesso.userId, nome, papel: dados.papel, ativo: true })
    if (error) {
      await admin.auth.admin.deleteUser(acesso.userId)
      throw new ErroUsuario('Não foi possível criar o perfil: ' + error.message)
    }

    revalidatePath('/admin/colaboradores')
    try {
      await enviarEmailAcesso('invite', email, nome, acesso.link)
    } catch {
      throw new ErroUsuario('Colaborador cadastrado, mas o e-mail não pôde ser enviado. Use "Reenviar acesso" ou "Definir senha".')
    }
    return { email }
  })
}

export async function criarColaboradorComSenha(dados: { nome: string; email: string; papel: Papel; senha: string }) {
  return executar(async () => {
    const { sb } = await exigirAdmin()
    const { nome, email } = validarDadosNovos(dados)
    validarSenha(dados.senha)
    const admin = createSupabaseAdmin()

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: dados.senha,
      email_confirm: true,
      user_metadata: { nome, trocar_senha: true },
    })
    if (error || !data.user) {
      if (error && /already|registered|exists/i.test(error.message)) {
        throw new ErroUsuario('Já existe um usuário com este e-mail.')
      }
      throw new Error(error?.message ?? 'Não foi possível criar o usuário.')
    }

    const { error: erroPerfil } = await sb
      .from('perfis')
      .insert({ id: data.user.id, nome, papel: dados.papel, ativo: true })
    if (erroPerfil) {
      await admin.auth.admin.deleteUser(data.user.id)
      throw new ErroUsuario('Não foi possível criar o perfil: ' + erroPerfil.message)
    }

    revalidatePath('/admin/colaboradores')
    return { email }
  })
}

export async function definirSenhaColaborador(id: string, senha: string) {
  return executar(async () => {
    const { sb } = await exigirAdmin()
    validarSenha(senha)

    const { data: perfil } = await sb.from('perfis').select('nome, ativo').eq('id', id).single()
    if (!perfil) throw new ErroUsuario('Colaborador não encontrado.')

    const { error } = await createSupabaseAdmin().auth.admin.updateUserById(id, {
      password: senha,
      email_confirm: true,
      user_metadata: { trocar_senha: true },
    })
    if (error) throw new Error(error.message)
    revalidatePath('/admin/colaboradores')
    return {}
  })
}

export async function reenviarAcesso(id: string) {
  return executar(async () => {
    const { sb } = await exigirAdmin()
    const { data: perfil } = await sb.from('perfis').select('nome, ativo').eq('id', id).single()
    if (!perfil) throw new ErroUsuario('Colaborador não encontrado.')
    if (!perfil.ativo) throw new ErroUsuario('Reative o colaborador antes de reenviar o acesso.')

    const { data: u, error } = await createSupabaseAdmin().auth.admin.getUserById(id)
    if (error || !u?.user?.email) throw new ErroUsuario('Usuário de acesso não encontrado.')

    const tipo = u.user.email_confirmed_at ? 'recovery' : 'invite'
    const acesso = await gerarLinkAcesso(tipo, u.user.email, perfil.nome)
    try {
      await enviarEmailAcesso(tipo, u.user.email, perfil.nome, acesso.link)
    } catch (e) {
      console.error('[colaboradores] e-mail', e instanceof Error ? e.message : e)
      throw new ErroUsuario('Não foi possível enviar o e-mail. Use "Definir senha" para entregar o acesso diretamente.')
    }
    return { email: u.user.email }
  })
}

async function outrosAdminsAtivos(sb: Awaited<ReturnType<typeof exigirAdmin>>['sb'], id: string) {
  const { count } = await sb
    .from('perfis')
    .select('id', { count: 'exact', head: true })
    .eq('papel', 'admin')
    .eq('ativo', true)
    .neq('id', id)
  return count ?? 0
}

export async function atualizarColaborador(id: string, payload: {
  nome?: string
  telefone?: string
  papel?: Papel
}) {
  return executar(async () => {
    const { id: euId, sb } = await exigirAdmin()
    if (payload.nome !== undefined && !payload.nome.trim()) throw new ErroUsuario('Informe o nome.')
    if (payload.papel !== undefined && !PAPEIS_COLABORADOR.includes(payload.papel)) throw new ErroUsuario('Papel inválido.')

    if (payload.papel !== undefined) {
      const { data: atual } = await sb.from('perfis').select('papel').eq('id', id).single()
      if (atual && atual.papel !== payload.papel) {
        if (id === euId) throw new ErroUsuario('Você não pode alterar o seu próprio papel.')
        if (atual.papel === 'admin' && (await outrosAdminsAtivos(sb, id)) === 0) {
          throw new ErroUsuario('Deve existir ao menos um administrador ativo.')
        }
      }
    }

    const { data: alterados, error } = await sb
      .from('perfis')
      .update({
        ...(payload.nome !== undefined && { nome: payload.nome.trim() }),
        ...(payload.telefone !== undefined && { telefone: payload.telefone || null }),
        ...(payload.papel !== undefined && { papel: payload.papel }),
        atualizado_em: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id')

    if (error) throw new Error(error.message)
    if (!alterados || alterados.length === 0) throw new ErroUsuario('Colaborador não encontrado ou sem permissão.')
    revalidatePath('/admin/colaboradores')
    return {}
  })
}

export async function alternarAtivo(id: string, ativo: boolean) {
  return executar(async () => {
    const { id: euId, sb } = await exigirAdmin()
    if (id === euId) throw new ErroUsuario('Você não pode desativar o seu próprio acesso.')

    if (!ativo) {
      const { data: alvo } = await sb.from('perfis').select('papel').eq('id', id).single()
      if (alvo?.papel === 'admin' && (await outrosAdminsAtivos(sb, id)) === 0) {
        throw new ErroUsuario('Deve existir ao menos um administrador ativo.')
      }
    }

    const { data: alterados, error } = await sb
      .from('perfis')
      .update({ ativo, atualizado_em: new Date().toISOString() })
      .eq('id', id)
      .select('id')
    if (error) throw new Error(error.message)
    if (!alterados || alterados.length === 0) throw new ErroUsuario('Colaborador não encontrado ou sem permissão.')

    // Bloqueia (ou libera) também o login no Supabase Auth, para valer imediatamente
    const { error: erroAuth } = await createSupabaseAdmin().auth.admin.updateUserById(id, {
      ban_duration: ativo ? 'none' : '876000h',
    })
    if (erroAuth) {
      await sb.from('perfis').update({ ativo: !ativo }).eq('id', id)
      throw new ErroUsuario('Não foi possível ' + (ativo ? 'liberar' : 'bloquear') + ' o acesso: ' + erroAuth.message)
    }
    revalidatePath('/admin/colaboradores')
    return {}
  })
}
