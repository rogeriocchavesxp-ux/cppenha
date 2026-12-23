'use client'

import type { AnoLetivo } from '@/types'

type Props = { anos: AnoLetivo[]; status: string; anoLetivoId: string }

const selectStyle: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '6px',
  padding: '6px 10px', fontSize: '13px', color: 'var(--text-primary)', outline: 'none',
}

export function FiltrosFinanceiro({ anos, status, anoLetivoId }: Props) {
  return (
    <form className="flex gap-3 mb-4 flex-wrap" method="get">
      <select name="status" defaultValue={status} onChange={e => e.target.form?.requestSubmit()} style={selectStyle}>
        <option value="todos">Todos</option>
        <option value="pendente">Pendentes</option>
        <option value="atrasado">Atrasadas</option>
        <option value="pago">Pagas</option>
      </select>
      <select name="anoLetivoId" defaultValue={anoLetivoId} onChange={e => e.target.form?.requestSubmit()} style={selectStyle}>
        <option value="">Todos os anos</option>
        {anos.map(a => (
          <option key={a.id} value={a.id}>{a.ano}{a.ativo ? ' (ativo)' : ''}</option>
        ))}
      </select>
    </form>
  )
}
