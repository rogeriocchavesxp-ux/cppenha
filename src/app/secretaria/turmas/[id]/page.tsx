import { notFound, redirect } from 'next/navigation'
import { getPerfil, createSupabaseServer } from '@/lib/supabase-server'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { TurmaForm } from '@/components/secretaria/TurmaForm'
import { listarAnosLetivos } from '@/actions/turmas'
import type { Turma } from '@/types'

type Props = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditarTurmaPage({ params }: Props) {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')

  const { id } = await params
  if (!UUID.test(id)) notFound()

  const sb = await createSupabaseServer()
  const [{ data: turma }, anos, { count: matriculados }] = await Promise.all([
    sb.from('turmas').select('*').eq('id', id).maybeSingle(),
    listarAnosLetivos(),
    sb.from('matriculas').select('id', { count: 'exact', head: true }).eq('turma_id', id).eq('status', 'ativa'),
  ])
  if (!turma) notFound()

  return (
    <AppShell
      papel={perfil.papel}
      nomeUsuario={perfil.nome}
      titulo={`Editar turma — ${turma.nome}`}
      breadcrumb={[
        { label: 'Secretaria', href: '/secretaria' },
        { label: 'Turmas', href: '/secretaria/turmas' },
        { label: turma.nome },
      ]}
    >
      <div className="max-w-lg flex flex-col gap-4">
        <Card>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {matriculados ?? 0} {(matriculados ?? 0) === 1 ? 'aluno matriculado' : 'alunos matriculados'} de {turma.capacidade} vagas.
            O ano letivo da turma não pode ser alterado.
          </p>
        </Card>
        <Card>
          <TurmaForm anos={anos} turma={turma as Turma} />
        </Card>
      </div>
    </AppShell>
  )
}
