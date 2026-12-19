import { X } from 'lucide-react'
import { useState } from 'react'
import { AccountPicker } from '../../components/ui/AccountPicker'
import { Button } from '../../components/ui/Button'
import { formatDayLabel, type LocalDate } from '../../domain/dates'
import { formatMoney, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import type { SavingsChallenge } from '../../domain/models/savings'
import { richestAccount, type CellState } from '../../domain/savings/savingsSummary'
import type { ServiceContext } from '../../domain/services/context'
import { depositToCell, reverseDeposit } from '../../domain/services/savingsService'

interface DepositPanelProps {
  challenge: SavingsChallenge
  state: CellState
  /** Contas de onde pode sair o dinheiro (activas e sem a conta de poupança). */
  sources: readonly Account[]
  accounts: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  today: LocalDate
  context: ServiceContext
  /** Chamado depois de gravar, para voltar a ler os dados. */
  onDone: () => void
  onClose: () => void
}

/** Depositar num quadrado pendente, ou ver e estornar o depósito de um quadrado pago. */
export function DepositPanel(props: DepositPanelProps) {
  const { state, onClose } = props
  return (
    <section
      aria-label={`Quadrado ${state.number}`}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-start gap-2">
        <h2 className="grow text-lg font-bold">
          Quadrado {state.number} · {formatMoney(state.cell.amount)}
        </h2>
        <button
          type="button"
          aria-label="Fechar"
          onClick={onClose}
          className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X aria-hidden="true" size={20} />
        </button>
      </div>
      {state.paid && state.deposit ? (
        <PaidView {...props} depositId={state.deposit.id} />
      ) : (
        <PendingView {...props} />
      )}
    </section>
  )
}

function PendingView({ challenge, state, sources, balances, context, onDone }: DepositPanelProps) {
  const [accountId, setAccountId] = useState<string | null>(() => richestAccount(sources, balances))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const amount = state.cell.amount
  const balance = accountId === null ? 0 : (balances.get(accountId) ?? 0)
  const enough = accountId !== null && balance >= amount

  if (sources.length === 0) {
    return (
      <p className="text-sm text-muted">
        Não tens nenhuma conta de onde tirar o dinheiro. Cria uma em Mais → Contas e carteiras.
      </p>
    )
  }

  const confirm = async () => {
    if (accountId === null) return
    setSaving(true)
    setError(null)
    try {
      await depositToCell(challenge.id, state.cell.id, { sourceAccountId: accountId }, context)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível depositar.')
      setSaving(false)
    }
  }

  return (
    <>
      <AccountPicker
        legend="De onde sai o dinheiro?"
        accounts={sources}
        balances={balances}
        value={accountId}
        onChange={setAccountId}
      />
      <p className="text-sm" aria-live="polite">
        Saldo: <strong>{formatMoney(balance)}</strong>
        {enough
          ? ` · depois do depósito ficam ${formatMoney(balance - amount)}.`
          : ` · faltam ${formatMoney(amount - balance)} para este quadrado.`}
      </p>
      <p className="text-sm text-muted">
        É uma transferência para a poupança: o dinheiro continua teu e não conta como despesa.
      </p>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <Button disabled={!enough || saving} onClick={() => void confirm()}>
        Depositar {formatMoney(amount)}
      </Button>
    </>
  )
}

function PaidView({
  challenge,
  state,
  accounts,
  today,
  context,
  onDone,
  depositId,
}: DepositPanelProps & { depositId: string }) {
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const deposit = state.deposit
  const origin = accounts.find((account) => account.id === deposit?.sourceAccountId)

  const reverse = async () => {
    setSaving(true)
    setError(null)
    try {
      await reverseDeposit(depositId, {}, context)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível estornar.')
      setSaving(false)
    }
  }

  return (
    <>
      <p className="text-sm">
        Pago {deposit ? formatDayLabel(deposit.date, today) : ''}
        {origin ? `, com dinheiro de ${origin.name}` : ''}.
      </p>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {confirming ? (
        <div role="alertdialog" aria-label="Estornar depósito" className="flex flex-col gap-2">
          <p className="text-sm">
            Devolver {formatMoney(state.cell.amount)} de {challenge.name} para{' '}
            {origin?.name ?? 'a conta de origem'}? O depósito fica no histórico como estornado.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="text" onClick={() => setConfirming(false)}>
              Não estornar
            </Button>
            <Button variant="danger" disabled={saving} onClick={() => void reverse()}>
              Sim, estornar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="dangerText" onClick={() => setConfirming(true)}>
          Estornar este depósito
        </Button>
      )}
    </>
  )
}
