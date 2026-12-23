'use client'

import { CATEGORIAS_DESPESA } from '@/types'

type Props = { ano: number; mes: number; status: string; categoria: string; anos: number[] }

const selectStyle: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '6px',
  padding: '6px 10px', fontSize: '13px', color: 'var(--text-primary)', outline: 'none',
}
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export function FiltrosDespesas({ ano, mes, status, categoria, anos }: Props) {
  const enviar = (e: React.ChangeEvent<HTMLSelectElement>) => e.target.form?.requestSubmit()
  return (
    <form className="flex gap-3 flex-wrap" method="get">
      <select name="ano" defaultValue={ano} onChange={enviar} style={selectStyle} aria-label="Ano">
        {anos.map(a => <option key={a} value={a}>{a}</option>)}
      </select>
      <select name="mes" defaultValue={mes} onChange={enviar} style={selectStyle} aria-label="Mês">
        <option value="0">Todos os meses</option>
        {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select name="status" defaultValue={status} onChange={enviar} style={selectStyle} aria-label="Situação">
        <option value="todos">Todas as situações</option>
        <option value="pago">Pagas</option>
        <option value="previsto">Previstas</option>
        <option value="cancelado">Canceladas</option>
      </select>
      <select name="categoria" defaultValue={categoria} onChange={enviar} style={selectStyle} aria-label="Categoria">
        <option value="todas">Todas as categorias</option>
        {CATEGORIAS_DESPESA.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </form>
  )
}
