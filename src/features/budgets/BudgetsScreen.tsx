import {
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  Info,
  Target,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import {
  calculateBudgetMonth,
  type CategoryMonthSummary,
} from '../../domain/budget/calculateBudget'
import {
  calculateCategoryState,
  categoryActions,
  monthlyTargetAmount,
  targetProgress,
  type CategoryAction,
  type CategoryState,
  type TargetProgress,
} from '../../domain/budget/categoryState'
import {
  addMonths,
  formatMonthLabel,
  formatMonthName,
  monthOf,
  type Month,
} from '../../domain/dates'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Category } from '../../domain/models/category'
import { changeAssigned, moveMoney } from '../../domain/services/budgetService'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { useLedger } from '../transactions/useLedger'
import { CategorySettings, NewCategoryForm, NewGroupForm, TargetEditor } from './CategoryManagement'

type Summary = Omit<CategoryMonthSummary, 'categoryId'>

const EMPTY_SUMMARY: Summary = { carryover: 0, assigned: 0, activity: 0, available: 0 }

/** Estado com ícone, cor e texto — a cor nunca é a única informação (D43). */
function statusView(
  state: CategoryState,
  month: Month,
): { icon: LucideIcon; className: string; label: string } {
  switch (state.status) {
    case 'overspent':
      return {
        icon: TriangleAlert,
        className: 'text-danger',
        label: `Faltam ${formatMoney(state.overspent)} — gastaste a mais`,
      }
    case 'underfunded':
      return {
        icon: Target,
        className: 'text-warning',
        label: `${formatMonthName(month)}: faltam ${formatMoney(state.needed)} para a meta`,
      }
    case 'empty':
      return { icon: Circle, className: 'text-muted', label: 'Sem dinheiro' }
    case 'funded':
      return { icon: CircleCheck, className: 'text-primary', label: 'Disponível' }
  }
}

type Mode = CategoryAction

const ACTION_LABELS: Record<CategoryAction, string> = {
  cover: 'Cobrir',
  give: 'Dar',
  take: 'Tirar',
}

/** De onde vem o dinheiro para cobrir: `'ready'` (Por distribuir) ou o id de outra categoria. */
type CoverSource = string

interface CoverOption {
  id: CoverSource
  label: string
  available: Centavos
}

interface CategoryPanelProps {
  category: Category
  summary: Summary
  state: CategoryState
  month: Month
  readyToAssign: Centavos
  /** Categorias com dinheiro disponível que podem cobrir esta. */
  others: readonly { category: Category; available: Centavos }[]
  context: ServiceContext
  onSaved: () => void
}

