import { Circle, CircleCheck, Info, Target, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import {
  calculateBudgetMonth,
  type CategoryMonthSummary,
} from '../../domain/budget/calculateBudget'
import { calculateCategoryState, type CategoryState } from '../../domain/budget/categoryState'
import { formatMonthLabel, monthOf, type Month } from '../../domain/dates'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Category } from '../../domain/models/category'
import { setAssigned } from '../../domain/services/budgetService'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { useLedger } from '../transactions/useLedger'

const EMPTY_SUMMARY: Omit<CategoryMonthSummary, 'categoryId'> = {
  carryover: 0,
  assigned: 0,
  activity: 0,
  available: 0,
}

/** Estado com ícone, cor e texto — a cor nunca é a única informação (D43). */
function statusView(state: CategoryState): { icon: LucideIcon; className: string; label: string } {
  switch (state.status) {
    case 'overspent':
      return {
        icon: TriangleAlert,
        className: 'text-danger',
        label: `Gastaste mais ${formatMoney(state.overspent)}`,
      }
    case 'underfunded':
      return {
        icon: Target,
        className: 'text-warning',
        label: `Faltam ${formatMoney(state.needed)} para a meta`,
      }
    case 'empty':
      return { icon: Circle, className: 'text-muted', label: 'Sem dinheiro' }
    case 'funded':
      return { icon: CircleCheck, className: 'text-primary', label: 'Disponível' }
  }
}

interface AssignEditorProps {
  category: Category
  summary: Omit<CategoryMonthSummary, 'categoryId'>
  state: CategoryState
  month: Month
  readyToAssign: Centavos
  context: ServiceContext
  onClose: () => void
  onSaved: () => void
}

/** Mudar quanto está distribuído na categoria este mês (RO-04). */
function AssignEditor({
  category,
  summary,
  state,
  month,
  readyToAssign,
  context,
  onClose,
  onSaved,
}: AssignEditorProps) {
  const [text, setText] = useState(summary.assigned > 0 ? formatMoneyInput(summary.assigned) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const value = text.trim() === '' ? 0 : parseMoneyInput(text)
  const readyAfter = value === null ? null : readyToAssign + summary.assigned - value
  const missing = state.overspent > 0 ? state.overspent : state.needed
  const inputId = `distribuido-${category.id}`

  const save = async () => {
    if (value === null) return
    setSaving(true)
    setError(null)
    try {
      await setAssigned({ categoryId: category.id, month, amount: value }, context)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-3 border-t border-border pt-3 pb-1"
    >
      <label htmlFor={inputId} className="text-sm font-semibold">
        Distribuído em {category.name} este mês
      </label>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          placeholder="0"
          value={text}
          aria-invalid={value === null}
          onChange={(event) => setText(event.target.value)}
          className="h-12 min-w-0 grow bg-transparent text-xl font-bold focus:outline-none"
        />
        <span className="font-semibold text-muted">MT</span>
      </div>

      {missing > 0 ? (
        <button
          type="button"
          onClick={() => setText(formatMoneyInput(summary.assigned + missing))}
          className="min-h-11 rounded-xl border border-primary px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {state.overspent > 0
            ? `Cobrir os ${formatMoney(missing)} que faltam`
            : `Pôr os ${formatMoney(missing)} da meta`}
        </button>
      ) : null}

      {value === null ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Escreve só números, por exemplo 1 500 ou 150,50.
        </p>
      ) : (
        <p className="text-sm text-muted" aria-live="polite">
          Por distribuir depois:{' '}
          <strong className="text-text">{formatMoney(readyAfter ?? 0)}</strong>
        </p>
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="text" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={value === null || saving}>
          {saving ? 'A guardar…' : 'Guardar'}
        </Button>
      </div>
    </form>
  )
}

/** Orçamentos (RF13, D22): Por distribuir e categorias como envelopes do mês actual. */
export function BudgetsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const [openId, setOpenId] = useState<string | null>(null)

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir os orçamentos"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') {
    return <ScreenHeader title="Orçamentos" />
  }

  const { ledger } = state
  const month = monthOf(ledger.snapshot.today)
  const budget = calculateBudgetMonth(ledger.snapshot, month)
  const summaries = new Map(budget.categories.map((summary) => [summary.categoryId, summary]))
  const uncovered = budget.uncoveredFromPreviousMonth.reduce(
    (total, item) => total + item.amount,
    0,
  )

  const groups = ledger.groups
    .filter((group) => group.status === 'active')
    .map((group) => ({
      group,
      categories: ledger.categories.filter(
        (category) =>
          category.groupId === group.id &&
          category.type === 'expense' &&
          category.status === 'active',
      ),
    }))
    .filter(({ categories }) => categories.length > 0)

  const rta = budget.readyToAssign

  return (
    <>
      <ScreenHeader title="Orçamentos" description={formatMonthLabel(month)} />

      <div className="flex flex-col gap-4">
        <section
          aria-label="Por distribuir"
          className="flex flex-col gap-1 rounded-2xl bg-brand-petrol p-4.5 text-surface"
        >
          <span className="text-sm font-medium text-surface/80">Por distribuir</span>
          <span className="text-3xl font-bold text-highlight">{formatMoney(rta)}</span>
          <span className="text-sm text-surface/90">
            {rta > 0
              ? 'Toca numa categoria para lhe dar dinheiro.'
              : rta === 0
                ? 'Cada metical tem um propósito.'
                : 'Distribuíste mais do que tens. Tira dinheiro de uma categoria.'}
          </span>
        </section>

        {uncovered > 0 ? (
          <p className="flex gap-2 rounded-xl bg-warning/10 p-3 text-sm">
            <Info aria-hidden="true" size={18} className="shrink-0 text-warning" />
            <span>
              No mês passado gastaste {formatMoney(uncovered)} a mais do que tinhas. Esse valor saiu
              do Por distribuir deste mês.
            </span>
          </p>
        ) : null}

        {groups.map(({ group, categories }) => (
          <section key={group.id} className="rounded-2xl border border-border bg-surface px-4 py-1">
            <h2 className="pt-3 pb-1 text-sm font-semibold text-muted">{group.name}</h2>
            <ul className="divide-y divide-border">
              {categories.map((category) => {
                const summary = summaries.get(category.id) ?? EMPTY_SUMMARY
                const categoryState = calculateCategoryState(
                  category,
                  { categoryId: category.id, ...summary },
                  month,
                )
                const view = statusView(categoryState)
                const Icon = view.icon
                const open = openId === category.id
                return (
                  <li key={category.id} className="py-2">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : category.id)}
                      className="flex w-full items-center gap-3 rounded-xl py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="flex min-w-0 grow flex-col">
                        <span className="truncate font-semibold">{category.name}</span>
                        <span className="text-sm text-muted">
                          Distribuído {formatMoney(summary.assigned)}
                          {summary.activity !== 0
                            ? ` · Gasto ${formatMoney(-summary.activity)}`
                            : ''}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end">
                        <span className={`font-bold ${view.className}`}>
                          {formatMoney(summary.available)}
                        </span>
                        <span
                          className={`flex items-center gap-1 text-xs font-medium ${view.className}`}
                        >
                          <Icon aria-hidden="true" size={14} />
                          {view.label}
                        </span>
                      </span>
                    </button>
                    {open ? (
                      <AssignEditor
                        category={category}
                        summary={summary}
                        state={categoryState}
                        month={month}
                        readyToAssign={rta}
                        context={context}
                        onClose={() => setOpenId(null)}
                        onSaved={() => {
                          setOpenId(null)
                          reload()
                        }}
                      />
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
