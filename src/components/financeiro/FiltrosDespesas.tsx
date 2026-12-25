'use client'

import { CATEGORIAS_DESPESA } from '@/types'

type Props = { ano: number; mes: number; status: string; categoria: string; anos: number[]; busca: string }

const selectStyle: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '6px',
  padding: '0 10px', height: '32px', fontSize: '13px', color: 'var(--text-primary)', outline: 'none', 
}
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export function FiltrosDespesas({ ano, mes, status, categoria, anos, busca }: Props) {
  const enviar = (e: React.ChangeEvent<HTMLSelectElement>) => e.target.form?.requestSubmit()
  return (
    <form className="flex gap-3 flex-wrap" method="get">
      <input
        className="filtro-compacto" type="search" name="busca" defaultValue={busca} placeholder="Buscar despesa…"
        aria-label="Buscar despesa" style={{ ...selectStyle, width: 180 }}
      />
      <select className="filtro-compacto" name="ano" defaultValue={ano} onChange={enviar} style={{ ...selectStyle, width: 96 }} aria-label="Ano">
        {anos.map(a => <option key={a} value={a}>{a}</option>)}
      </select>
      <select className="filtro-compacto" name="mes" defaultValue={mes} onChange={enviar} style={{ ...selectStyle, width: 150 }} aria-label="Mês">
        <option value="0">Todos os meses</option>
        {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select className="filtro-compacto" name="status" defaultValue={status} onChange={enviar} style={{ ...selectStyle, width: 180 }} aria-label="Situação">
        <option value="todos">Todas as situações</option>
        <option value="pago">Pagas</option>
        <option value="previsto">Previstas</option>
        <option value="cancelado">Canceladas</option>
      </select>
      <select className="filtro-compacto" name="categoria" defaultValue={categoria} onChange={enviar} style={{ ...selectStyle, width: 180 }} aria-label="Categoria">
        <option value="todas">Todas as categorias</option>
        {CATEGORIAS_DESPESA.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </form>
  )
}
