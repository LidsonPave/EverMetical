import { Check } from 'lucide-react'
import { formatMoney } from '../../domain/money'
import { CELL_PALETTE } from '../../domain/savings/palette'
import type { CellState } from '../../domain/savings/savingsSummary'
import { formatCellAmount } from './format'

interface SavingsGridProps {
  cells: readonly CellState[]
  selectedId: string | null
  /** Quadrado acabado de pagar: dá um pequeno "pulo" para confirmar o depósito. */
  flashId?: string | null
  onSelect: (cellId: string) => void
}

/**
 * A grelha de quadrados. Pendente = neutro; pago = a cor guardada no quadrado e um visto, para o
 * estado não depender só da cor.
 *
 * Tamanho: 4 colunas em telemóveis (3 abaixo de 340 px), com 8 px entre quadrados; a largura de
 * cada um vem do ecrã (cerca de 76–94 px em 360–412 px). Em ecrãs largos passa a "auto-fill" com
 * 92 px no mínimo. O quadrado é ligeiramente mais largo do que alto (10:9), mas nunca abaixo de
 * 64 px de altura, bem acima dos 44 px de toque mínimo.
 */
export function SavingsGrid({ cells, selectedId, flashId = null, onSelect }: SavingsGridProps) {
  return (
    <ul
      aria-label="Quadrados do desafio"
      className="grid grid-cols-3 gap-2 min-[340px]:grid-cols-4 min-[600px]:grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))]"
    >
      {cells.map(({ cell, number, paid }) => {
        const color = CELL_PALETTE[cell.color] ?? CELL_PALETTE[0]
        const selected = selectedId === cell.id
        const flash = flashId === cell.id
        const text = formatCellAmount(cell.amount)
        return (
          <li key={cell.id}>
            <button
              type="button"
              aria-pressed={selected}
              aria-label={`Quadrado ${number}, ${formatMoney(cell.amount)}, ${paid ? 'pago' : 'pendente'}`}
              onClick={() => onSelect(cell.id)}
              style={paid ? { backgroundColor: color.hex } : undefined}
              className={`relative flex aspect-[10/9] min-h-16 w-full flex-col items-center justify-center rounded-xl pt-3 tabular-nums transition-transform duration-200 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                text.length > 7 ? 'text-caption' : 'text-sm'
              } ${
                paid
                  ? 'border-2 border-transparent font-bold text-on-petrol'
                  : 'border border-border bg-surface font-semibold text-text'
              } ${
                selected
                  ? 'z-10 scale-105 ring-4 ring-primary ring-offset-2 ring-offset-background motion-reduce:scale-100'
                  : ''
              } ${flash ? 'z-10 scale-110 ring-4 ring-primary/40 motion-reduce:scale-100' : ''}`}
            >
              <span
                className={`absolute left-1.5 top-1 text-caption font-medium ${paid ? 'text-on-petrol/85' : 'text-muted'}`}
              >
                {number}
              </span>
              {paid ? (
                <Check
                  aria-hidden="true"
                  size={14}
                  strokeWidth={3}
                  className="absolute right-1.5 top-1.5"
                />
              ) : null}
              <span>{text}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
