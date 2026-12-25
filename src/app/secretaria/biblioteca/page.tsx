import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { BibliotecaAcervo } from '@/components/biblioteca/BibliotecaAcervo'
import { TabelaEmprestimos, TabelaReservas } from '@/components/biblioteca/BibliotecaMovimento'
import { listarLivros, listarEmprestimos, listarReservas } from '@/actions/biblioteca'
import { listarTurmas } from '@/actions/turmas'

const ABAS = [
  { chave: 'acervo', rotulo: 'Acervo' },
  { chave: 'emprestimos', rotulo: 'Empréstimos' },
  { chave: 'reservas', rotulo: 'Reservas' },
] as const

type Props = { searchParams: Promise<{ aba?: string; q?: string; historico?: string; turma?: string }> }

export default async function BibliotecaPage({ searchParams }: Props) {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (!perfil.ativo || !['admin', 'secretaria'].includes(perfil.papel)) redirect('/')

  const sp = await searchParams
  const aba = ABAS.some(a => a.chave === sp.aba) ? sp.aba! : 'acervo'
  const busca = (sp.q ?? '').slice(0, 80)
  const historico = sp.historico === '1'
  const turmaFiltro = (sp.turma ?? '').slice(0, 60)

  let erro: string | null = null
  const tentar = <T,>(p: Promise<T>, vazio: T) => p.catch((e: unknown) => { erro = e instanceof Error ? e.message : 'erro desconhecido'; return vazio })

  const [livros, abertos, reservas] = await Promise.all([
    aba === 'acervo' ? tentar(listarLivros(busca), []) : Promise.resolve([]),
    aba === 'emprestimos' ? tentar(listarEmprestimos(!historico), []) : tentar(listarEmprestimos(true), []),
    aba === 'reservas' ? tentar(listarReservas(), []) : Promise.resolve([]),
  ])
  const base = aba === 'emprestimos' && historico ? await tentar(listarEmprestimos(false), []) : abertos
  const turmasCadastro = aba === 'emprestimos' ? await tentar(listarTurmas(), []) : []
  const turmasLista = [...new Set([...(turmasCadastro as any[]).map(t => t.nome as string), ...base.map(e => e.tomador_turma).filter((t): t is string => !!t)])].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const lista = turmaFiltro ? base.filter(e => e.tomador_turma === turmaFiltro) : base
  const atrasados = abertos.filter(e => e.atrasado).length
  const todosLivros = aba === 'acervo' ? livros : []

  const kpis = [
    { rotulo: 'Emprestados agora', valor: abertos.length },
    { rotulo: 'Em atraso', valor: atrasados },
    { rotulo: aba === 'acervo' ? 'Títulos listados' : 'Reservas ativas', valor: aba === 'acervo' ? todosLivros.length : reservas.length },
  ]

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo="Biblioteca"
      descricao="Acervo, empréstimos e reservas de livros."
      breadcrumb={[{ label: 'Secretaria', href: '/secretaria' }, { label: 'Biblioteca' }]}
    >
      {erro && <p role="alert" className="text-sm px-4 py-3 rounded-md mb-5" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>Não foi possível carregar: {erro}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {kpis.map(k => (
          <Card key={k.rotulo}>
            <p className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>{k.rotulo}</p>
            <p className="font-title text-[34px] font-bold mt-1 leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{k.valor}</p>
          </Card>
        ))}
      </div>

      <nav aria-label="Seções da biblioteca" className="flex gap-1 mb-5 flex-wrap" style={{ borderBottom: '1px solid var(--border-soft)' }}>
        {ABAS.map(a => (
          <Link key={a.chave} href={`/secretaria/biblioteca?aba=${a.chave}`} aria-current={a.chave === aba ? 'page' : undefined}
            className="px-4 py-2.5 text-sm font-semibold -mb-px"
            style={{ color: a.chave === aba ? 'var(--navy-900)' : 'var(--text-secondary)', borderBottom: `2px solid ${a.chave === aba ? 'var(--gold-500)' : 'transparent'}` }}>
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {aba === 'acervo' && (
        <>
          <form method="get" className="flex gap-3 mb-4">
            <input type="hidden" name="aba" value="acervo" />
            <input name="q" defaultValue={busca} placeholder="Buscar por título, autor, ISBN ou categoria…" aria-label="Buscar livro"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13, minWidth: 300 }} />
            <button type="submit" className="text-xs font-semibold px-4 rounded-md cursor-pointer" style={{ background: 'var(--navy-900)', color: '#fff', height: 40 }}>Buscar</button>
          </form>
          <BibliotecaAcervo livros={livros} />
        </>
      )}

      {aba === 'emprestimos' && (
        <>
          <form method="get" className="flex gap-3 mb-3 items-center flex-wrap">
            <input type="hidden" name="aba" value="emprestimos" />
            {historico && <input type="hidden" name="historico" value="1" />}
            <select name="turma" defaultValue={turmaFiltro} aria-label="Turma" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13 }}>
              <option value="">Todas as turmas</option>
              {turmasLista.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <button type="submit" className="text-xs font-semibold px-4 rounded-md cursor-pointer" style={{ background: 'var(--navy-900)', color: '#fff', height: 40 }}>Filtrar</button>
          </form>
          <p className="text-sm mb-3">
            <Link href={`/secretaria/biblioteca?aba=emprestimos${historico ? '' : '&historico=1'}`} className="font-semibold underline">
              {historico ? 'Ver só os abertos' : 'Ver histórico completo'}
            </Link>
          </p>
          <TabelaEmprestimos itens={lista} historico={historico} />
        </>
      )}

      {aba === 'reservas' && <TabelaReservas itens={reservas} />}
    </AppShell>
  )
}
