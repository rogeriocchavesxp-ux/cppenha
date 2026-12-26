// Mostra um valor grande numa linha só, reduzindo a fonte conforme a largura do cartão.
export function ValorAjustavel({ children, cor, max = 28, className = '' }: { children: React.ReactNode; cor?: string; max?: number; className?: string }) {
  return (
    <div className="@container min-w-0">
      <p
        className={`font-bold leading-tight whitespace-nowrap ${className}`}
        style={{ color: cor, fontVariantNumeric: 'tabular-nums', fontSize: `clamp(14px, 11cqw, ${max}px)` }}
      >
        {children}
      </p>
    </div>
  )
}
