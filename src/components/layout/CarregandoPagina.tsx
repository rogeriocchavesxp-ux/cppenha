export function CarregandoPagina() {
  const bloco = (w: string, h: number) => (
    <div className="animate-pulse rounded-md" style={{ width: w, height: h, background: 'var(--border-soft)' }} />
  )
  return (
    <div className="flex min-h-screen" role="status" aria-label="Carregando">
      <aside className="hidden lg:block shrink-0" style={{ width: 264, background: 'var(--navy-900)' }} />
      <div className="flex-1 min-w-0" style={{ background: 'var(--bg)' }}>
        <div className="px-8 py-6" style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border-soft)' }}>
          <div className="flex flex-col gap-3">{bloco('120px', 12)}{bloco('220px', 28)}{bloco('320px', 12)}</div>
        </div>
        <div className="px-8 py-8 flex flex-col gap-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="animate-pulse rounded-lg" style={{ height: 96, background: 'var(--surface)', border: '1px solid var(--border-soft)' }} />
            ))}
          </div>
          <div className="animate-pulse rounded-lg" style={{ height: 320, background: 'var(--surface)', border: '1px solid var(--border-soft)' }} />
        </div>
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  )
}
