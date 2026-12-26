import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

function segredoValido(recebido: string | null) {
  const esperado = process.env.INFINITEPAY_WEBHOOK_SECRET
  if (!esperado || !recebido) return false
  const a = Buffer.from(recebido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(req: NextRequest) {
  if (process.env.PAGAMENTO_ONLINE_ATIVO !== 'true' || !process.env.INFINITEPAY_WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false }, { status: 503 })
  }
  if (!segredoValido(req.nextUrl.searchParams.get('s'))) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  try {
    const body = await req.json()

    // InfinitePay envia: status, external_id (= mensalidade id), transaction_nsu, amount
    if (body.status !== 'approved' && body.status !== 'paid') {
      return NextResponse.json({ ok: true })
    }

    const mensalidadeId = body.external_id ?? body.order_nsu
    if (!mensalidadeId || typeof mensalidadeId !== 'string') return NextResponse.json({ ok: true })

    const { data: m } = await sb.from('mensalidades').select('valor, status').eq('id', mensalidadeId).maybeSingle()
    if (!m || !['pendente', 'atrasado'].includes(m.status)) return NextResponse.json({ ok: true })

    const valorPago = typeof body.amount === 'number' ? body.amount / 100 : null
    if (valorPago !== null && Math.abs(valorPago - Number(m.valor)) > 0.009) {
      console.error('[infinitepay] valor divergente', mensalidadeId)
      return NextResponse.json({ ok: true })
    }

    const hoje = new Date().toISOString().split('T')[0]
    await sb
      .from('mensalidades')
      .update({ status: 'pago', pago_em: hoje, valor_pago: valorPago ?? m.valor, atualizado_em: new Date().toISOString() })
      .eq('id', mensalidadeId)
      .in('status', ['pendente', 'atrasado'])

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
