'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { convidarColaborador } from '@/actions/colaboradores'
import type { Papel } from '@/types'

const PAPEIS: { valor: Papel; rotulo: string }[] = [
  { valor: 'professor', rotulo: 'Professor' },
  { valor: 'coordenador', rotulo: 'Coordenador' },
  { valor: 'secretaria', rotulo: 'Secretaria' },
  { valor: 'admin', rotulo: 'Administrador' },
]

const selectStyle: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--navy-200)', color: 'var(--text-primary)',
  borderRadius: '6px', padding: '8px 12px', fontSize: '14px', width: '100%', outline: 'none',
}

export function ConvidarColaboradorForm() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro(null)
    setSucesso(null)
    const form = e.currentTarget
    const fd = new FormData(form)
    setLoading(true)
    try {
      const res = await convidarColaborador({
        nome:  fd.get('nome') as string,
        email: fd.get('email') as string,
        papel: fd.get('papel') as Papel,
      })
      setSucesso(`Convite enviado para ${res.email}. A pessoa define a própria senha pelo link do e-mail.`)
      form.reset()
      router.refresh()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível enviar o convite.')
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="mb-5">
      <h2 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>Convidar colaborador</h2>
      <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
        A pessoa recebe um e-mail com um link para definir a própria senha.
      </p>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <Input label="Nome *" name="nome" required autoComplete="off" />
        <Input label="E-mail *" name="email" type="email" required autoComplete="off" />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="papel"
            className="font-semibold uppercase"
            style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-display)', fontSize: '10px', letterSpacing: '0.1em' }}
          >
            Papel *
          </label>
          <select id="papel" name="papel" required defaultValue="" style={selectStyle}>
            <option value="" disabled>Selecionar…</option>
            {PAPEIS.map(p => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
          </select>
        </div>
        <Button type="submit" loading={loading}>Enviar convite</Button>
      </form>
      {erro && (
        <p className="text-xs px-3 py-2 rounded-md mt-3" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>
      )}
      {sucesso && (
        <p className="text-xs px-3 py-2 rounded-md mt-3" style={{ background: 'var(--green-100)', color: 'var(--green-600)' }}>{sucesso}</p>
      )}
    </Card>
  )
}
