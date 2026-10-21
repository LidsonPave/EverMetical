import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import { Chip } from '../../components/ui/Chip'
import { activeFilterCount, NO_FILTERS, type HistoryFilters } from '../../domain/history/history'
import type { Account } from '../../domain/models/account'
import type { Category } from '../../domain/models/category'

const SELECT_CLASS =
  'h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none'

interface HistoryFiltersBarProps {
  filters: HistoryFilters
  onChange: (filters: HistoryFilters) => void
  accounts: readonly Account[]
  categories: readonly Category[]
}

const KINDS: { value: HistoryFilters['kind']; label: string }[] = [
  { value: null, label: 'Todos' },
  { value: 'expense', label: 'Despesas' },
  { value: 'income', label: 'Receitas' },
  { value: 'transfer', label: 'Transferências' },
]

const PERIODS: { value: HistoryFilters['period']; label: string }[] = [
  { value: null, label: 'Tudo' },
  { value: 'thisMonth', label: 'Este mês' },
  { value: 'lastMonth', label: 'Mês passado' },
]

/** Procurar e filtrar movimentos (RF08): a pesquisa fica à vista; o resto abre num toque. */
export function HistoryFiltersBar({
  filters,
  onChange,
  accounts,
  categories,
}: HistoryFiltersBarProps) {
  const [open, setOpen] = useState(false)
  const count = activeFilterCount({ ...filters, search: '' })
  const set = (patch: Partial<HistoryFilters>) => onChange({ ...filters, ...patch })
  const expenseCategories = categories.filter((category) => category.type === 'expense')
  const origins = categories.filter((category) => category.type === 'income')

  return (
    <div className="mb-4 flex flex-col gap-3">
      <div className="ever-history-filter-row flex gap-2">
        <label className="ever-history-search flex h-13 min-w-0 grow items-center gap-2 rounded-2xl border border-border bg-surface px-4 focus-within:border-primary">
          <Search aria-hidden="true" size={18} className="shrink-0 text-muted" />
          <input
            type="search"
            aria-label="Procurar movimentos"
            placeholder="Procurar"
            value={filters.search}
            onChange={(event) => set({ search: event.target.value })}
            className="h-full min-w-0 grow bg-transparent focus:outline-none"
          />
        </label>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`ever-history-filter-button flex h-13 shrink-0 items-center gap-1.5 rounded-2xl border px-3 font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
            count > 0 ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface'
          }`}
        >
          <SlidersHorizontal aria-hidden="true" size={18} />
          {count > 0 ? `Filtros (${count})` : 'Filtros'}
        </button>
      </div>

      {open ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Tipo</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((option) => (
                <Chip
                  key={option.label}
                  selected={filters.kind === option.value}
                  onClick={() => set({ kind: option.value })}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Período</legend>
            <div className="flex flex-wrap gap-2">
              {PERIODS.map((option) => (
                <Chip
                  key={option.label}
                  selected={filters.period === option.value}
                  onClick={() => set({ period: option.value })}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="filtro-conta" className="text-sm font-semibold">
              Conta
            </label>
            <select
              id="filtro-conta"
              value={filters.accountId ?? ''}
              onChange={(event) => set({ accountId: event.target.value || null })}
              className={SELECT_CLASS}
            >
              <option value="">Todas as contas</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="filtro-categoria" className="text-sm font-semibold">
              Categoria ou origem
            </label>
            <select
              id="filtro-categoria"
              value={filters.categoryId ?? ''}
              onChange={(event) => set({ categoryId: event.target.value || null })}
              className={SELECT_CLASS}
            >
              <option value="">Todas</option>
              <optgroup label="Gastos">
                {expenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </optgroup>
              {origins.length > 0 ? (
                <optgroup label="Entradas">
                  {origins.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </div>
        </div>
      ) : null}

      {activeFilterCount(filters) > 0 ? (
        <button
          type="button"
          onClick={() => onChange(NO_FILTERS)}
          className="flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X aria-hidden="true" size={16} />
          Limpar filtros
        </button>
      ) : null}
    </div>
  )
}
