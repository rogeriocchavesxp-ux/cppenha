'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { Papel } from '@/types'

const PAPEL_HOME: Record<Papel, string> = {
  admin: '/admin', secretaria: '/secretaria', coordenador: '/coordenacao', professor: '/professor', pai: '/pais',
}
const MINIMO = 10

export default function DefinirSenhaPage() {
  const router = useRouter()
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setErro(null)
    if (senha.length < MINIMO) return setErro(`A senha deve ter pelo menos ${MINIMO} caracteres.`)
    if (senha !== confirmacao) return setErro('As senhas não são iguais.')

    setLoading(true)
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) {
      setErro('Não foi possível salvar a senha. Peça um novo acesso à secretaria.')
      setLoading(false)
      return
    }
    const { data: { user } } = await supabase.auth.getUser()
    const { data: perfil } = user
      ? await supabase.from('perfis').select('papel').eq('id', user.id).single()
      : { data: null }
    router.push(perfil?.papel ? PAPEL_HOME[perfil.papel as Papel] : '/')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)' }}>
      <form onSubmit={salvar} className="w-full max-w-sm px-6 flex flex-col gap-4">
        <h1 className="text-lg font-display text-center" style={{ color: 'var(--navy-900)' }}>Defina a sua senha</h1>
        <Input label="Nova senha *" type="password" value={senha} onChange={e => setSenha(e.target.value)} required autoComplete="new-password" hint={`Mínimo de ${MINIMO} caracteres`} />
        <Input label="Repita a senha *" type="password" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} required autoComplete="new-password" />
        {erro && (
          <p className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>
        )}
        <Button type="submit" size="lg" loading={loading} className="w-full">Salvar senha e entrar</Button>
      </form>
    </div>
  )
}
