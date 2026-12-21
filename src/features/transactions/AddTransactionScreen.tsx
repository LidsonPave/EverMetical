import { CalendarClock, Info, MessageSquareText, TriangleAlert, X, ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useOptionalSettings } from '../../app/providers/SettingsContext'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { calculateAccountBalances, calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { isFutureDate, isLocalDate, monthOf } from '../../domain/dates'
import type { EviEvent } from '../../domain/evi/types'
import { ExplainToggle } from '../evi/ExplainToggle'
import { formatMoney, formatMoneyInput, parseMoneyInput } from '../../domain/money'
import type { Transaction, Transfer } from '../../domain/models/transaction'
import { emptyAnswers, suggestIncomeOrigins } from '../../domain/onboarding/suggestions'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import type { Ledger } from '../../domain/services/ledgerService'
import {
  deleteTransaction,
  recordExpense,
  recordIncome,
  updateExpense,
  updateIncome,
} from '../../domain/services/transactionService'
import {
  deleteTransfer,
  recordTransfer,
  updateTransfer,
} from '../../domain/services/transferService'
import { useLedger } from './useLedger'
import { getEnvelopeIcon } from '../budgets/envelopeIcons'

type Kind = 'expense' | 'income' | 'transfer'

const KIND_BY_PARAM: Record<string, Kind> = { receita: 'income', transferencia: 'transfer' }

/** Origem de uma receita: uma que já existe, uma sugerida (criada ao gravar) ou outra escrita. */
type Origin =
  | { kind: 'existing'; id: string }
  | { kind: 'suggested'; name: string }
  | { kind: 'other' }

/** Aviso mostrado na lista de movimentos depois de gravar. */
/** O que a lista de movimentos recebe depois de gravar: a Evi responde com a consequência (DE3). */
/** Texto escrito que não dá um valor válido (não é número ou é zero). */
function isInvalidAmount(text: string): boolean {
  return text.trim() !== '' && (parseMoneyInput(text) ?? 0) === 0
}

export interface TransactionNotice {
  evi: EviEvent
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

/** Movimento a corrigir (RF09): despesa, receita ou transferência. */
type EditTarget =
  | { kind: 'expense' | 'income'; transaction: Transaction }
  | { kind: 'transfer'; transfer: Transfer }

function findEditTarget(ledger: Ledger, id: string): EditTarget | null {
  const transaction = ledger.snapshot.transactions.find((item) => item.id === id)
  if (transaction && !transaction.source) {
    if (transaction.type === 'expense' || transaction.type === 'income') {
      return { kind: transaction.type, transaction }
    }
    return null
  }
  const transfer = ledger.snapshot.transfers.find((item) => item.id === id)
  return transfer ? { kind: 'transfer', transfer } : null
}

/** Corrigir ou apagar um movimento (RF09, RF10). */
export function EditTransactionScreen({ context = defaultContext }: AddTransactionScreenProps) {
  const { state, reload } = useLedger(context)
  const { id = '' } = useParams()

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
  const target = findEditTarget(state.ledger, id)
  if (!target) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-16 text-center">
        <h1 className="text-xl font-bold">Este movimento não pode ser alterado</h1>
        <p className="text-muted">Pode ter sido apagado, ou é um saldo inicial.</p>
        <Link to="/movimentos" className="font-semibold text-primary underline">
          Voltar aos movimentos
        </Link>
      </div>
    )
  }
  return (
    <AddTransactionForm
      ledger={state.ledger}
      initialKind={target.kind}
      editing={target}
      context={context}
    />
  )
}

interface AddTransactionFormProps {
  ledger: Ledger
  initialKind: Kind
  context: ServiceContext
  editing?: EditTarget
}

