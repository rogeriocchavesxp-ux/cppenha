'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { solicitarRecuperacao } from '@/actions/acesso'

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    await solicitarRecuperacao(email)
    setEnviado(true)
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)' }}>
      <div className="w-full max-w-sm px-6 flex flex-col gap-4">
        <h1 className="text-lg font-display text-center" style={{ color: 'var(--navy-900)' }}>Recuperar acesso</h1>
        {enviado ? (
          <p className="text-sm text-center" style={{ color: 'var(--text-secondary)' }}>
            Se o e-mail estiver cadastrado, enviaremos um link para definir uma nova senha. Verifique também a caixa de spam.
          </p>
        ) : (
          <form onSubmit={enviar} className="flex flex-col gap-4">
            <Input label="E-mail *" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
            <Button type="submit" size="lg" loading={loading} className="w-full">Enviar link</Button>
          </form>
        )}
        <Link href="/" className="text-xs text-center font-medium" style={{ color: 'var(--navy-700)' }}>Voltar ao login</Link>
      </div>
    </div>
  )
}
