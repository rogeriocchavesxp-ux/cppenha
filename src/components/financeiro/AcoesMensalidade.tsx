'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MenuAcoes } from '@/components/ui/MenuAcoes'
import { registrarPagamento } from '@/actions/mensalidades'
import { enviarAvisoInadimplencia } from '@/actions/email'

type Props = { mensalidadeId: string; valor: number; status: string }

export function AcoesMensalidade({ mensalidadeId, valor, status }: Props) {
  const router = useRouter()
  const [carregando, setCarregando] = useState(false)

  async function pagar() {
    const v = valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    if (!confirm(`Confirmar pagamento de ${v}?`)) return
    setCarregando(true)
    try { await registrarPagamento(mensalidadeId); router.refresh() }
    catch (e) { alert(e instanceof Error ? e.message : 'Não foi possível registrar o pagamento.') }
    finally { setCarregando(false) }
  }

  async function avisar() {
    if (!confirm('Enviar aviso de inadimplência por email para o responsável financeiro?')) return
    setCarregando(true)
    try {
      const r = await enviarAvisoInadimplencia(mensalidadeId)
      alert(r.ok ? `Aviso enviado para ${r.enviados} email(s).` : r.erro)
    } catch { alert('Não foi possível enviar o aviso.') }
    finally { setCarregando(false) }
  }

  const aberta = status !== 'pago' && status !== 'isento'
  return (
    <MenuAcoes carregando={carregando} itens={[
      { rotulo: 'Registrar pagamento', onClick: pagar, oculto: !aberta },
      { rotulo: 'Avisar por email', onClick: avisar, oculto: !['pendente', 'atrasado'].includes(status) },
    ]} />
  )
}
