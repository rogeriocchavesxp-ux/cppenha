'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Button } from '@/components/ui/Button'

function Confirmar() {
  const router = useRouter()
  const params = useSearchParams()
  const tokenHash = params.get('token_hash')
  const tipo = params.get('type')
  const valido = !!tokenHash && (tipo === 'invite' || tipo === 'recovery')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function continuar() {
    if (!tokenHash || (tipo !== 'invite' && tipo !== 'recovery')) return
    setLoading(true)
    setErro(null)
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })
    if (error) {
      setErro('Este link expirou ou já foi usado. Peça um novo acesso.')
      setLoading(false)
      return
    }
    router.push('/definir-senha')
  }

  if (!valido) {
    return <p className="text-sm text-center" style={{ color: 'var(--red-600)' }}>Link inválido. Peça um novo acesso.</p>
  }

  return (
    <div className="flex flex-col gap-4 text-center">
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        {tipo === 'invite' ? 'Bem-vindo ao sistema do Colégio Presbiteriano da Penha.' : 'Redefinição de senha.'}
        {' '}Clique para continuar e definir a sua senha.
      </p>
      {erro && (
        <p className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>
      )}
      <Button size="lg" loading={loading} onClick={continuar} className="w-full">Continuar</Button>
    </div>
  )
}

export default function ConfirmarPage() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)' }}>
      <div className="w-full max-w-sm px-6">
        <Suspense fallback={<div className="h-24" />}>
          <Confirmar />
        </Suspense>
      </div>
    </div>
  )
}
