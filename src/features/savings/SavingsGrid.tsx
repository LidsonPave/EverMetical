import { Check } from 'lucide-react'
import { formatMoney } from '../../domain/money'
import { CELL_PALETTE } from '../../domain/savings/palette'
import type { CellState } from '../../domain/savings/savingsSummary'
import { formatCellAmount } from './format'

interface SavingsGridProps {
  cells: readonly CellState[]
  selectedId: string | null
  onSelect: (cellId: string) => void
}

/**
 * A grelha de quadrados. Pendente = neutro; pago = a cor guardada no quadrado e um visto, para o
 * estado não depender só da cor.
 */
export function SavingsGrid({ cells, selectedId, onSelect }: SavingsGridProps) {
  return (
    <ul
      aria-label="Quadrados do desafio"
      className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2"
    >
      {cells.map(({ cell, number, paid }) => {
        const color = CELL_PALETTE[cell.color] ?? CELL_PALETTE[0]
        const selected = selectedId === cell.id
        return (
          <li key={cell.id}>
            <button
              type="button"
              aria-pressed={selected}
              aria-label={`Quadrado ${number}, ${formatMoney(cell.amount)}, ${paid ? 'pago' : 'pendente'}`}
              onClick={() => onSelect(cell.id)}
              style={paid ? { backgroundColor: color.hex } : undefined}
              className={`relative flex aspect-square w-full flex-col items-center justify-center rounded-xl text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                paid
                  ? 'border-2 border-transparent font-bold text-white'
                  : 'border border-border bg-surface font-semibold text-text'
              } ${selected ? 'outline-2 outline-offset-2 outline-primary' : ''}`}
            >
              <span
                className={`absolute left-1.5 top-1 text-[0.65rem] font-medium ${paid ? 'text-white/80' : 'text-muted'}`}
              >
                {number}
              </span>
              {paid ? (
                <Check
                  aria-hidden="true"
                  size={14}
                  strokeWidth={3}
                  className="absolute right-1 top-1"
                />
              ) : null}
              <span className="mt-2">{formatCellAmount(cell.amount)}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
