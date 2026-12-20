import { useState } from 'react'
import { BottomSheet } from '../../components/ui/BottomSheet'
import { AccountPicker } from '../../components/ui/AccountPicker'
import { Button } from '../../components/ui/Button'
import { formatDayLabel, type LocalDate } from '../../domain/dates'
import { formatMoney, type Centavos } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import type { SavingsChallenge, SavingsDeposit } from '../../domain/models/savings'
import { richestAccount, type CellState } from '../../domain/savings/savingsSummary'
import type { ServiceContext } from '../../domain/services/context'
import { depositToCell, reverseDeposit } from '../../domain/services/savingsService'

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`text-right tabular-nums ${strong ? 'text-lg font-bold' : 'font-semibold'}`}>
        {value}
      </dd>
    </div>
  )
}

interface DepositSheetProps {
  challenge: SavingsChallenge
  /** O quadrado pendente escolhido. */
  state: CellState
  /** Contas de onde pode sair o dinheiro (activas e sem a conta de poupança). */
  sources: readonly Account[]
  balances: ReadonlyMap<string, Centavos>
  context: ServiceContext
  /** O depósito foi gravado: quem abriu fecha a janela e dá o feedback. */
  onDeposited: (deposit: SavingsDeposit) => void
  onClose: () => void
}

/**
 * Janela de depósito: o quadrado, as contas com saldo, quanto fica depois e o botão de confirmar
 * (sempre fixo no fundo). Toda a validação financeira continua em `depositToCell`.
 */
export function DepositSheet({
  challenge,
  state,
  sources,
  balances,
  context,
  onDeposited,
  onClose,
}: DepositSheetProps) {
  const [accountId, setAccountId] = useState<string | null>(() => richestAccount(sources, balances))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const amount = state.cell.amount
  const balance = accountId === null ? 0 : (balances.get(accountId) ?? 0)
  const enough = accountId !== null && balance >= amount

  const confirm = async () => {
    if (accountId === null || saving) return
    setSaving(true)
    setError(null)
    try {
      const deposit = await depositToCell(
        challenge.id,
        state.cell.id,
        { sourceAccountId: accountId },
        context,
      )
      onDeposited(deposit)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível depositar.')
      setSaving(false)
    }
  }

  return (
    <BottomSheet
      title={`Quadrado ${state.number} · ${formatMoney(amount)}`}
      onClose={onClose}
      footer={
        sources.length === 0 ? (
          <Button variant="text" onClick={onClose}>
            Fechar
          </Button>
        ) : (
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="text" onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={!enough || saving} onClick={() => void confirm()}>
              Depositar {formatMoney(amount)}
            </Button>
          </div>
        )
      }
    >
      {sources.length === 0 ? (
        <p className="text-sm text-muted">
          Não tens nenhuma conta de onde tirar o dinheiro. Cria uma em Mais → Contas e carteiras.
        </p>
      ) : (
        <>
          <AccountPicker
            legend="De onde sai o dinheiro?"
            accounts={sources}
            balances={balances}
            value={accountId}
            onChange={setAccountId}
          />
          <dl className="flex flex-col gap-1 rounded-xl bg-background p-3" aria-live="polite">
            <Row label="Saldo disponível" value={formatMoney(balance)} />
            {enough ? (
              <Row label="Depois do depósito" value={formatMoney(balance - amount)} strong />
            ) : (
              <Row label="Falta para este quadrado" value={formatMoney(amount - balance)} strong />
            )}
          </dl>
          <p className="text-caption text-muted">
            É uma transferência para a poupança: o dinheiro continua teu e não conta como despesa.
          </p>
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
        </>
      )}
    </BottomSheet>
  )
}

interface DepositDetailsSheetProps {
  challenge: SavingsChallenge
  deposit: SavingsDeposit
  /** Número do quadrado na grelha, ou 0 se já foi removido do desafio. */
  number: number
  accounts: readonly Account[]
  today: LocalDate
  context: ServiceContext
  /** O estorno foi gravado. */
  onReversed: (deposit: SavingsDeposit) => void
  onClose: () => void
}

/** Consultar um depósito e, se estiver activo, estorná-lo (com confirmação). */
export function DepositDetailsSheet({
  challenge,
  deposit,
  number,
  accounts,
  today,
  context,
  onReversed,
  onClose,
}: DepositDetailsSheetProps) {
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const origin = accounts.find((account) => account.id === deposit.sourceAccountId)
  const reversed = deposit.status === 'reversed'

  const reverse = async () => {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      onReversed(await reverseDeposit(deposit.id, {}, context))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível estornar.')
      setSaving(false)
    }
  }

  return (
    <BottomSheet
      title={`${number > 0 ? `Quadrado ${number}` : 'Quadrado removido'} · ${formatMoney(deposit.amount)}`}
      onClose={onClose}
      footer={
        reversed ? (
          <Button variant="text" onClick={onClose}>
            Fechar
          </Button>
        ) : confirming ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="text" onClick={() => setConfirming(false)}>
              Não estornar
            </Button>
            <Button variant="danger" disabled={saving} onClick={() => void reverse()}>
              Sim, estornar
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="text" onClick={onClose}>
              Fechar
            </Button>
            <Button variant="dangerText" onClick={() => setConfirming(true)}>
              Estornar este depósito
            </Button>
          </div>
        )
      }
    >
      <dl className="flex flex-col gap-1 rounded-xl bg-background p-3">
        <Row label="Estado" value={reversed ? 'Estornado' : 'Pago'} />
        <Row label="Data" value={formatDayLabel(deposit.date, today)} />
        <Row label="Conta de origem" value={origin?.name ?? 'Conta removida'} />
      </dl>
      {confirming && !reversed ? (
        <p className="text-sm">
          Devolver {formatMoney(deposit.amount)} de {challenge.name} para{' '}
          {origin?.name ?? 'a conta de origem'}? O depósito fica no histórico como estornado.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </BottomSheet>
  )
}