/** Acções de uma categoria: dar, tirar e cobrir (RO-04, RO-05). */
function CategoryPanel({
  category,
  summary,
  state,
  month,
  readyToAssign,
  others,
  context,
  onSaved,
}: CategoryPanelProps) {
  const overspent = state.overspent
  const actions = categoryActions(summary.available)
  // Meta "juntar até uma data": tirar é possível (o dinheiro é teu), mas com aviso.
  const savingGoal = category.targetType === 'by_date' && category.targetAmount !== undefined
  const [mode, setMode] = useState<Mode>(actions[0] ?? 'give')
  const [text, setText] = useState('')
  const [source, setSource] = useState<CoverSource | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const coverOptions: CoverOption[] = [
    ...(readyToAssign > 0
      ? [{ id: 'ready', label: 'Por distribuir', available: readyToAssign }]
      : []),
    ...others.map((other) => ({
      id: other.category.id,
      label: other.category.name,
      available: other.available,
    })),
  ]
  const chosen = coverOptions.find((option) => option.id === source)
  const coverAmount = chosen ? Math.min(overspent, chosen.available) : 0

  const value = text.trim() === '' ? null : parseMoneyInput(text)
  const invalid = text.trim() !== '' && (value === null || value === 0)
  // Só se dá o que existe no Por distribuir e só se tira o que a categoria tem (D51).
  const limit = mode === 'take' ? summary.available : Math.max(readyToAssign, 0)
  const tooMuch = mode !== 'cover' && value !== null && value > limit
  const goalGift = Math.min(state.needed, Math.max(readyToAssign, 0))
  const ready = mode === 'cover' ? coverAmount > 0 : value !== null && value > 0 && !tooMuch

  const switchMode = (next: Mode) => {
    setMode(next)
    setText('')
    setError(null)
  }

  const save = async () => {
    if (!ready) return
    setSaving(true)
    setError(null)
    try {
      if (mode === 'cover') {
        if (source === 'ready') {
          await changeAssigned({ categoryId: category.id, month, amount: coverAmount }, context)
        } else {
          await moveMoney(
            { fromCategoryId: source ?? '', toCategoryId: category.id, month, amount: coverAmount },
            context,
          )
        }
      } else {
        const amount = value ?? 0
        await changeAssigned(
          { categoryId: category.id, month, amount: mode === 'give' ? amount : -amount },
          context,
        )
      }
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  // Só as acções possíveis neste estado (D48).
  const tabs = actions.map((action) => ({ mode: action, label: ACTION_LABELS[action] }))
  const inputId = `valor-${category.id}`

  return (
    <form
      noValidate
      data-hide-add-button
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="flex flex-col gap-3 border-t border-border pt-3 pb-1"
    >
      <p className="text-sm text-muted">
        {formatMonthName(month)}: distribuído {formatMoney(summary.assigned)} · gasto{' '}
        {formatMoney(Math.max(-summary.activity, 0))}
      </p>

      <div className="flex gap-1 rounded-xl bg-border/60 p-1" role="group" aria-label="Acção">
        {tabs.map((tab) => (
          <button
            key={tab.mode}
            type="button"
            aria-pressed={mode === tab.mode}
            onClick={() => switchMode(tab.mode)}
            className={`min-h-10 grow rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
              mode === tab.mode ? 'bg-surface text-text shadow-sm' : 'text-muted'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === 'cover' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">
            Gastaste {formatMoney(overspent)} a mais. De onde vem o dinheiro?
          </legend>
          {coverOptions.length === 0 ? (
            <p className="text-sm text-muted">
              Não há dinheiro livre. Regista uma receita ou tira dinheiro de outra categoria.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {coverOptions.map((option) => (
                <Chip
                  key={option.id}
                  selected={source === option.id}
                  onClick={() => setSource(option.id)}
                  hint={formatMoney(option.available)}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          )}
          {chosen && coverAmount < overspent ? (
            <p className="text-sm text-muted">
              {chosen.label} só tem {formatMoney(chosen.available)}. Cobres uma parte; o resto fica
              por cobrir.
            </p>
          ) : null}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={inputId} className="text-sm font-semibold">
            {mode === 'give'
              ? `Quanto queres dar a ${category.name}?`
              : `Quanto queres tirar de ${category.name}?`}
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
              aria-invalid={invalid || tooMuch}
              onChange={(event) => setText(event.target.value)}
              className="h-12 min-w-0 grow bg-transparent text-xl font-bold focus:outline-none"
            />
            <span className="font-semibold text-muted">MT</span>
          </div>
          {mode === 'give' && goalGift > 0 ? (
            <button
              type="button"
              onClick={() => setText(formatMoneyInput(goalGift))}
              className="min-h-11 w-fit rounded-full border border-primary px-3.5 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {goalGift === state.needed
                ? `Dar o que falta para a meta (${formatMoney(goalGift)})`
                : `Dar o que tens para a meta (${formatMoney(goalGift)})`}
            </button>
          ) : null}
          {invalid ? (
            <p role="alert" className="text-sm font-medium text-danger">
              Escreve um valor maior do que zero, por exemplo 500 ou 150,50.
            </p>
          ) : tooMuch ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {mode === 'take'
                ? `Só tens ${formatMoney(summary.available)} em ${category.name}.`
                : readyToAssign > 0
                  ? `Só tens ${formatMoney(readyToAssign)} por distribuir. Para dar mais, tira primeiro de outra categoria.`
                  : 'Não há dinheiro por distribuir. Primeiro tira de outra categoria ou regista uma receita.'}
            </p>
          ) : mode === 'give' ? (
            <p className="text-sm text-muted">
              {readyToAssign > 0
                ? `Sai do Por distribuir (tens ${formatMoney(readyToAssign)}).`
                : 'Não há dinheiro por distribuir. Primeiro tira de outra categoria ou regista uma receita.'}
            </p>
          ) : savingGoal ? (
            <p role="status" className="flex gap-2 rounded-xl bg-warning/10 p-3 text-sm">
              <TriangleAlert aria-hidden="true" size={18} className="shrink-0 text-warning" />
              <span>
                Este dinheiro está a ser guardado para a meta de{' '}
                {formatMoney(category.targetAmount ?? 0)}. Se tirares
                {value !== null && value > 0
                  ? `, ficas com ${formatMoney(summary.available - value)}`
                  : ', a meta fica mais longe'}
                . Só tira se precisares mesmo.
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted">
              Volta para o Por distribuir. Podes tirar até {formatMoney(summary.available)}.
            </p>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={!ready || saving}>
        {saving
          ? 'A guardar…'
          : mode === 'cover'
            ? coverAmount > 0
              ? `Cobrir ${formatMoney(coverAmount)}`
              : 'Escolhe de onde vem o dinheiro'
            : mode === 'give'
              ? 'Dar dinheiro'
              : savingGoal
                ? 'Tirar mesmo assim'
                : 'Tirar dinheiro'}
      </Button>
    </form>
  )
}

/** Barra da meta: quanto já está junto e quanto falta, com número escrito (D43). */
function ProgressBar({ progress }: { progress: TargetProgress }) {
  const percent = Math.round(progress.ratio * 100)
  return (
    <span className="mt-1.5 flex flex-col gap-1">
      <span className="block h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
        <span
          className={`block h-2 rounded-full ${progress.complete ? 'bg-primary' : 'bg-secondary'}`}
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="text-sm text-muted">
        {progress.complete
          ? `Meta atingida · ${formatMoney(progress.goal)}`
          : `No total: ${formatMoney(progress.saved)} de ${formatMoney(progress.goal)} · ${percent}%`}
      </span>
    </span>
  )
}

interface MonthNavProps {
  month: Month
  currentMonth: Month
  min: Month
  max: Month
  onChange: (month: Month) => void
}

/** Mudar de mês nos Orçamentos (D53): ‹ Setembro de 2026 › e "Voltar a …". */
function MonthNav({ month, currentMonth, min, max, onChange }: MonthNavProps) {
  const arrow =
    'flex size-11 shrink-0 items-center justify-center rounded-xl text-text focus-visible:outline-2 focus-visible:outline-primary disabled:text-border'
  return (
    <nav
      aria-label="Mês do orçamento"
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

/** Orçamentos (RF13, D22): Por distribuir e categorias como envelopes, mês a mês (D53). */
export function BudgetsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const [openId, setOpenId] = useState<string | null>(null)
  const [viewMonth, setViewMonth] = useState<Month | null>(null)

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
  const currentMonth = monthOf(ledger.snapshot.today)
  const month = viewMonth ?? currentMonth
  // Meses que já passaram são só para consultar; o actual e os seguintes podem mudar (D53).
  const readOnly = month < currentMonth
  const firstMonth = [
    ...ledger.snapshot.assignments.map((assignment) => assignment.month),
    ...ledger.snapshot.transactions.map((transaction) => monthOf(transaction.date)),
  ].reduce((earliest, item) => (item < earliest ? item : earliest), currentMonth)
  const lastMonth = addMonths(currentMonth, 12)
  const changeMonth = (next: Month) => {
    setOpenId(null)
    setViewMonth(next === currentMonth ? null : next)
  }
  const budget = calculateBudgetMonth(ledger.snapshot, month)
  const summaries = new Map(budget.categories.map((summary) => [summary.categoryId, summary]))
  const summaryOf = (id: string): Summary => summaries.get(id) ?? EMPTY_SUMMARY
  const uncovered = budget.uncoveredFromPreviousMonth.reduce(
    (total, item) => total + item.amount,
    0,
  )
  const rta = budget.readyToAssign

  const expenseCategories = ledger.categories.filter(
    (category) => category.type === 'expense' && category.status === 'active',
  )
  const groups = ledger.groups
    .filter((group) => group.status === 'active')
    .map((group) => ({
      group,
      categories: expenseCategories.filter((category) => category.groupId === group.id),
    }))
    .filter(({ categories }) => categories.length > 0)

  return (
    <>
      <ScreenHeader title="Orçamentos" />
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        min={firstMonth}
        max={lastMonth}
        onChange={changeMonth}
      />

      <div className="flex flex-col gap-4">
        <section
          aria-label="Por distribuir"
          className="flex flex-col gap-1 rounded-2xl bg-brand-petrol p-4.5 text-on-petrol"
        >
          <span className="text-sm font-medium text-on-petrol/80">Por distribuir</span>
          <span className="text-3xl font-bold text-highlight">{formatMoney(rta)}</span>
          <span className="text-sm text-on-petrol/90">
            {rta > 0
              ? 'Toca numa categoria para lhe dar dinheiro.'
              : rta === 0
                ? 'Cada metical tem um propósito.'
                : 'Distribuíste mais do que tens. Tira dinheiro de uma categoria.'}
          </span>
        </section>

        {readOnly ? (
          <p className="flex gap-2 rounded-xl bg-background p-3 text-sm">
            <Info aria-hidden="true" size={18} className="shrink-0 text-muted" />
            <span>
              {formatMonthLabel(month)} já passou: é só para consultar. Para mudar o dinheiro, volta
              a {formatMonthName(currentMonth)}.
            </span>
          </p>
        ) : month > currentMonth ? (
          <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm">
            <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
            <span>
              Estás a planear {formatMonthName(month)}. O dinheiro que dás aqui fica guardado para
              esse mês e só entra nas categorias quando ele chegar.
            </span>
          </p>
        ) : null}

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
                const summary = summaryOf(category.id)
                const categoryState = calculateCategoryState(
                  category,
                  { categoryId: category.id, ...summary },
                  month,
                )
                const view = statusView(categoryState, month)
                const progress = targetProgress(category, { categoryId: category.id, ...summary })
                const Icon = view.icon
                const open = openId === category.id
                return (
                  <li key={category.id} className="py-2">
                    <button
                      type="button"
                      aria-expanded={readOnly ? undefined : open}
                      aria-disabled={readOnly || undefined}
                      onClick={() => {
                        if (!readOnly) setOpenId(open ? null : category.id)
                      }}
                      className="flex w-full items-center gap-3 rounded-xl py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="flex min-w-0 grow flex-col gap-0.5">
                        <span className="truncate font-semibold">{category.name}</span>
                        <span
                          className={`flex items-center gap-1 text-sm font-medium ${view.className}`}
                        >
                          <Icon aria-hidden="true" size={16} />
                          {view.label}
                        </span>
                        {progress ? <ProgressBar progress={progress} /> : null}
                      </span>
                      <span className={`shrink-0 text-lg font-bold ${view.className}`}>
                        {formatMoney(summary.available)}
                      </span>
                    </button>
                    {open ? (
                      <CategoryPanel
                        key={category.id}
                        category={category}
                        summary={summary}
                        state={categoryState}
                        month={month}
                        readyToAssign={rta}
                        others={expenseCategories
                          .filter((other) => other.id !== category.id)
                          .map((other) => ({
                            category: other,
                            available: summaryOf(other.id).available,
                          }))
                          .filter((other) => other.available > 0)}
                        context={context}
                        onSaved={() => {
                          setOpenId(null)
                          reload()
                        }}
                      />
                    ) : null}
                    {open ? (
                      <TargetEditor
                        key={`meta-${category.id}`}
                        category={category}
                        month={month}
                        needed={categoryState.needed}
                        perMonth={monthlyTargetAmount(
                          category,
                          { categoryId: category.id, ...summary },
                          month,
                        )}
                        complete={progress?.complete ?? false}
                        context={context}
                        onSaved={() => {
                          setOpenId(null)
                          reload()
                        }}
                      />
                    ) : null}
                    {open ? (
                      <CategorySettings
                        key={`definicoes-${category.id}`}
                        category={category}
                        available={summary.available}
                        context={context}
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
            <NewCategoryForm group={group} context={context} onSaved={reload} />
          </section>
        ))}

        <NewGroupForm context={context} onSaved={reload} />
      </div>
    </>
  )
}
