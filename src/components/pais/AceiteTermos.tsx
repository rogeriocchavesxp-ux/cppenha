'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { aceitarTermos } from '@/actions/termos'

export function AceiteTermos() {
  const router = useRouter()
  const [aceito, setAceito] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()

  function confirmar() {
    iniciar(async () => {
      const res = await aceitarTermos()
      if (!res.ok) { setErro(res.erro); return }
      router.replace('/pais')
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-start gap-2 cursor-pointer text-sm">
        <input type="checkbox" className="mt-1" checked={aceito} onChange={e => setAceito(e.target.checked)} />
        <span>Li e aceito os termos de uso e a política de privacidade do portal da família.</span>
      </label>
      {erro && <p role="alert" className="text-xs px-3 py-2 rounded-md" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>{erro}</p>}
      <div><Button onClick={confirmar} disabled={!aceito} loading={pendente}>Continuar</Button></div>
    </div>
  )
}
