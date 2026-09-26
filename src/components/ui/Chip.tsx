import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

interface ChipProps {
  selected: boolean
  onClick: () => void
  children: ReactNode
  /** Texto secundário (ex.: saldo da conta). */
  hint?: string
}

/** Opção que se toca para escolher; a escolha mostra ✓ e não depende só da cor (D43). */
export function Chip({ selected, onClick, children, hint }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        selected
          ? 'border-2 border-primary bg-primary/10 font-semibold'
          : 'border border-border bg-surface font-medium'
      }`}
    >
      {selected ? (
        <Check aria-hidden="true" size={16} strokeWidth={3} className="shrink-0 text-primary" />
      ) : null}
      <span>{children}</span>
      {hint ? <span className="text-sm font-normal text-muted">· {hint}</span> : null}
    </button>
  )
}
