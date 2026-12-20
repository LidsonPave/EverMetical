import { formatDayLabel, type LocalDate } from '../../domain/dates'
import { formatMoney } from '../../domain/money'
import type { Account } from '../../domain/models/account'
import type { SavingsChallenge, SavingsDeposit } from '../../domain/models/savings'

interface DepositListProps {
  challenge: SavingsChallenge
  deposits: readonly SavingsDeposit[]
  accounts: readonly Account[]
  today: LocalDate
  /** Tocar numa linha abre o depósito (consulta e estorno). */
  onSelect: (deposit: SavingsDeposit) => void
}

/** Depósitos, do mais recente para o mais antigo. Dois depósitos no mesmo instante mantêm a ordem. */
export function sortDeposits(deposits: readonly SavingsDeposit[]): SavingsDeposit[] {
  return [...deposits].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Lista compacta: quadrado, valor, data e conta de origem numa linha de toque. */
export function DepositList({ challenge, deposits, accounts, today, onSelect }: DepositListProps) {
  return (
    <ul className="flex flex-col gap-1.5">
      {deposits.map((deposit) => {
        const number = challenge.cells.findIndex((cell) => cell.id === deposit.cellId) + 1
        const reversed = deposit.status === 'reversed'
        const origin = accounts.find((account) => account.id === deposit.sourceAccountId)
        return (
          <li key={deposit.id}>
            <button
              type="button"
              onClick={() => onSelect(deposit)}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-border bg-surface px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="min-w-0 grow">
                <span
                  className={`block font-semibold ${reversed ? 'text-muted line-through' : ''}`}
                >
                  {number > 0 ? `Quadrado ${number}` : 'Quadrado removido'}
                </span>
                <span className="block truncate text-caption text-muted">
                  {formatDayLabel(deposit.date, today)} · {origin?.name ?? 'conta removida'}
                  {reversed ? ' · estornado' : ''}
                </span>
              </span>
              <span
                className={`shrink-0 font-bold tabular-nums ${reversed ? 'text-muted line-through' : ''}`}
              >
                {formatMoney(deposit.amount)}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
