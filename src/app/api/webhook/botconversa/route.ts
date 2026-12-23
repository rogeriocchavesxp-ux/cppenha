import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { normalizarTelefone } from '@/lib/botconversa'

// Entrada de leads pelo bot. No BotConversa (bloco "Integração"), configure:
//   POST https://<dominio>/api/webhook/botconversa
//   Cabeçalho: x-webhook-secret = valor de BOTCONVERSA_WEBHOOK_SECRET
//   Corpo JSON: { "aluno": "...", "responsavel": "...", "telefone": "...", "serie": "...", "ano": 2027, "email": "..." }
// Este endpoint nunca grava o corpo no log (contém dados pessoais).

const LIMITE_CORPO = 4_000

function segredoValido(recebido: string | null): boolean {
  const esperado = process.env.BOTCONVERSA_WEBHOOK_SECRET
  if (!esperado || esperado.length < 16 || !recebido) return false
  const a = Buffer.from(recebido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

function texto(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)
  return t || null
}

export async function POST(req: NextRequest) {
  if (!process.env.BOTCONVERSA_WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false }, { status: 503 })
  }
  if (!segredoValido(req.headers.get('x-webhook-secret'))) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  let corpo: Record<string, unknown>
  try {
    const bruto = await req.text()
    if (bruto.length > LIMITE_CORPO) return NextResponse.json({ ok: false }, { status: 413 })
    const j = JSON.parse(bruto)
    if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error()
    corpo = j as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const aluno = texto(corpo.aluno, 120)
  const responsavel = texto(corpo.responsavel, 120)
  const telefone = normalizarTelefone(typeof corpo.telefone === 'string' || typeof corpo.telefone === 'number' ? String(corpo.telefone) : null)
  if (!aluno || !telefone) return NextResponse.json({ ok: false }, { status: 422 })

  const email = texto(corpo.email, 160)
  const emailOk = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
  const anoNum = Number(corpo.ano)
  const ano = Number.isInteger(anoNum) && anoNum >= 2026 && anoNum <= 2030 ? anoNum : 2027
  const chave = `bot-${telefone}-${aluno.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}`.slice(0, 200)

  try {
    const sb = createSupabaseAdmin()
    const { error } = await sb.from('pre_matriculas').upsert({
      aluno_nome: aluno,
      responsavel_nome: responsavel,
      telefone,
      email: emailOk,
      serie_pretendida: texto(corpo.serie, 60),
      ano_pretendido: ano,
      origem: 'WhatsApp (bot)',
      autoriza_contato: true,
      status: 'interessado',
      chave_importacao: chave,
    }, { onConflict: 'chave_importacao', ignoreDuplicates: true })
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[webhook botconversa] falha ao gravar:', e instanceof Error ? e.message : 'erro')
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
