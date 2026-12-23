import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { listarPreMatriculas } from '@/actions/pre-matriculas'
import { listarTurmas, listarAnosLetivos } from '@/actions/turmas'
import { PreMatriculasTabela } from '@/components/secretaria/PreMatriculasTabela'

const ANOS = [2026, 2027, 2028]
const STATUS = ['interessado', 'contatado', 'aguardando_pagamento', 'matriculado', 'desistiu']
const ROTULO: Record<string, string> = {
  interessado: 'Interessados', contatado: 'Contatados', aguardando_pagamento: 'Aguardando pagamento',
  matriculado: 'Matriculados', desistiu: 'Desistiram',
}

type Props = { searchParams: Promise<{ ano?: string; status?: string; q?: string }> }

export default async function PreMatriculasPage({ searchParams }: Props) {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (!perfil.ativo || !['admin', 'secretaria'].includes(perfil.papel)) redirect('/')

  const sp = await searchParams
  const ano = ANOS.includes(Number(sp.ano)) ? Number(sp.ano) : 2027
  const status = STATUS.includes(sp.status ?? '') ? sp.status! : 'todos'
  const busca = (sp.q ?? '').slice(0, 80)

  let erro: string | null = null
  const [todos, turmas, anos] = await Promise.all([
    listarPreMatriculas({ ano }).catch((e: unknown) => { erro = e instanceof Error ? e.message : 'erro desconhecido'; return [] }),
    listarTurmas().catch(() => []),
    listarAnosLetivos().catch(() => []),
  ])
  const norm = (t: string | null) => (t ?? '').toLowerCase()
  const itens = todos.filter(p =>
    (status === 'todos' || p.status === status) &&
    (!busca.trim() || norm(p.aluno_nome).includes(busca.trim().toLowerCase()) || norm(p.responsavel_nome).includes(busca.trim().toLowerCase())),
  )

  const conta = (s: string) => todos.filter(p => p.status === s).length
  const kpis = [
    { rotulo: 'Interessados', valor: conta('interessado') + conta('contatado') },
    { rotulo: 'Aguardando pagamento', valor: conta('aguardando_pagamento') },
    { rotulo: 'Matriculados', valor: conta('matriculado') },
    { rotulo: 'Desistiram', valor: conta('desistiu') },
  ]
  const selectStyle: React.CSSProperties = {
    background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13, color: 'var(--text-primary)',
  }

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="Pré-matrículas"
      descricao="Famílias que demonstraram interesse. Viram matrícula quando o pagamento é registrado."
      breadcrumb={[{ label: 'Secretaria', href: '/secretaria' }, { label: 'Pré-matrículas' }]}
    >
      {erro && (
        <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>
          Não foi possível carregar as pré-matrículas: {erro}
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {kpis.map(k => (
          <Card key={k.rotulo}>
            <p className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>{k.rotulo}</p>
            <p className="font-title text-[34px] font-bold mt-1 leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{k.valor}</p>
          </Card>
        ))}
      </div>

      <form method="get" className="flex gap-3 flex-wrap mb-4">
        <select name="ano" defaultValue={ano} style={selectStyle} aria-label="Ano pretendido">
          {ANOS.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <select name="status" defaultValue={status} style={selectStyle} aria-label="Situação">
          <option value="todos">Todas as situações</option>
          {STATUS.map(s => <option key={s} value={s}>{ROTULO[s]}</option>)}
        </select>
        <input name="q" defaultValue={busca} placeholder="Buscar aluno ou responsável…" style={{ ...selectStyle, minWidth: 240 }} aria-label="Buscar" />
        <button type="submit" className="text-xs font-semibold px-4 rounded-md cursor-pointer" style={{ background: 'var(--navy-900)', color: '#fff', height: 40 }}>Filtrar</button>
      </form>

      <PreMatriculasTabela
        itens={itens}
        turmas={(turmas as any[]).map(t => ({ id: t.id, nome: t.nome, serie: t.serie, turno: t.turno, ano_letivo_id: t.ano_letivo_id }))}
        anos={(anos as any[]).map(a => ({ id: a.id, ano: a.ano }))}
        anoPadrao={ano}
      />
    </AppShell>
  )
}
