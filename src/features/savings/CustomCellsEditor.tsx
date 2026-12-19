import { Plus, Trash2 } from 'lucide-react'
import { formatMoney, type Centavos } from '../../domain/money'
import { MAX_CELLS } from '../../domain/savings/generateCells'
import { newRow, parseRows, type CellRow } from './rows'

interface CustomCellsEditorProps {
  rows: readonly CellRow[]
  target: Centavos | null
  onChange: (rows: CellRow[]) => void
}

/** Editar os valores de cada quadrado (modo B), a mostrar quanto da meta já está distribuído. */
export function CustomCellsEditor({ rows, target, onChange }: CustomCellsEditorProps) {
  const values = parseRows(rows)
  const total = values?.reduce((sum, value) => sum + value, 0) ?? null
  const over = total !== null && target !== null && total > target

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <li key={row.key} className="flex items-center gap-2">
            <label htmlFor={`quadrado-${row.key}`} className="w-8 shrink-0 text-sm text-muted">
              {index + 1}
            </label>
            <div className="flex min-w-0 grow items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
              <input
                id={`quadrado-${row.key}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label={`Valor do quadrado ${index + 1}`}
                disabled={row.locked}
                value={row.text}
                onChange={(event) =>
                  onChange(
                    rows.map((item) =>
                      item.key === row.key ? { ...item, text: event.target.value } : item,
                    ),
                  )
                }
                className="h-12 min-w-0 grow bg-transparent font-semibold focus:outline-none disabled:text-muted"
              />
              <span className="text-sm font-semibold text-muted">MT</span>
            </div>
            <button
              type="button"
              aria-label={`Remover o quadrado ${index + 1}`}
              disabled={row.locked || rows.length === 1}
              onClick={() => onChange(rows.filter((item) => item.key !== row.key))}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-danger focus-visible:outline-2 focus-visible:outline-primary disabled:text-border"
            >
              <Trash2 aria-hidden="true" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={rows.length >= MAX_CELLS}
        onClick={() => onChange([...rows, newRow()])}
        className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-primary px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:border-border disabled:text-muted"
      >
        <Plus aria-hidden="true" size={18} />
        Acrescentar quadrado
      </button>
      <p
        className={`text-sm ${over ? 'font-medium text-danger' : 'text-muted'}`}
        aria-live="polite"
      >
        {total === null
          ? 'Escreve o valor de cada quadrado.'
          : target === null
            ? `Soma: ${formatMoney(total)}.`
            : over
              ? `Soma: ${formatMoney(total)}, mais do que a meta (${formatMoney(target)}).`
              : total === target
                ? `Soma: ${formatMoney(total)}, igual à meta.`
                : `Soma: ${formatMoney(total)} · ainda faltam ${formatMoney(target - total)} para chegar à meta.`}
      </p>
    </div>
  )
}
