import { CalendarClock, CircleCheck, Plus, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { calculateAccountBalances } from '../../domain/budget/calculateBudget'
import { formatDayLabel, type LocalDate } from '../../domain/dates'
import { summarizeDebt, type DebtSummary } from '../../domain/debts/debtSummary'
import { formatMoney, formatMoneyInput, parseMoneyInput, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import type { DebtDirection } from '../../domain/models/debt'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { archiveDebt, deleteDebt, settleDebt } from '../../domain/services/debtService'
import { screenTip } from '../../domain/evi/guideEngine'
import { EviCard } from '../evi/EviCard'
import { ExplainToggle } from '../evi/ExplainToggle'
import { useEvi } from '../evi/useEvi'
import { useLedger } from '../transactions/useLedger'
import { NewDebtForm } from './NewDebtForm'

/** Quando é para pagar/devolver, escrito de forma simples e sem depender só da cor (D43). */
function dueText(summary: DebtSummary, today: LocalDate): string | null {
  const { debt, daysToDue, overdue } = summary
  if (!debt.dueDate || daysToDue === null) return null
  if (overdue) return `Atrasada: era até ${formatDayLabel(debt.dueDate, today)}`
  if (daysToDue === 0) return 'Vence hoje'
  if (daysToDue <= 7) return `Vence em ${daysToDue} ${daysToDue === 1 ? 'dia' : 'dias'}`
  return `Até ${formatDayLabel(debt.dueDate, today)}`
}

interface SettleFormProps {
  summary: DebtSummary
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  today: LocalDate
  context: ServiceContext
  onDone: () => void
}

/** Pagar (devo) ou registar que me devolveram (devem-me) — D23-e. */
function SettleForm({ summary, accounts, balances, today, context, onDone }: SettleFormProps) {
  const { debt, remaining } = summary
  const payable = debt.direction === 'payable'
  const [text, setText] = useState('')
  const [accountId, setAccountId] = useState<string | null>(
    accounts.length === 1 ? (accounts[0]?.id ?? null) : null,
  )
  const [confirming, setConfirming] = useState<'delete' | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = text.trim() === '' ? null : parseMoneyInput(text)
  const tooMuch = amount !== null && amount > remaining
  const ready = amount !== null && amount > 0 && !tooMuch && accountId !== null
  const inputId = `divida-${debt.id}`

  const run = async (operation: () => Promise<unknown>) => {
    setSaving(true)
    setError(null)
    try {
      await operation()
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  return (
    <form
      noValidate
      data-hide-add-button
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready || amount === null || accountId === null) return
        void run(() => settleDebt(debt.id, { accountId, amount, date: today }, context))
      }}
      className="flex flex-col gap-3 border-t border-border pt-3"
    >
      <label htmlFor={inputId} className="text-sm font-semibold">
        {payable
          ? `Quanto pagaste a ${debt.personName}?`
          : `Quanto te devolveu ${debt.personName}?`}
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
          aria-invalid={tooMuch}
          onChange={(event) => setText(event.target.value)}
          className="h-12 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
        />
        <span className="font-semibold text-muted">MT</span>
      </div>
      <button
        type="button"
        onClick={() => setText(formatMoneyInput(remaining))}
        className="min-h-11 w-fit rounded-full border border-primary px-3.5 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {payable ? 'Pagar tudo' : 'Devolveu tudo'} ({formatMoney(remaining)})
      </button>
      {tooMuch ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Só faltam {formatMoney(remaining)}.
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">
          {payable ? 'De que conta saiu?' : 'Em que conta entrou?'}
        </legend>
        <div className="flex flex-wrap gap-2">
          {accounts.map((account) => (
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
      <p className="text-sm text-muted">
        {payable
          ? `Sai da categoria "Dívida: ${debt.personName}" nos Orçamentos.`
          : 'Volta ao Por distribuir. Não conta como receita.'}
      </p>

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={!ready || saving}>
        {saving ? 'A guardar…' : payable ? 'Registar pagamento' : 'Registar devolução'}
      </Button>

      {summary.settled === 0 ? (
        confirming === 'delete' ? (
          <div role="alertdialog" aria-label="Apagar dívida" className="flex flex-col gap-2">
            <p className="text-sm">
              Apagar esta dívida? Serve para registos feitos por engano: o dinheiro que entrou ou
              saiu com ela também é apagado.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="text" onClick={() => setConfirming(null)}>
                Não apagar
              </Button>
              <Button
                variant="danger"
                disabled={saving}
                onClick={() => void run(() => deleteDebt(debt.id, context))}
              >
                Sim, apagar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="dangerText" onClick={() => setConfirming('delete')}>
            Apagar (registei por engano)
          </Button>
        )
      ) : null}
    </form>
  )
}

interface DebtCardProps {
  summary: DebtSummary
  today: LocalDate
  open: boolean
  onToggle: () => void
  children?: ReactNode
}

function DebtCard({ summary, today, open, onToggle, children }: DebtCardProps) {
  const { debt, remaining, ratio, overdue } = summary
  const due = dueText(summary, today)
  const payable = debt.direction === 'payable'
  const percent = Math.round(ratio * 100)
  return (
    <li className="rounded-2xl border border-border bg-surface px-4 py-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full flex-col gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex w-full items-baseline justify-between gap-3">
          <span className="truncate font-semibold">{debt.personName}</span>
          <span className="shrink-0 text-lg font-bold">{formatMoney(remaining)}</span>
        </span>
        <span className="text-sm text-muted">
          {payable ? 'Faltam pagar' : 'Faltam devolver'} {formatMoney(remaining)} de{' '}
          {formatMoney(debt.originalAmount)}
        </span>
        <span className="block h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
          <span className="block h-2 rounded-full bg-secondary" style={{ width: `${percent}%` }} />
        </span>
        {due ? (
          <span
            className={`flex items-center gap-1 text-sm font-medium ${
              overdue ? 'text-danger' : 'text-muted'
            }`}
          >
            {overdue ? (
              <TriangleAlert aria-hidden="true" size={16} />
            ) : (
              <CalendarClock aria-hidden="true" size={16} />
            )}
            {due}
          </span>
        ) : null}
      </button>
      {open ? children : null}
    </li>
  )
}

/** Dívidas (RF15, D23): abas Devo / Devem-me, pagar, receber, apagar e arquivar. */
export function DebtsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const evi = useEvi(context)
  const [direction, setDirection] = useState<DebtDirection>('payable')
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir as dívidas"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') {
    return <ScreenHeader title="Dívidas" />
  }

  const { ledger } = state
  const tip = evi.visible(screenTip('debts', ledger, evi.state))
  const today = ledger.snapshot.today
  const accounts = ledger.accounts.filter((account) => account.status === 'active')
  const balances = calculateAccountBalances(ledger.snapshot)
  const summaries = ledger.debts
    .filter((debt) => debt.direction === direction && debt.status !== 'archived')
    .map((debt) => summarizeDebt(debt, ledger.snapshot.transactions, today))
  const open = summaries
    .filter((summary) => summary.debt.status === 'open')
    .sort((a, b) => (a.debt.dueDate ?? '9999').localeCompare(b.debt.dueDate ?? '9999'))
  const settled = summaries.filter((summary) => summary.debt.status === 'settled')
  const total = open.reduce((sum, summary) => sum + summary.remaining, 0)
  const payable = direction === 'payable'

  const done = () => {
    setOpenId(null)
    setAdding(false)
    reload()
  }

  return (
    <>
      <ScreenHeader
        title="Dívidas"
        description="Quem te deve e a quem deves."
        help={<ExplainToggle concept="debts" label="Como contam as dívidas?" />}
      />
      {tip ? (
        <div className="mb-4">
          <EviCard message={tip} onDismiss={evi.dismiss} />
        </div>
      ) : null}

      <div
        className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-border/60 p-1"
        role="group"
        aria-label="Tipo de dívida"
      >
        {(
          [
            ['payable', 'Devo'],
            ['receivable', 'Devem-me'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={direction === value}
            onClick={() => {
              setDirection(value)
              setOpenId(null)
              setAdding(false)
            }}
            className={`min-h-11 rounded-xl font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
              direction === value ? 'bg-surface text-text shadow-sm' : 'text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <section
          aria-label={payable ? 'Total que deves' : 'Total que te devem'}
          className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4.5"
        >
          <span className="text-sm font-medium text-muted">
            {payable ? 'Deves no total' : 'Devem-te no total'}
          </span>
          <span className="text-3xl font-bold">{formatMoney(total)}</span>
          {!payable ? (
            <span className="text-sm text-muted">Não conta como teu até te devolverem.</span>
          ) : null}
        </section>

        {open.length === 0 && !adding ? (
          <p className="rounded-2xl border border-border bg-surface p-4 text-muted">
            {payable
              ? 'Não tens dívidas por pagar. Se alguém te emprestar dinheiro ou comprares fiado, regista aqui para não te esqueceres.'
              : 'Ninguém te deve dinheiro. Se emprestares, regista aqui para saberes quanto falta receber.'}
          </p>
        ) : null}

        {open.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {open.map((summary) => (
              <DebtCard
                key={summary.debt.id}
                summary={summary}
                today={today}
                open={openId === summary.debt.id}
                onToggle={() => setOpenId(openId === summary.debt.id ? null : summary.debt.id)}
              >
                <SettleForm
                  summary={summary}
                  accounts={accounts}
                  balances={balances}
                  today={today}
                  context={context}
                  onDone={done}
                />
              </DebtCard>
            ))}
          </ul>
        ) : null}

        {adding ? (
          <NewDebtForm
            key={direction}
            direction={direction}
            accounts={accounts}
            balances={balances}
            today={today}
            context={context}
            onCancel={() => setAdding(false)}
            onSaved={done}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" size={20} />
            {payable ? 'Registar uma dívida' : 'Registar um empréstimo'}
          </button>
        )}

        {settled.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-muted">{payable ? 'Pagas' : 'Recebidas'}</h2>
            <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
              {settled.map(({ debt }) => (
                <li key={debt.id} className="flex items-center gap-3 py-3">
                  <CircleCheck aria-hidden="true" size={20} className="shrink-0 text-primary" />
                  <span className="flex grow flex-col">
                    <span className="font-semibold">{debt.personName}</span>
                    <span className="text-sm text-muted">
                      {formatMoney(debt.originalAmount)} · {payable ? 'paga' : 'recebida'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void archiveDebt(debt.id, context).then(done, done)}
                    className="min-h-11 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    Arquivar
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  )
}
