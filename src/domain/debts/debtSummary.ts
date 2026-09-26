import { daysBetween, isFutureDate, type LocalDate } from '../dates'
import type { Centavos } from '../money'
import type { Debt } from '../models/debt'
import type { Transaction } from '../models/transaction'

export interface DebtSummary {
  debt: Debt
  /** Quanto já foi pago (devo) ou devolvido (devem-me). */
  settled: Centavos
  /** Quanto falta; nunca negativo. */
  remaining: Centavos
  /** De 0 a 1, para a barra. */
  ratio: number
  /** Dias até à data combinada (negativo = já passou); `null` sem data. */
  daysToDue: number | null
  /** Passou a data e ainda falta dinheiro. */
  overdue: boolean
}

/**
 * Resumo de uma dívida (D23), calculado a partir dos movimentos com `source` da dívida:
 * - devo: pagamentos = despesas ligadas (a entrada do empréstimo não conta como pagamento);
 * - devem-me: devoluções = entradas `debt_in` ligadas (o empréstimo inicial não conta).
 * Movimentos com data futura só contam quando a data chegar.
 */
export function summarizeDebt(
  debt: Debt,
  transactions: readonly Transaction[],
  today: LocalDate,
): DebtSummary {
  const settledType = debt.direction === 'payable' ? 'expense' : 'debt_in'
  const settled = transactions
    .filter(
      (transaction) =>
        transaction.source?.module === 'debt' &&
        transaction.source.refId === debt.id &&
        transaction.type === settledType &&
        !isFutureDate(transaction.date, today),
    )
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0)
  const remaining = Math.max(debt.originalAmount - settled, 0)
  const daysToDue = debt.dueDate ? daysBetween(today, debt.dueDate) : null
  return {
    debt,
    settled,
    remaining,
    ratio: debt.originalAmount > 0 ? Math.min(settled / debt.originalAmount, 1) : 1,
    daysToDue,
    overdue: daysToDue !== null && daysToDue < 0 && remaining > 0,
  }
}
