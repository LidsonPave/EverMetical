import {
  CalendarDays,
  Circle,
  CircleCheck,
  ChevronDown,
  Clock3,
  Info,
  Target,
  TriangleAlert,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { MonthNav } from '../../components/ui/MonthNav'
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
import { emptyMessage, screenTip } from '../../domain/evi/guideEngine'
import { EviCard } from '../evi/EviCard'
import { ExplainToggle } from '../evi/ExplainToggle'
import { useEvi } from '../evi/useEvi'
import { useLedger } from '../transactions/useLedger'
import { CategorySettings, NewGroupForm, TargetEditor } from './CategoryManagement'
import { NewEnvelopeForm } from './NewEnvelopeForm'
import { getEnvelopeProgress, type EnvelopeProgressView } from './envelopeProgress'
import { GoalCircle } from './GoalCircle'
import { getEnvelopeIcon } from './envelopeIcons'
import { goalStage, type GoalStage } from './goalStage'
import { setGoalRealized } from '../../domain/services/categoryService'

type Summary = Omit<CategoryMonthSummary, 'categoryId'>

const EMPTY_SUMMARY: Summary = { carryover: 0, assigned: 0, activity: 0, available: 0 }

/** Estado com ícone, cor e texto — a cor nunca é a única informação (D43). */
function statusView(state: CategoryState): { icon: LucideIcon; className: string; label: string } {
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
        label: `Faltam ${formatMoney(state.needed)} para a meta`,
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
  give: 'Reservar',
  take: 'Retirar',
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
  // Só se reserva o que existe no Por distribuir e só se retira o que a categoria tem (D51).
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
        Reservado neste mês: {formatMoney(summary.assigned)} · Gasto:{' '}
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
            {category.name} ficou {formatMoney(overspent)} abaixo de zero. De onde vem o dinheiro
            para cobrir?
          </legend>
          {coverOptions.length === 0 ? (
            <p className="text-sm text-muted">
              Não há dinheiro disponível. Regista uma receita ou retira de outro envelope.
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
              ? `Quanto queres reservar para ${category.name}?`
              : `Quanto queres retirar de ${category.name}?`}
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
                ? `Reservar o que falta para a meta (${formatMoney(goalGift)})`
                : `Reservar o que tens para a meta (${formatMoney(goalGift)})`}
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
                  ? `Só tens ${formatMoney(readyToAssign)} por distribuir. Para reservar mais, retira primeiro de outro envelope.`
                  : 'Não há dinheiro por distribuir. Primeiro retira de outro envelope ou regista uma receita.'}
            </p>
          ) : mode === 'give' ? (
            <p className="text-caption text-muted">
              Podes reservar até {formatMoney(Math.max(readyToAssign, 0))}.
            </p>
          ) : savingGoal ? (
            <p role="status" className="flex gap-2 rounded-xl bg-warning/10 p-3 text-sm">
              <TriangleAlert aria-hidden="true" size={18} className="shrink-0 text-warning" />
              <span>
                Este dinheiro está a ser guardado para a meta de{' '}
                {formatMoney(category.targetAmount ?? 0)}. Se retirares
                {value !== null && value > 0
                  ? `, ficas com ${formatMoney(summary.available - value)}`
                  : ', a meta fica mais longe'}
                . Só tira se precisares mesmo.
              </span>
            </p>
          ) : (
            <p className="text-caption text-muted">
              Podes retirar até {formatMoney(summary.available)}.
            </p>
          )}
        </div>
      )}

      <details className="rounded-xl border border-border/70 px-3 py-1.5">
        <summary className="cursor-pointer py-1 text-caption font-medium text-muted">
          Como funciona?
        </summary>
        <div className="mt-2 flex flex-wrap gap-2 text-sm text-muted">
          <ExplainToggle concept="available" label="Saldo disponível" />
          {mode === 'cover' ? <ExplainToggle concept="cover" label="Cobrir um excesso" /> : null}
        </div>
      </details>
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
              ? 'Reservar dinheiro'
              : savingGoal
                ? 'Retirar mesmo assim'
                : 'Retirar dinheiro'}
      </Button>
    </form>
  )
}

