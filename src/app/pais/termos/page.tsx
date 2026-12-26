import { redirect } from 'next/navigation'
import { getPerfil } from '@/lib/supabase-server'
import { TERMOS_PORTAL } from '@/lib/termos'
import { AceiteTermos } from '@/components/pais/AceiteTermos'

export default async function TermosPage() {
  const perfil = await getPerfil()
  if (!perfil) redirect('/')
  if (perfil.papel !== 'pai' || perfil.termos_aceitos_em !== null) redirect('/pais')

  return (
    <main className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--surface-raised)' }}>
      <div className="w-full max-w-2xl rounded-xl p-6 sm:p-8" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
        <h1 className="mb-1">Bem-vindo(a), {perfil.nome.split(' ')[0]}</h1>
        <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
          Antes de continuar, leia e aceite os termos de uso e a política de privacidade do portal da família.
        </p>
        <div className="flex flex-col gap-4 mb-6 max-h-[45vh] overflow-y-auto pr-2">
          {TERMOS_PORTAL.map(t => (
            <section key={t.titulo}>
              <h2 className="text-sm font-semibold mb-1" style={{ fontFamily: 'var(--font-sans), Inter, sans-serif' }}>{t.titulo}</h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{t.texto}</p>
            </section>
          ))}
        </div>
        <AceiteTermos />
      </div>
    </main>
  )
}
