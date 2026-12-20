import { Search, X } from 'lucide-react'
import type { CellCounts, CellFilter } from '../../domain/savings/cellSearch'

interface GridControlsProps {
  query: string
  onQueryChange: (query: string) => void
  filter: CellFilter
  onFilterChange: (filter: CellFilter) => void
  counts: CellCounts
}

const FILTERS: { value: CellFilter; label: string; count: keyof CellCounts }[] = [
  { value: 'all', label: 'Todos', count: 'all' },
  { value: 'pending', label: 'Pendentes', count: 'pending' },
  { value: 'paid', label: 'Pagos', count: 'paid' },
]

/** Procurar por número ou valor e filtrar por estado. O teclado fecha com Enter. */
export function GridControls({
  query,
  onQueryChange,
  filter,
  onFilterChange,
  counts,
}: GridControlsProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1 rounded-xl border border-border bg-surface pl-3 focus-within:border-primary">
        <Search aria-hidden="true" size={18} className="shrink-0 text-muted" />
        <input
          type="text"
          inputMode="decimal"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Procurar quadrado por número ou valor"
          placeholder="Procurar: número ou valor (ex.: 50)"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className="h-12 min-w-0 grow bg-transparent px-1 focus:outline-none"
        />
        {query !== '' ? (
          <button
            type="button"
            aria-label="Limpar a pesquisa"
            onClick={() => onQueryChange('')}
            className="flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X aria-hidden="true" size={18} />
          </button>
        ) : null}
      </div>
      <div role="group" aria-label="Filtrar quadrados" className="grid grid-cols-3 gap-2">
        {FILTERS.map(({ value, label, count }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => onFilterChange(value)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              filter === value
                ? 'border-2 border-primary bg-primary/10 font-semibold'
                : 'border border-border bg-surface font-medium'
            }`}
          >
            {label}
            <span className="text-caption font-normal text-muted">{counts[count]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