function AddTransactionForm({ ledger, initialKind, context, editing }: AddTransactionFormProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const answers = useOptionalSettings()?.settings.onboardingAnswers
  const today = ledger.snapshot.today

  const activeAccounts = ledger.accounts.filter((account) => account.status === 'active')
  const canTransfer = activeAccounts.length >= 2
  const [kind, setKind] = useState<Kind>(
    editing ? editing.kind : initialKind === 'transfer' && !canTransfer ? 'expense' : initialKind,
  )
  const editedTransaction = editing && editing.kind !== 'transfer' ? editing.transaction : null
  const editedTransfer = editing?.kind === 'transfer' ? editing.transfer : null
  // A Evi ajuda quando o valor fica inválido duas vezes seguidas (DE11).
  const [invalidCount, setInvalidCount] = useState(0)
  const [amountText, setAmountText] = useState(() => {
    const value = editedTransaction?.amount ?? editedTransfer?.amount
    return value === undefined ? '' : formatMoneyInput(Math.abs(value))
  })
  const [categoryId, setCategoryId] = useState<string | null>(
    editedTransaction?.type === 'expense' ? editedTransaction.categoryId : null,
  )
  const [origin, setOrigin] = useState<Origin | null>(
    editedTransaction?.type === 'income' && editedTransaction.categoryId
      ? { kind: 'existing', id: editedTransaction.categoryId }
      : null,
  )
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [otherName, setOtherName] = useState('')
  const [accountId, setAccountId] = useState<string | null>(
    editedTransaction?.accountId ??
      editedTransfer?.sourceAccountId ??
      (activeAccounts.length === 1 ? (activeAccounts[0]?.id ?? null) : null),
  )
  const [toAccountId, setToAccountId] = useState<string | null>(
    editedTransfer?.destinationAccountId ?? null,
  )
  const [date, setDate] = useState(editedTransaction?.date ?? editedTransfer?.date ?? today)
  const [note, setNote] = useState(editedTransaction?.note ?? editedTransfer?.note ?? '')
  const [showAllCategories, setShowAllCategories] = useState(false)
  const [showExtraDetails, setShowExtraDetails] = useState(Boolean(editing))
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
          category.status === 'active' &&
          // Categorias das dívidas só se usam pelo ecrã das Dívidas (Pagar), para contar certo.
          !category.isSystem,
      ),
    }))
    .filter(({ categories }) => categories.length > 0)

  // Mostra os envelopes mais comuns, mas nunca esconde o que foi seleccionado.
  // Nomes criados pelo utilizador aparecem mesmo que não estejam nesta lista.
  const commonNames = [
    'Alimentação',
    'Transporte',
    'Habitação',
    'Comunicação',
    'Saúde',
    'Poupança geral',
    'Compras pessoais',
  ]
  const expenseCategories = groups.flatMap((group) => group.categories)
  const suggested = [...expenseCategories].sort((a, b) => {
    const rank = (name: string) => {
      const index = commonNames.indexOf(name)
      return index === -1 ? commonNames.length : index
    }
    return rank(a.name) - rank(b.name)
  })
  const commonCategories = suggested.slice(0, 6)
  const selectedOutside = expenseCategories.find(
    (category) =>
      category.id === categoryId && !commonCategories.some((item) => item.id === category.id),
  )
  if (selectedOutside) commonCategories.push(selectedOutside)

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
    const editId = editedTransaction?.id ?? editedTransfer?.id
    try {
      if (kind === 'transfer') {
        const input = {
          sourceAccountId: accountId,
          destinationAccountId: toAccountId ?? '',
          amount,
          date,
          note,
        }
        if (editId) await updateTransfer(editId, input, context)
        else await recordTransfer(input, context)
      } else if (kind === 'expense') {
        const input = { ...base, categoryId: categoryId ?? '' }
        if (editId) await updateExpense(editId, input, context)
        else await recordExpense(input, context)
      } else {
        const input =
          origin?.kind === 'existing'
            ? { ...base, categoryId: origin.id }
            : { ...base, originName: origin?.kind === 'suggested' ? origin.name : otherName }
        if (editId) await updateIncome(editId, input, context)
        else await recordIncome(input, context)
      }
      const event: EviEvent = editId
        ? { type: 'edited' }
        : kind === 'expense'
          ? { type: 'recorded', kind, categoryId: categoryId ?? '', amount, date }
          : kind === 'income'
            ? { type: 'recorded', kind, amount, date }
            : {
                type: 'recorded',
                kind,
                amount,
                date,
                fromAccountId: accountId,
                toAccountId: toAccountId ?? '',
              }
      const notice: TransactionNotice = { evi: event }
      void navigate('/movimentos', { replace: true, state: notice })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  const remove = async () => {
    setSaving(true)
    setError(null)
    try {
      if (editedTransfer) await deleteTransfer(editedTransfer.id, context)
      else if (editedTransaction) await deleteTransaction(editedTransaction.id, context)
      const notice: TransactionNotice = { evi: { type: 'deleted' } }
      void navigate('/movimentos', { replace: true, state: notice })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível apagar.')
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
        <h1 className="grow text-xl font-bold">
          {editing ? 'Corrigir movimento' : 'Novo movimento'}
        </h1>
        {editing ? null : (
          <Link
            to="/colar-sms"
            replace
            className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-1.5 text-caption font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <MessageSquareText aria-hidden="true" size={17} />
            Importar SMS
          </Link>
        )}
      </div>

      {editing ? null : (
        <p className="-mt-3 text-caption text-muted">
          Recebeste um SMS do M-Pesa, e-Mola ou banco? Importa-o para preencher o movimento. Revê
          tudo antes de guardar.
        </p>
      )}

      {editing ? null : (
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
      )}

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
            onChange={(event) => {
              const next = event.target.value
              if (!amountInvalid && isInvalidAmount(next)) setInvalidCount((count) => count + 1)
              setAmountText(next)
            }}
            className="h-16 min-w-0 grow bg-transparent text-3xl font-bold focus:outline-none"
          />
          <span className="text-lg font-semibold text-muted">MT</span>
        </div>
        {amountInvalid ? (
          <p id="valor-erro" role="alert" className="text-sm font-medium text-danger">
            Escreve um valor maior do que zero, por exemplo 350 ou 150,50.
          </p>
        ) : null}
        {amountInvalid && invalidCount >= 2 ? (
          <p className="rounded-xl bg-primary/10 p-3 text-sm">
            <span className="font-semibold text-primary">Evi: </span>
            escreve só o número, sem letras nem &quot;MT&quot;. Por exemplo 1500, 1 500 ou 150,50 —
            os centavos vão depois da vírgula.
            <span aria-hidden="true"> 💡</span>
          </p>
        ) : null}
      </div>

      {kind === 'expense' ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="font-semibold">De que envelope sai?</legend>
          <div className="grid grid-cols-3 gap-2">
            {commonCategories.map((category) => {
              const Icon = getEnvelopeIcon(category.icon, category.name)
              const active = categoryId === category.id
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryId(category.id)}
                  className={`flex min-h-19 flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center text-sm font-semibold ${active ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface'}`}
                >
                  <Icon size={23} aria-hidden="true" />
                  <span className="break-words">{category.name}</span>
                </button>
              )
            })}
          </div>
          {showAllCategories ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3">
              {groups.map(({ group, categories }) => (
                <div key={group.id} className="space-y-2">
                  <p className="text-sm font-semibold text-muted">{group.name}</p>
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
            </div>
          ) : null}
          {expenseCategories.length > commonCategories.length ? (
            <button
              type="button"
              onClick={() => setShowAllCategories(!showAllCategories)}
              className="flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-primary"
            >
              <ChevronDown size={18} aria-hidden="true" />
              {showAllCategories ? 'Ver menos envelopes' : 'Ver todos os envelopes'}
            </button>
          ) : null}
          {expenseCategories.length === 0 ? (
            <Link
              to="/orcamentos"
              className="rounded-xl bg-primary/10 p-3 text-sm font-semibold text-primary"
            >
              Cria primeiro um envelope nos Planos.
            </Link>
          ) : null}
          {showAvailability && selectedCategory ? (
            <p
              role="status"
              className={`flex gap-2 rounded-xl p-3 text-sm ${after < 0 ? 'bg-warning/10' : 'bg-primary/10'}`}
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
          <span className="-mt-1 flex items-center gap-1 text-sm text-muted">
            Uma transferência não é receita nem despesa. <ExplainToggle concept="transfer" />
          </span>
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
              Uma transferência não é gasto nem receita: o dinheiro só muda de conta e o orçamento
              fica igual.
            </span>
          </p>
        </fieldset>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface px-4 py-2">
        <button
          type="button"
          onClick={() => setShowExtraDetails(!showExtraDetails)}
          aria-expanded={showExtraDetails}
          className="flex min-h-11 w-full items-center justify-between font-semibold text-muted"
        >
          Data e nota <ChevronDown size={19} aria-hidden="true" />
        </button>
        {showExtraDetails ? (
          <div className="flex flex-col gap-4 pt-3 pb-3">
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
          </div>
        ) : null}
      </section>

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
            : editing
              ? 'Guardar correcção'
              : kind === 'expense'
                ? 'Registar despesa'
                : kind === 'income'
                  ? 'Registar receita'
                  : 'Transferir'}
        </Button>
        {editing ? (
          confirmingDelete ? (
            <div
              role="alertdialog"
              aria-label="Apagar movimento"
              className="flex flex-col gap-3 rounded-2xl border border-danger p-4"
            >
              <p className="font-semibold">Apagar este movimento?</p>
              <p className="text-sm text-muted">
                Os saldos e o orçamento voltam a ser calculados sem ele. Não é possível desfazer.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="text" onClick={() => setConfirmingDelete(false)}>
                  Não apagar
                </Button>
                <Button variant="danger" disabled={saving} onClick={() => void remove()}>
                  Sim, apagar
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="dangerText" onClick={() => setConfirmingDelete(true)}>
              Apagar movimento
            </Button>
          )
        ) : null}
      </div>
    </form>
  )
}
