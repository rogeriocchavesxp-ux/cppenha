import { ButtonHTMLAttributes, forwardRef } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold'
type Size    = 'sm' | 'md' | 'lg'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
}

const styles: Record<Variant, React.CSSProperties> = {
  primary:   { background: 'var(--navy-900)', color: '#FFFFFF', border: '1px solid var(--navy-900)' },
  gold:      { background: 'var(--gold-500)', color: 'var(--navy-900)', border: '1px solid var(--gold-500)' },
  secondary: { background: 'var(--surface)', color: 'var(--text-primary)', border: '1px solid var(--border)' },
  ghost:     { background: 'transparent', color: 'var(--navy-700)', border: '1px solid transparent' },
  danger:    { background: 'var(--red-100)', color: 'var(--red-600)', border: '1px solid transparent' },
}

const hover: Record<Variant, string> = {
  primary:   'hover:bg-[var(--navy-700)]',
  gold:      'hover:bg-[var(--gold-300)]',
  secondary: 'hover:bg-[var(--surface-raised)]',
  ghost:     'hover:bg-[var(--navy-50)]',
  danger:    'hover:brightness-95',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs [@media(pointer:coarse)]:h-10',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
}

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ variant = 'primary', size = 'md', loading, disabled, children, className = '', style, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${hover[variant]} ${sizes[size]} ${className}`}
        style={{ ...styles[variant], ...style }}
        {...props}
      >
        {loading && (
          <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
        )}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
