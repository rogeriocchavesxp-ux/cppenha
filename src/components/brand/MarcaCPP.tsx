import Image from 'next/image'

type Props = {
  fundo: 'claro' | 'escuro'
  tamanho: 'barra' | 'login' | 'icone'
}

const NOME = ['Colégio', 'Presbiteriano', 'da Penha']
const LEMA = ['Educação', 'Clássica', 'Cristã']

function Palavra({ texto }: { texto: string }) {
  const [inicial, ...resto] = texto
  return (
    <>
      <span>{inicial}</span>
      <span style={{ fontSize: '0.8em' }}>{resto.join('')}</span>
    </>
  )
}

function Frase({ palavras }: { palavras: string[] }) {
  return palavras.map((p, i) => (
    <span key={p}>
      <Palavra texto={p} />
      {i < palavras.length - 1 ? ' ' : ''}
    </span>
  ))
}

export function MarcaCPP({ fundo, tamanho }: Props) {
  const grande = tamanho === 'login'
  const corNome = fundo === 'escuro' ? '#FFFFFF' : 'var(--navy-900)'
  const corDourado = fundo === 'escuro' ? 'var(--gold-500)' : 'var(--gold-700)'
  const tamNome = grande ? 19 : 12.5
  const larguraEscudo = grande ? 76 : tamanho === 'icone' ? 32 : 36

  return (
    <div
      role="img"
      aria-label="Colégio Presbiteriano da Penha — Educação Clássica Cristã"
      className="flex items-center"
      style={{ gap: grande ? 18 : 12 }}
    >
      <Image
        src="/logo-oficial.png"
        alt=""
        width={340}
        height={528}
        priority
        style={{ width: larguraEscudo, height: 'auto', flexShrink: 0 }}
      />
      {tamanho !== 'icone' && <div aria-hidden="true" style={{ fontFamily: 'var(--font-display)', textTransform: 'uppercase' }}>
        <div
          style={{
            color: corNome,
            fontSize: tamNome,
            fontWeight: 600,
            lineHeight: 1.2,
            letterSpacing: '0.05em',
          }}
        >
          {NOME.map(linha => (
            <div key={linha}><Palavra texto={linha.split(' ')[0]} />{linha.includes(' ') ? <>{' '}<Palavra texto={linha.split(' ')[1]} /></> : null}</div>
          ))}
        </div>

        {grande && (
          <>
            <div className="flex items-center" style={{ gap: 0, margin: '10px 0 8px' }}>
              <span style={{ flex: 1, height: 1, background: corDourado }} />
              <span style={{ width: 6, height: 6, background: corDourado, transform: 'rotate(45deg)', margin: '0 -1px' }} />
              <span style={{ flex: 1, height: 1, background: corDourado }} />
            </div>
            <div style={{ color: corDourado, fontSize: 9.5, fontWeight: 400, letterSpacing: '0.14em', whiteSpace: 'nowrap' }}>
              <Frase palavras={LEMA} />
            </div>
          </>
        )}
      </div>}
    </div>
  )
}
