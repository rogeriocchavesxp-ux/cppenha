'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CampoSenha, gerarSenha } from '@/components/admin/CampoSenha'
import { convidarColaborador, criarColaboradorComSenha } from '@/actions/colaboradores'
import type { Papel } from '@/types'

const PAPEIS: { valor: Papel; rotulo: string }[] = [
  { valor: 'professor', rotulo: 'Professor' },
  { valor: 'coordenador', rotulo: 'Coordenador' },
  { valor: 'secretaria', rotulo: 'Secretaria' },
  { valor: 'admin', rotulo: 'Administrador' },
]

const selectStyle: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  borderRadius: '6px', padding: '0 12px', height: '40px', fontSize: '14px', width: '100%', outline: 'none',
}

type Modo = 'convite' | 'senha'

export function ConvidarColaboradorForm() {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>('convite')
  const [senha, setSenha] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)

  function escolherModo(m: Modo) {
    setModo(m)
    if (m === 'senha' && !senha) setSenha(gerarSenha())
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro(null)
    setSucesso(null)
    const form = e.currentTarget
    const fd = new FormData(form)
    const dados = {
      nome:  fd.get('nome') as string,
      email: fd.get('email') as string,
      papel: fd.get('papel') as Papel,
    }
    setLoading(true)
    try {
      const res = modo === 'convite'
        ? await convidarColaborador(dados)
        : await criarColaboradorComSenha({ ...dados, senha })
      if (!res.ok) {
        setErro(res.erro)
      } else if (modo === 'convite') {
        setSucesso(`Convite enviado para ${res.email}. A pessoa define a própria senha pelo link do e-mail.`)
        form.reset()
      } else {
        setSucesso(`Usuário criado: ${res.email}. Entregue a senha temporária à pessoa por um canal seguro. Ela deverá trocá-la no primeiro acesso.`)
        form.reset()
      }
      router.refresh()
    } catch {
      setErro('Não foi possível concluir. Verifique a conexão e tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const opcao = (m: Modo, titulo: string, texto: string) => (
    <label
      className="flex gap-3 items-start cursor-pointer rounded-[var(--radius-sm)] p-3"
      style={{
        border: `1px solid ${modo === m ? 'var(--gold-500)' : 'var(--border)'}`,
        background: modo === m ? 'var(--gold-50)' : 'var(--surface)',
      }}
    >
      <input type="radio" name="modo" checked={modo === m} onChange={() => escolherModo(m)} className="mt-1" />
      <span>
        <span className="block text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{titulo}</span>
        <span className="block text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{texto}</span>
      </span>
    </label>
  )

  return (
    <Card className="mb-5">
      <h2 className="mb-1">Novo usuário</h2>
      <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
        Cadastre um colaborador e escolha como ele recebe o primeiro acesso.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input label="Nome *" name="nome" required autoComplete="off" />
          <Input label="E-mail *" name="email" type="email" required autoComplete="off" />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="papel" className="font-semibold" style={{ color: 'var(--text-primary)', fontSize: '12.5px' }}>
              Papel *
            </label>
            <select id="papel" name="papel" required defaultValue="" style={selectStyle}>
              <option value="" disabled>Selecionar…</option>
              {PAPEIS.map(p => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {opcao('convite', 'Enviar convite por e-mail', 'A pessoa recebe um link e define a própria senha.')}
          {opcao('senha', 'Definir uma senha temporária', 'Você entrega a senha e a pessoa a troca no primeiro acesso.')}
        </div>

        {modo === 'senha' && <CampoSenha valor={senha} onChange={setSenha} />}

        <div>
          <Button type="submit" loading={loading}>
            {modo === 'convite' ? 'Enviar convite' : 'Criar usuário'}
          </Button>
        </div>
      </form>
      {erro && (
        <p role="alert" className="text-xs px-3 py-2 rounded-md mt-3" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>
      )}
      {sucesso && (
        <p role="status" className="text-xs px-3 py-2 rounded-md mt-3" style={{ background: 'var(--green-100)', color: 'var(--green-600)' }}>{sucesso}</p>
      )}
    </Card>
  )
}
