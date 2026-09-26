import { CalendarClock, Info, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useOptionalSettings } from '../../app/providers/SettingsContext'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { calculateAccountBalances, calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { isFutureDate, isLocalDate, monthOf } from '../../domain/dates'
import { formatMoney, parseMoneyInput } from '../../domain/money'
import { emptyAnswers, suggestIncomeOrigins } from '../../domain/onboarding/suggestions'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import type { Ledger } from '../../domain/services/ledgerService'
import { recordExpense, recordIncome } from '../../domain/services/transactionService'
import { recordTransfer } from '../../domain/services/transferService'
import { useLedger } from './useLedger'

type Kind = 'expense' | 'income' | 'transfer'

const KIND_BY_PARAM: Record<string, Kind> = { receita: 'income', transferencia: 'transfer' }

/** Origem de uma receita: uma que já existe, uma sugerida (criada ao gravar) ou outra escrita. */
type Origin =
  { kind: 'existing'; id: string } | { kind: 'suggested'; name: string } | { kind: 'other' }

/** Aviso mostrado na lista de movimentos depois de gravar. */
export interface TransactionNotice {
  notice: string
}

interface AddTransactionScreenProps {
  context?: ServiceContext
}

/** Registar despesa, receita ou transferência (UX_FLOWS — Registar despesa / receita / Transferência). */
export function AddTransactionScreen({ context = defaultContext }: AddTransactionScreenProps) {
  const { state, reload } = useLedger(context)
  const [params] = useSearchParams()
  const initialKind: Kind = KIND_BY_PARAM[params.get('tipo') ?? ''] ?? 'expense'

  if (state.status === 'loading') return null
  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  return <AddTransactionForm ledger={state.ledger} initialKind={initialKind} context={context} />
}

interface AddTransactionFormProps {
  ledger: Ledger
  initialKind: Kind
  context: ServiceContext
}

function AddTransactionForm({ ledger, initialKind, context }: AddTransactionFormProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const answers = useOptionalSettings()?.settings.onboardingAnswers
  const today = ledger.snapshot.today

  const activeAccounts = ledger.accounts.filter((account) => account.status === 'active')
  const canTransfer = activeAccounts.length >= 2
  const [kind, setKind] = useState<Kind>(
    initialKind === 'transfer' && !canTransfer ? 'expense' : initialKind,
  )
  const [amountText, setAmountText] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [origin, setOrigin] = useState<Origin | null>(null)
  const [otherName, setOtherName] = useState('')
  const [accountId, setAccountId] = useState<string | null>(
    activeAccounts.length === 1 ? (activeAccounts[0]?.id ?? null) : null,
  )
  const [toAccountId, setToAccountId] = useState<string | null>(null)
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const balances = useMemo(() => calculateAccountBalances(ledger.snapshot), [ledger.snapshot])
  const budget = useMemo(
    () => calculateBudgetMonth(ledger.snapshot, monthOf(today)),
    [ledger.snapshot, today],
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

  const existingOrigins = ledger.categories.filter(
    (category) => category.type === 'income' && category.status === 'active',
  )
  const suggestedOrigins = suggestIncomeOrigins(answers ?? emptyAnswers()).filter(
    (name) =>
      !existingOrigins.some(
        (existing) => existing.name.localeCompare(name, 'pt', { sensitivity: 'base' }) === 0,
      ),
  )

  const amount = amountText.trim() === '' ? null : parseMoneyInput(amountText)
  const amountInvalid = amountText.trim() !== '' && (amount === null || amount === 0)
  const dateValid = isLocalDate(date)
  const future = dateValid && isFutureDate(date, today)
  const originReady = origin !== null && (origin.kind !== 'other' || otherName.trim() !== '')

  const missing: string[] = []
  if (amount === null || amount === 0) missing.push('o valor')
  if (kind === 'expense' && categoryId === null) missing.push('a categoria')
  if (kind === 'income' && !originReady) missing.push('a origem')
  if (kind === 'transfer') {
    if (accountId === null) missing.push('a conta de onde sai')
    if (toAccountId === null || toAccountId === accountId) missing.push('a conta para onde vai')
  } else if (accountId === null) {
    missing.push('a conta')
  }
  if (!dateValid) missing.push('a data')

  const selectedCategory = ledger.categories.find((category) => category.id === categoryId)
  const available =
    budget.categories.find((summary) => summary.categoryId === categoryId)?.available ?? 0
  const showAvailability =
    kind === 'expense' && dateValid && !future && monthOf(date) === monthOf(today)
  const after = available - (amount ?? 0)

  const changeKind = (next: Kind) => {
    setKind(next)
    setError(null)
  }

  const close = () => {
    if (location.key === 'default') void navigate('/')
    else void navigate(-1)
  }

  const save = async () => {
    if (missing.length > 0 || amount === null || accountId === null) return
    setSaving(true)
    setError(null)
    const base = { accountId, amount, date, note }
    try {
      if (kind === 'transfer') {
        await recordTransfer(
          {
            sourceAccountId: accountId,
            destinationAccountId: toAccountId ?? '',
            amount,
            date,
            note,
          },
          context,
        )
      } else if (kind === 'expense') {
        await recordExpense({ ...base, categoryId: categoryId ?? '' }, context)
      } else if (origin?.kind === 'existing') {
        await recordIncome({ ...base, categoryId: origin.id }, context)
      } else {
        const originName = origin?.kind === 'suggested' ? origin.name : otherName
        await recordIncome({ ...base, originName }, context)
      }
      const notice: TransactionNotice = {
        notice:
          kind === 'expense'
            ? 'Despesa registada.'
            : kind === 'income'
              ? 'Receita registada. Entrou no Por distribuir: dá-lhe uma missão.'
              : 'Transferência registada. O dinheiro mudou de conta; o orçamento fica igual.',
      }
      void navigate('/movimentos', { replace: true, state: notice })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      noValidate
      className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-5 px-4 pt-4 pb-8"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Fechar"
          onClick={close}
          className="flex size-11 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X aria-hidden="true" size={24} />
        </button>
        <h1 className="text-xl font-bold">Novo movimento</h1>
      </div>

      <div
        className={`grid gap-1 rounded-2xl bg-border/60 p-1 ${canTransfer ? 'grid-cols-3' : 'grid-cols-2'}`}
        role="group"
        aria-label="Tipo"
      >
        {(
          [
            ['expense', 'Despesa'],
            ['income', 'Receita'],
            ...(canTransfer ? ([['transfer', 'Transferência']] as const) : []),
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => changeKind(value)}
            className={`min-h-11 rounded-xl font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
              kind === value ? 'bg-surface text-text shadow-sm' : 'text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="valor" className="font-semibold">
          Valor
        </label>
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface px-4 focus-within:border-primary">
          <span aria-hidden="true" className="text-2xl font-bold text-muted">
            {kind === 'expense' ? '−' : kind === 'income' ? '+' : ''}
          </span>
          <input
            id="valor"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder="0"
            value={amountText}
            aria-invalid={amountInvalid}
            aria-describedby={amountInvalid ? 'valor-erro' : undefined}
            onChange={(event) => setAmountText(event.target.value)}
            className="h-16 min-w-0 grow bg-transparent text-3xl font-bold focus:outline-none"
          />
          <span className="text-lg font-semibold text-muted">MT</span>
        </div>
        {amountInvalid ? (
          <p id="valor-erro" role="alert" className="text-sm font-medium text-danger">
            Escreve um valor maior do que zero, por exemplo 350 ou 150,50.
          </p>
        ) : null}
      </div>

      {kind === 'expense' ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">Em que gastaste?</legend>
          {groups.map(({ group, categories }) => (
            <div key={group.id} className="flex flex-col gap-2">
              <span className="text-sm font-medium text-muted">{group.name}</span>
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <Chip
                    key={category.id}
                    selected={categoryId === category.id}
                    onClick={() => setCategoryId(category.id)}
                  >
                    {category.name}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
          {showAvailability && selectedCategory ? (
            <p
              role="status"
              className={`flex gap-2 rounded-xl p-3 text-sm ${
                after < 0 ? 'bg-warning/10 text-text' : 'bg-primary/10 text-text'
              }`}
            >
              {after < 0 ? (
                <TriangleAlert aria-hidden="true" size={18} className="shrink-0 text-warning" />
              ) : (
                <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
              )}
              <span>
                {amount === null || amount === 0
                  ? `Tens ${formatMoney(available)} disponíveis em ${selectedCategory.name}.`
                  : after < 0
                    ? `${selectedCategory.name} fica com ${formatMoney(after)}. Podes cobrir com dinheiro de outra categoria em Orçamentos.`
                    : `Depois desta despesa ficam ${formatMoney(after)} em ${selectedCategory.name}.`}
              </span>
            </p>
          ) : null}
        </fieldset>
      ) : kind === 'income' ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">De onde veio o dinheiro?</legend>
          <div className="flex flex-wrap gap-2">
            {existingOrigins.map((existing) => (
              <Chip
                key={existing.id}
                selected={origin?.kind === 'existing' && origin.id === existing.id}
                onClick={() => setOrigin({ kind: 'existing', id: existing.id })}
              >
                {existing.name}
              </Chip>
            ))}
            {suggestedOrigins.map((name) => (
              <Chip
                key={name}
                selected={origin?.kind === 'suggested' && origin.name === name}
                onClick={() => setOrigin({ kind: 'suggested', name })}
              >
                {name}
              </Chip>
            ))}
            <Chip selected={origin?.kind === 'other'} onClick={() => setOrigin({ kind: 'other' })}>
              Outra
            </Chip>
          </div>
          {origin?.kind === 'other' ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="origem" className="text-sm font-medium">
                Nome da origem
              </label>
              <input
                id="origem"
                type="text"
                autoComplete="off"
                placeholder="Ex.: Venda de roupa"
                value={otherName}
                onChange={(event) => setOtherName(event.target.value)}
                className="h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none"
              />
            </div>
          ) : null}
          <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm">
            <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
            <span>Este dinheiro entra no Por distribuir. Depois dás-lhe uma missão.</span>
          </p>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">
          {kind === 'expense'
            ? 'De que conta saiu?'
            : kind === 'income'
              ? 'Em que conta entrou?'
              : 'De que conta sai?'}
        </legend>
        <div className="flex flex-wrap gap-2">
          {activeAccounts.map((account) => (
            <Chip
              key={account.id}
              selected={accountId === account.id}
              onClick={() => setAccountId(account.id)}
              hint={formatMoney(balances.get(account.id) ?? 0)}
            >
              {account.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      {kind === 'transfer' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">Para que conta vai?</legend>
          <div className="flex flex-wrap gap-2">
            {activeAccounts
              .filter((account) => account.id !== accountId)
              .map((account) => (
                <Chip
                  key={account.id}
                  selected={toAccountId === account.id}
                  onClick={() => setToAccountId(account.id)}
                  hint={formatMoney(balances.get(account.id) ?? 0)}
                >
                  {account.name}
                </Chip>
              ))}
          </div>
          <p className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm">
            <Info aria-hidden="true" size={18} className="shrink-0 text-primary" />
            <span>
              Uma transferência não é gasto nem receita: o dinheiro só muda de conta e o
              orçamento fica igual.
            </span>
          </p>
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="data" className="font-semibold">
          Data
        </label>
        <input
          id="data"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none"
        />
        {future ? (
          <p className="flex gap-2 text-sm text-muted">
            <CalendarClock aria-hidden="true" size={18} className="shrink-0" />
            <span>Data futura: só conta nos saldos e no orçamento a partir desse dia.</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="nota" className="font-semibold">
          Nota <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id="nota"
          type="text"
          autoComplete="off"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="h-12 rounded-xl border border-border bg-surface px-3 focus:border-primary focus:outline-none"
        />
      </div>

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        {missing.length > 0 ? (
          <p className="text-center text-sm text-muted">Falta: {missing.join(', ')}.</p>
        ) : null}
        <Button type="submit" disabled={missing.length > 0 || saving}>
          {saving
            ? 'A guardar…'
            : kind === 'expense'
              ? 'Registar despesa'
              : kind === 'income'
                ? 'Registar receita'
                : 'Transferir'}
        </Button>
      </div>
    </form>
  )
}
