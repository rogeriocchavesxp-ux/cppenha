'use client'

import { Button } from '@/components/ui/Button'
import type { Despesa } from '@/types'

function celula(v: string | number | null): string {
  let t = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`
  return `"${t.replace(/"/g, '""')}"`
}

export function ExportarDespesasCsv({ despesas, nome }: { despesas: Despesa[]; nome: string }) {
  function baixar() {
    const cab = ['Competência', 'Pagamento', 'Descrição', 'Categoria', 'Situação', 'Valor', 'Observação']
    const linhas = despesas.map(d => [
      d.competencia.slice(0, 7), d.data_pagamento ?? '', d.descricao, d.categoria, d.status,
      d.valor.toFixed(2).replace('.', ','), d.observacao ?? '',
    ])
    const csv = [cab, ...linhas].map(l => l.map(celula).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${nome}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <Button type="button" variant="secondary" size="sm" onClick={baixar} disabled={despesas.length === 0}>
      Exportar CSV ({despesas.length})
    </Button>
  )
}