/** A barra é sempre identificada: gasto, poupança ou valor reservado. */
function EnvelopeBar({ progress, name }: { progress: EnvelopeProgressView; name: string }) {
  const tone =
    progress.kind === 'warning'
      ? 'bg-warning'
      : progress.kind === 'saving'
        ? 'bg-primary'
        : 'bg-secondary'
  return (
    <span className="mt-1 flex flex-col gap-1">
      <span
        role="progressbar"
        aria-label={`${name}: ${progress.label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percentage}
        className="block h-1.5 overflow-hidden rounded-full bg-border"
      >
        <span
          className={`block h-full rounded-full ${tone}`}
          style={{ width: `${progress.percentage}%` }}
        />
      </span>
      <span className="truncate text-caption text-muted">{progress.label}</span>
    </span>
  )
}

/** Orçamentos (RF13, D22): Por distribuir e categorias como envelopes, mês a mês (D53). */
export function BudgetsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const evi = useEvi(context)
  const [openId, setOpenId] = useState<string | null>(null)
  const [viewMonth, setViewMonth] = useState<Month | null>(null)
  const [view, setView] = useState<'envelopes' | 'metas'>('envelopes')
  const [confirmRealize, setConfirmRealize] = useState<string | null>(null)
  const [goalBusy, setGoalBusy] = useState(false)
  const [goalError, setGoalError] = useState<string | null>(null)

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
    return <ScreenHeader title="Envelopes e metas" />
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
  // Uma dica de cada vez (R6), só no mês actual.
  const tip = month === currentMonth ? evi.visible(screenTip('budgets', ledger, evi.state)) : null

  const expenseCategories = ledger.categories.filter(
    (category) => category.type === 'expense' && category.status === 'active',
  )
  const goalCategories = ledger.categories.filter(
    (category) =>
      category.type === 'expense' &&
      category.targetAmount !== undefined &&
      (category.status === 'active' ||
        (category.status === 'archived' && !!category.goalRealizedAt)),
  )
  const goalsByStage: Record<GoalStage, Category[]> = {
    pending: [],
    achieved: [],
    realized: [],
    monthly: [],
  }
  for (const category of goalCategories) {
    goalsByStage[goalStage(category, { categoryId: category.id, ...summaryOf(category.id) })].push(
      category,
    )
  }

  const changeRealized = async (categoryId: string, realized: boolean) => {
    setGoalBusy(true)
    setGoalError(null)
    try {
      await setGoalRealized(categoryId, realized, context)
      setOpenId(null)
      setConfirmRealize(null)
      reload()
    } catch (caught) {
      setGoalError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
    } finally {
      setGoalBusy(false)
    }
  }

  const renderGoal = (category: Category) => {
    const summary = summaryOf(category.id)
    const categorySummary = { categoryId: category.id, ...summary }
    const state = calculateCategoryState(category, categorySummary, month)
    const progress = targetProgress(category, categorySummary)
    const stage = goalStage(category, categorySummary)
    const open = openId === category.id
    return (
      <div key={category.id} className="flex flex-col gap-2">
        <GoalCircle
          category={category}
          summary={categorySummary}
          expanded={open}
          onToggle={() => {
            if (!readOnly) {
              setOpenId(open ? null : category.id)
              setConfirmRealize(null)
              setGoalError(null)
            }
          }}
        />
        {open && !readOnly ? (
          <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3">
            {stage === 'achieved' ? (
              <>
                <p className="text-sm font-semibold text-primary">
                  🎉 Já juntaste o valor da meta!
                </p>
                <p className="text-sm text-muted">
                  Não precisas de reservar mais. Quando concretizares o objectivo, podes marcá-lo
                  como realizado. Isso não retira dinheiro do envelope.
                </p>
                {confirmRealize === category.id ? (
                  <div
                    className="flex flex-col gap-2"
                    role="group"
                    aria-label="Confirmar objectivo realizado"
                  >
                    <p className="text-sm">
                      Confirmas que realizaste «{category.name}»? Se houve uma compra, regista-a
                      também como despesa.
                    </p>
                    <Button
                      disabled={goalBusy}
                      onClick={() => void changeRealized(category.id, true)}
                    >
                      Confirmar objectivo realizado
                    </Button>
                    <Button variant="text" onClick={() => setConfirmRealize(null)}>
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <Button onClick={() => setConfirmRealize(category.id)}>
                    Já realizei este objectivo
                  </Button>
                )}
              </>
            ) : stage === 'realized' ? (
              <>
                <p className="text-sm font-semibold text-primary">Objectivo realizado! 🎉</p>
                <p className="text-sm text-muted">
                  Esta conquista fica guardada, mesmo depois da compra. O dinheiro não foi
                  movimentado automaticamente.
                </p>
                {category.status === 'active' ? (
                  <a
                    href="#/adicionar"
                    className="flex min-h-11 items-center justify-center rounded-xl border border-primary px-3 text-sm font-semibold text-primary"
                  >
                    Registar despesa, se aplicável
                  </a>
                ) : (
                  <p className="text-caption text-muted">
                    Envelope arquivado — a conquista fica no histórico.
                  </p>
                )}
                {category.status === 'active' ? (
                  <details className="rounded-xl border border-border px-3 py-2">
                    <summary className="cursor-pointer text-caption font-medium text-muted">
                      Marquei por engano
                    </summary>
                    <Button
                      variant="text"
                      disabled={goalBusy}
                      onClick={() => void changeRealized(category.id, false)}
                    >
                      Voltar a acompanhar esta meta
                    </Button>
                  </details>
                ) : null}
              </>
            ) : stage === 'monthly' && progress?.complete ? (
              <p className="text-sm text-primary">
                Meta mensal cumprida. No próximo mês volta a contar; podes gerir o envelope
                normalmente.
              </p>
            ) : (
              <CategoryPanel
                key={category.id}
                category={category}
                summary={summary}
                state={state}
                month={month}
                readyToAssign={rta}
                others={expenseCategories
                  .filter((item) => item.id !== category.id)
                  .map((item) => ({ category: item, available: summaryOf(item.id).available }))
                  .filter((item) => item.available > 0)}
                context={context}
                onSaved={() => {
                  setOpenId(null)
                  reload()
                }}
              />
            )}
            {goalError ? (
              <p role="alert" className="text-sm text-danger">
                {goalError}
              </p>
            ) : null}
            {stage !== 'realized' ? (
              <details className="rounded-xl border border-border px-3 py-2">
                <summary className="cursor-pointer text-caption font-semibold text-primary">
                  Editar meta e ícone
                </summary>
                <TargetEditor
                  category={category}
                  month={month}
                  needed={state.needed}
                  perMonth={monthlyTargetAmount(category, categorySummary, month)}
                  complete={progress?.complete ?? false}
                  context={context}
                  onSaved={() => {
                    setOpenId(null)
                    reload()
                  }}
                />
                <CategorySettings
                  category={category}
                  available={summary.available}
                  context={context}
                  onSaved={() => {
                    setOpenId(null)
                    reload()
                  }}
                />
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
    )
  }

  const groups = ledger.groups
    .filter((group) => group.status === 'active')
    .map((group) => ({
      group,
      categories: expenseCategories.filter((category) => category.groupId === group.id),
    }))
    .filter(({ categories }) => categories.length > 0)

  return (
    <>
      <ScreenHeader title="Envelopes e metas" />
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        min={firstMonth}
        max={lastMonth}
        onChange={changeMonth}
      />

      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Vista dos planos"
          className="grid grid-cols-2 gap-1 rounded-xl bg-border/60 p-1"
        >
          {(['envelopes', 'metas'] as const).map((tab) => (
            <button
              type="button"
              key={tab}
              aria-pressed={view === tab}
              onClick={() => {
                setView(tab)
                setOpenId(null)
              }}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${view === tab ? 'bg-surface text-text shadow-sm' : 'text-muted'}`}
            >
              {tab === 'envelopes' ? 'Envelopes' : 'Metas'}
            </button>
          ))}
        </div>
        <section
          aria-label="Por distribuir"
          className={`flex flex-col gap-1 rounded-2xl bg-brand-petrol text-on-petrol ${view === 'metas' ? 'p-3' : 'p-4'}`}
        >
          <span className="flex items-center gap-1 text-sm font-medium text-on-petrol/80">
            Por distribuir
            <ExplainToggle concept="readyToAssign" onDark />
          </span>
          <span className={`${view === 'metas' ? 'text-xl' : 'text-2xl'} font-bold text-highlight`}>
            {formatMoney(rta)}
          </span>
          <span className="text-caption text-on-petrol/90">
            {rta > 0
              ? 'Este dinheiro ainda precisa de um destino.'
              : rta < 0
                ? 'Reservaste mais dinheiro do que tens. Ajusta os envelopes.'
                : 'Todo o dinheiro tem um destino.'}
          </span>
          {rta > 0 && month === currentMonth ? (
            <a
              href="#/distribuir"
              className="mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-highlight px-4 font-semibold text-brand-petrol focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              Distribuir dinheiro
            </a>
          ) : null}
        </section>

        <NewEnvelopeForm
          key={view}
          mode={view === 'metas' ? 'goal' : 'envelope'}
          groups={ledger.groups}
          month={month}
          context={context}
          onSaved={(createdId) => {
            if (createdId) {
              setOpenId(createdId)
            }
            reload()
          }}
        />

        {tip && view === 'envelopes' ? (
          <details className="rounded-xl border border-border bg-surface px-3 py-2">
            <summary className="cursor-pointer text-caption font-semibold text-muted">
              Uma dica da Evi
            </summary>
            <div className="mt-2">
              <EviCard message={tip} onDismiss={evi.dismiss} />
            </div>
          </details>
        ) : null}

        {groups.length === 0 && view === 'envelopes' ? (
          <EviCard message={emptyMessage('budgets')} />
        ) : null}
        {view === 'metas' && goalCategories.length === 0 ? (
          <p className="rounded-xl bg-background p-3 text-sm text-muted">
            Ainda não tens metas. Toca em «Nova meta» para começar.
          </p>
        ) : null}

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

        {view === 'metas' && goalCategories.length > 0 ? (
          <section aria-label="As tuas metas" className="flex flex-col gap-3">
            {/* Os grupos vazios não ocupam o ecrã: quem já realizou tudo vê as suas conquistas primeiro. */}
            {(
              [
                {
                  key: 'pending',
                  title: 'Por concluir',
                  description: 'Continua a juntar dinheiro.',
                  Icon: Clock3,
                },
                {
                  key: 'achieved',
                  title: 'Atingidas',
                  description: 'Já juntaste o valor necessário.',
                  Icon: CircleCheck,
                },
                {
                  key: 'realized',
                  title: 'Realizadas',
                  description: 'As tuas conquistas, sempre guardadas.',
                  Icon: Trophy,
                },
                {
                  key: 'monthly',
                  title: 'Metas mensais',
                  description: 'Renovam-se a cada mês.',
                  Icon: CalendarDays,
                },
              ] as const
            )
              .filter(({ key }) => goalsByStage[key].length > 0)
              .map(({ key, title, description, Icon }) => (
                <section
                  key={key}
                  aria-label={title}
                  className="rounded-2xl border border-border bg-surface/60 p-3"
                >
                  <header className="mb-3 flex items-center gap-2.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <h2 className="text-sm font-bold text-text">{title}</h2>
                      <span className="text-caption text-muted">{description}</span>
                    </span>
                    <span
                      aria-label={`${goalsByStage[key].length} metas`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-sm font-bold text-primary"
                    >
                      {goalsByStage[key].length}
                    </span>
                  </header>
                  <div className="flex flex-col gap-3">{goalsByStage[key].map(renderGoal)}</div>
                </section>
              ))}
          </section>
        ) : null}

        {view === 'envelopes'
          ? groups.map(({ group, categories }, groupIndex) => (
              <details
                key={group.id}
                open={groupIndex < 2 || categories.some((item) => item.id === openId)}
                className="group rounded-2xl border border-border bg-surface px-3 py-1"
              >
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 py-2 font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="truncate text-sm">
                    {group.name}{' '}
                    <span className="font-normal text-muted">({categories.length})</span>
                  </span>
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-muted transition-transform group-open:rotate-180"
                  />
                </summary>
                <ul className="divide-y divide-border">
                  {categories.map((category) => {
                    const summary = summaryOf(category.id)
                    const categoryState = calculateCategoryState(
                      category,
                      { categoryId: category.id, ...summary },
                      month,
                    )
                    const view = statusView(categoryState)
                    const progress = targetProgress(category, {
                      categoryId: category.id,
                      ...summary,
                    })
                    const Icon = view.icon
                    const EnvelopeIcon = getEnvelopeIcon(category.icon, category.name)
                    const envelopeBar = getEnvelopeProgress(category, {
                      categoryId: category.id,
                      ...summary,
                    })
                    const open = openId === category.id
                    return (
                      <li key={category.id} className="py-1.5">
                        <button
                          type="button"
                          aria-expanded={readOnly ? undefined : open}
                          aria-disabled={readOnly || undefined}
                          onClick={() => {
                            if (!readOnly) setOpenId(open ? null : category.id)
                          }}
                          className="flex w-full items-start gap-2.5 rounded-xl py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <EnvelopeIcon aria-hidden="true" size={18} />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="flex items-start justify-between gap-2">
                              <span className="min-w-0 truncate text-sm font-semibold">
                                {category.name}
                              </span>
                              <span
                                className={`shrink-0 text-sm font-bold ${summary.available < 0 ? 'text-danger' : 'text-text'}`}
                              >
                                {formatMoney(summary.available)}
                              </span>
                            </span>
                            <EnvelopeBar name={category.name} progress={envelopeBar} />
                            {categoryState.status === 'overspent' ||
                            categoryState.status === 'underfunded' ? (
                              <span
                                className={`mt-0.5 flex items-center gap-1 text-caption font-medium ${view.className}`}
                              >
                                <Icon aria-hidden="true" size={14} />
                                {view.label}
                              </span>
                            ) : null}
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
                          <details className="mt-1 mb-2 rounded-xl border border-border px-3 py-1.5">
                            <summary className="cursor-pointer py-2 text-caption font-semibold text-primary">
                              Meta e definições do envelope
                            </summary>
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
                          </details>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </details>
            ))
          : null}

        {view === 'envelopes' ? (
          <details className="rounded-xl border border-border bg-surface p-3">
            <summary className="cursor-pointer text-sm font-semibold text-muted">
              Mais opções de organização
            </summary>
            <div className="mt-3">
              <NewGroupForm context={context} onSaved={reload} />
            </div>
          </details>
        ) : null}
      </div>
    </>
  )
}
