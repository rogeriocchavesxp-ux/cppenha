'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { atualizarColaborador, alternarAtivo, reenviarAcesso, definirSenhaColaborador } from '@/actions/colaboradores'
import { CampoSenha, gerarSenha } from '@/components/admin/CampoSenha'
import { ConvidarColaboradorForm } from '@/components/admin/ConvidarColaboradorForm'
import type { Papel, ColaboradorListado } from '@/types'

interface Props {
  colaboradores: ColaboradorListado[]
  currentUserId: string
  erroCarregar?: string | null
}

const PAPEL_LABEL: Record<Papel, string> = {
  admin:       'Administrador',
  secretaria:  'Secretaria',
  coordenador: 'Coordenador',
  professor:   'Professor',
  pai:         'Responsável',
}

const PAPEIS_EDITAVEIS: Papel[] = ['admin', 'secretaria', 'coordenador', 'professor']

const selectStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  color: 'var(--text-primary)',
  borderRadius: '6px',
  padding: '6px 10px',
  fontSize: '13px',
  outline: 'none',
}

function ColaboradorRow({ c, isSelf }: { c: ColaboradorListado; isSelf: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(c.nome)
  const [telefone, setTelefone] = useState(c.telefone ?? '')
  const [papel, setPapel] = useState<Papel>(c.papel)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null)
  const [definindoSenha, setDefinindoSenha] = useState(false)
  const [novaSenha, setNovaSenha] = useState('')
  const [erroSenha, setErroSenha] = useState<string | null>(null)
  const [senhaDefinida, setSenhaDefinida] = useState<string | null>(null)

  function salvar() {
    startTransition(async () => {
      try {
        const res = await atualizarColaborador(c.id, { nome, telefone: telefone || undefined, papel })
        if (!res.ok) { setErro(res.erro); return }
        setEditando(false)
        setErro(null)
        router.refresh()
      } catch {
        setErro('Não foi possível salvar. Tente novamente.')
      }
    })
  }

  function toggleAtivo() {
    const acao = c.ativo ? 'desativar' : 'reativar'
    if (!confirm(`Deseja ${acao} o acesso de ${c.nome}?`)) return
    startTransition(async () => {
      try {
        const res = await alternarAtivo(c.id, !c.ativo)
        if (!res.ok) { setAviso({ erro: true, texto: res.erro }); return }
        setAviso(null)
        router.refresh()
      } catch {
        setAviso({ erro: true, texto: 'Não foi possível alterar o acesso.' })
      }
    })
  }

  function reenviar() {
    if (!confirm(`Enviar um novo link de acesso para ${c.email}?`)) return
    startTransition(async () => {
      try {
        const res = await reenviarAcesso(c.id)
        setAviso(res.ok ? { erro: false, texto: `Link enviado para ${res.email}.` } : { erro: true, texto: res.erro })
      } catch {
        setAviso({ erro: true, texto: 'Não foi possível reenviar.' })
      }
    })
  }

  function salvarSenha() {
    startTransition(async () => {
      try {
        const res = await definirSenhaColaborador(c.id, novaSenha)
        if (!res.ok) { setErroSenha(res.erro); return }
        setSenhaDefinida(novaSenha)
        setDefinindoSenha(false)
        setErroSenha(null)
        router.refresh()
      } catch {
        setErroSenha('Não foi possível definir a senha. Tente novamente.')
      }
    })
  }

  function abrirSenha() {
    setNovaSenha(gerarSenha())
    setErroSenha(null)
    setSenhaDefinida(null)
    setDefinindoSenha(true)
  }

  if (editando) {
    return (
      <tr style={{ borderBottom: '1px solid var(--border-soft)', background: 'var(--surface-raised)' }}>
        <td className="px-5 py-3" colSpan={4}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Nome</label>
              <input value={nome} onChange={e => setNome(e.target.value)} style={selectStyle} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Telefone</label>
              <input value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(11) 99999-9999" style={selectStyle} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Papel</label>
              <select value={papel} onChange={e => setPapel(e.target.value as Papel)} style={selectStyle} disabled={isSelf}>
                {PAPEIS_EDITAVEIS.map(p => (
                  <option key={p} value={p}>{PAPEL_LABEL[p]}</option>
                ))}
              </select>
            </div>
          </div>
          {erro && <p className="text-xs mb-2" style={{ color: 'var(--red-600)' }}>{erro}</p>}
          <div className="flex gap-2">
            <Button size="sm" loading={isPending} onClick={salvar}>Salvar</Button>
            <Button size="sm" variant="secondary" onClick={() => { setEditando(false); setErro(null) }}>Cancelar</Button>
          </div>
        </td>
      </tr>
    )
  }

  const linhaPrincipal = (
    <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <td className="px-5 py-3">
        <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{c.nome}</p>
        {c.email && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{c.email}</p>}
        {c.telefone && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{c.telefone}</p>}
        {aviso && (
          <p className="text-xs mt-1" role="status" style={{ color: aviso.erro ? 'var(--red-600)' : 'var(--green-600)' }}>{aviso.texto}</p>
        )}
      </td>
      <td className="px-5 py-3">
        <Badge variant={c.papel === 'admin' ? 'warning' : 'info'}>{PAPEL_LABEL[c.papel]}</Badge>
      </td>
      <td className="px-5 py-3">
        <Badge variant={!c.ativo ? 'default' : c.convitePendente ? 'warning' : 'success'}>
          {!c.ativo ? 'Inativo' : c.convitePendente ? 'Convite pendente' : 'Ativo'}
        </Badge>
      </td>
      <td className="px-5 py-3">
        <div className="flex gap-4 justify-end">
          <button
            onClick={() => setEditando(true)}
            className="text-xs font-medium"
            style={{ color: 'var(--navy-700)' }}
          >
            Editar
          </button>
          {c.ativo && (
            <button onClick={abrirSenha} disabled={isPending} className="text-xs font-medium" style={{ color: 'var(--navy-700)' }}>
              Definir senha
            </button>
          )}
          {c.ativo && c.email && (
            <button onClick={reenviar} disabled={isPending} className="text-xs font-medium" style={{ color: 'var(--navy-700)' }}>
              Reenviar acesso
            </button>
          )}
          {!isSelf && (
            <button
              onClick={toggleAtivo}
              disabled={isPending}
              className="text-xs font-medium"
              style={{ color: c.ativo ? 'var(--red-600)' : 'var(--green-600)' }}
            >
              {c.ativo ? 'Desativar' : 'Ativar'}
            </button>
          )}
        </div>
      </td>
    </tr>
  )

  return (
    <>
      {linhaPrincipal}
      {definindoSenha && (
        <tr style={{ borderBottom: '1px solid var(--border-soft)', background: 'var(--surface-raised)' }}>
          <td className="px-5 py-4" colSpan={4}>
            <p className="text-sm font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>Definir senha para {c.nome}</p>
            <div className="max-w-md">
              <CampoSenha valor={novaSenha} onChange={setNovaSenha} label="Nova senha temporária *" />
            </div>
            {erroSenha && <p role="alert" className="text-xs mt-2" style={{ color: 'var(--red-600)' }}>{erroSenha}</p>}
            <div className="flex gap-2 mt-3">
              <Button size="sm" loading={isPending} onClick={salvarSenha}>Salvar senha</Button>
              <Button size="sm" variant="secondary" onClick={() => setDefinindoSenha(false)}>Cancelar</Button>
            </div>
          </td>
        </tr>
      )}
      {senhaDefinida && (
        <tr style={{ borderBottom: '1px solid var(--border-soft)', background: 'var(--green-100)' }}>
          <td className="px-5 py-3 text-xs" colSpan={4} style={{ color: 'var(--green-600)' }}>
            Senha definida para {c.nome}: <strong className="font-mono">{senhaDefinida}</strong>. Entregue por um canal seguro. Ela será trocada no próximo acesso.
            <button onClick={() => setSenhaDefinida(null)} className="ml-3 underline cursor-pointer">Fechar</button>
          </td>
        </tr>
      )}
    </>
  )
}

export function ColaboradoresTable({ colaboradores, currentUserId, erroCarregar }: Props) {
  return (
    <>
      <ConvidarColaboradorForm />
      {erroCarregar && (
        <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>
          Não foi possível carregar a lista de colaboradores: {erroCarregar}
        </p>
      )}
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {colaboradores.length} colaborador{colaboradores.length !== 1 ? 'es' : ''} cadastrado{colaboradores.length !== 1 ? 's' : ''}
        </p>
      </div>

      <Card padding="none">
        {colaboradores.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Nenhum colaborador cadastrado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                  {['Colaborador', 'Papel', 'Status', ''].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {colaboradores.map(c => (
                  <ColaboradorRow key={c.id} c={c} isSelf={c.id === currentUserId} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
