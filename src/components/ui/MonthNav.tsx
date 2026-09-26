import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, formatMonthLabel, formatMonthName, type Month } from '../../domain/dates'

export interface MonthNavProps {
  month: Month
  currentMonth: Month
  min: Month
  max: Month
  onChange: (month: Month) => void
  /** Nome da navegação para leitores de ecrã. */
  label?: string
}

/** Mudar de mês (D53): ‹ Setembro de 2026 › e "Voltar a …". Usado nos Orçamentos e Relatórios. */
export function MonthNav({
  month,
  currentMonth,
  min,
  max,
  onChange,
  label = 'Mês do orçamento',
}: MonthNavProps) {
  const arrow =
    'flex size-11 shrink-0 items-center justify-center rounded-xl text-text focus-visible:outline-2 focus-visible:outline-primary disabled:text-border'
  return (
    <nav
      aria-label={label}
      className="mb-4 flex items-center gap-2 rounded-2xl border border-border bg-surface p-1"
    >
      <button
        type="button"
        aria-label="Mês anterior"
        disabled={month <= min}
        onClick={() => onChange(addMonths(month, -1))}
        className={arrow}
      >
        <ChevronLeft aria-hidden="true" size={24} />
      </button>
      <span className="flex grow flex-col items-center py-1 text-center">
        <span className="font-bold">{formatMonthLabel(month)}</span>
        {month === currentMonth ? (
          <span className="text-sm text-muted">Este mês</span>
        ) : (
          <button
            type="button"
            onClick={() => onChange(currentMonth)}
            className="min-h-8 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            Voltar a {formatMonthName(currentMonth)}
          </button>
        )}
      </span>
      <button
        type="button"
        aria-label="Mês seguinte"
        disabled={month >= max}
        onClick={() => onChange(addMonths(month, 1))}
        className={arrow}
      >
        <ChevronRight aria-hidden="true" size={24} />
      </button>
    </nav>
  )
}
