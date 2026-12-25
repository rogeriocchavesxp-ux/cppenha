import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { listarComunicados } from '@/actions/comunicados'
import { NovoComunicadoForm } from '@/components/comunicados/NovoComunicadoForm'
import { AcoesComunicado } from '@/components/comunicados/AcoesComunicado'
import { listarTurmas, listarAnosLetivos } from '@/actions/turmas'

const DESTINO_LABEL: Record<string, string> = {
  todos: 'Todas as famílias', serie: 'Série', turma: 'Turma', aluno: 'Aluno', colaboradores: 'Colaboradores',
}

const GESTORES = ['admin', 'secretaria', 'coordenador'] as const

type Props = { searchParams: Promise<{ q?: string; destino?: string; situacao?: string }> }

export default async function ComunicadosPage({ searchParams }: Props) {
  const sp = await searchParams
  const perfil = await getPerfil()
  if (!perfil) redirect('/')

  const comunicados = await listarComunicados({ limit: 50, busca: (sp.q ?? '').slice(0, 80), destino: sp.destino, situacao: sp.situacao }).catch(() => [])
  const isStaff = GESTORES.includes(perfil.papel as any)
  const [turmasTodas, anos] = isStaff ? await Promise.all([listarTurmas().catch(() => []), listarAnosLetivos().catch(() => [])]) : [[], []]
  const anoAtivo = (anos as any[]).find(a => a.ativo)
  const vigentes = new Set((anos as any[]).filter(a => !anoAtivo || a.ano >= anoAtivo.ano).map(a => a.id))
  const turmas = (turmasTodas as any[]).filter(t => vigentes.has(t.ano_letivo_id))
  const series = [...new Set(turmas.map(t => t.serie as string))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))

  return (
    <AppShell papel={perfil.papel} nomeUsuario={perfil.nome} titulo="Comunicados">
      <div className={isStaff ? 'grid grid-cols-1 lg:grid-cols-3 gap-6' : ''}>
        {/* Lista */}
        <div className={isStaff ? 'lg:col-span-2' : ''}>
          {isStaff && (
            <form method="get" className="flex gap-3 flex-wrap mb-4">
              <input name="q" defaultValue={sp.q ?? ''} placeholder="Buscar no título ou na mensagem…" aria-label="Buscar" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13, minWidth: 220 }} />
              <select name="destino" defaultValue={sp.destino ?? ''} aria-label="Destinatários" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13 }}>
                <option value="">Todos os destinos</option>
                <option value="todos">Todas as famílias</option>
                <option value="serie">Por série</option>
                <option value="turma">Por turma</option>
                <option value="colaboradores">Colaboradores</option>
              </select>
              <select name="situacao" defaultValue={sp.situacao ?? ''} aria-label="Situação" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontSize: 13 }}>
                <option value="">Publicados e rascunhos</option>
                <option value="publicado">Só publicados</option>
                <option value="rascunho">Só rascunhos</option>
              </select>
              <button type="submit" className="text-xs font-semibold px-4 rounded-md cursor-pointer" style={{ background: 'var(--navy-900)', color: '#fff', height: 40 }}>Filtrar</button>
            </form>
          )}
          {comunicados.length === 0 ? (
            <Card>
              <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>
                Nenhum comunicado publicado.
              </p>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {comunicados.map((c: any) => (
                <Card key={c.id}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h2 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {c.titulo}
                    </h2>
                    <div className="flex gap-2 shrink-0">
                      <Badge variant="default">{DESTINO_LABEL[c.destino] ?? c.destino}</Badge>
                      {c.rascunho && <Badge variant="warning">Rascunho</Badge>}
                      {c.turmas && <Badge variant="info">{c.turmas.nome}</Badge>}
                      {c.serie && <Badge variant="info">{c.serie}</Badge>}
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>
                    {c.conteudo}
                  </p>
                  <div className="flex items-center justify-between gap-3 mt-2">
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {c.perfis?.nome} · {new Date(c.publicado_em).toLocaleDateString('pt-BR', {
                        day: '2-digit', month: 'long', year: 'numeric',
                      })}
                    </p>
                    {isStaff && <AcoesComunicado c={{ id: c.id, titulo: c.titulo, conteudo: c.conteudo, destino: c.destino, turma_id: c.turma_id, serie: c.serie, rascunho: c.rascunho }} turmas={turmas.map(t => ({ id: t.id, nome: t.nome }))} series={series} />}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Formulário de criação (apenas staff) */}
        {isStaff && (
          <div>
            <Card>
              <h2 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
                Novo Comunicado
              </h2>
              <NovoComunicadoForm turmas={turmas.map(t => ({ id: t.id, nome: t.nome }))} series={series} />
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  )
}
