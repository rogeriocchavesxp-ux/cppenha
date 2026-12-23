'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/Input'

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'

export function gerarSenha(tamanho = 14) {
  const bytes = new Uint32Array(tamanho)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => ALFABETO[b % ALFABETO.length]).join('')
}

type Props = {
  valor: string
  onChange: (v: string) => void
  label?: string
}

export function CampoSenha({ valor, onChange, label = 'Senha temporária *' }: Props) {
  const [visivel, setVisivel] = useState(true)
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }

  const botao = 'text-xs font-semibold h-8 px-3 rounded-[var(--radius-sm)] cursor-pointer'
  return (
    <div className="flex flex-col gap-2">
      <Input
        label={label}
        type={visivel ? 'text' : 'password'}
        value={valor}
        onChange={e => onChange(e.target.value)}
        autoComplete="new-password"
        hint="Mínimo de 10 caracteres. A pessoa troca a senha no primeiro acesso."
      />
      <div className="flex gap-2 flex-wrap">
        <button type="button" onClick={() => onChange(gerarSenha())} className={botao}
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
          Gerar senha
        </button>
        <button type="button" onClick={copiar} disabled={!valor} className={botao}
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
          {copiado ? 'Copiada' : 'Copiar'}
        </button>
        <button type="button" onClick={() => setVisivel(v => !v)} className={botao}
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
          {visivel ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
    </div>
  )
}
