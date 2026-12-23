import { MarcaCPP } from '@/components/brand/MarcaCPP'

type Props = {
  titulo?: string
  descricao?: string
  children: React.ReactNode
}

export function AuthLayout({ titulo, descricao, children }: Props) {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ background: 'linear-gradient(180deg, var(--navy-900) 0%, var(--navy-700) 100%)' }}
    >
      <div
        className="w-full"
        style={{
          maxWidth: 440,
          background: 'var(--surface)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-pop)',
          borderTop: '3px solid var(--gold-500)',
          padding: '36px 36px 32px',
        }}
      >
        <div className="flex justify-center mb-7">
          <MarcaCPP fundo="claro" tamanho="login" />
        </div>
        {titulo && (
          <h1 className="text-center" style={{ color: 'var(--navy-900)', fontSize: 28, fontWeight: 600 }}>
            {titulo}
          </h1>
        )}
        {descricao && (
          <p className="text-center mt-1 mb-5" style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>{descricao}</p>
        )}
        <div className={titulo && !descricao ? 'mt-5' : ''}>{children}</div>
      </div>
      <p className="mt-6 text-center" style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12 }}>
        Colégio Presbiteriano da Penha
      </p>
    </div>
  )
}
