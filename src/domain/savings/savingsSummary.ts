import type { Centavos } from '../money'
import type { Account } from '../models/account'
import type { ChallengeCell, SavingsChallenge, SavingsDeposit } from '../models/savings'
import { unallocatedAmount } from './generateCells'

export interface CellState {
  cell: ChallengeCell
  /** Posição na grelha, a partir de 1. */
  number: number
  paid: boolean
  /** O depósito activo deste quadrado, se estiver pago. */
  deposit?: SavingsDeposit
}

export interface ChallengeSummary {
  target: Centavos
  saved: Centavos
  remaining: Centavos
  /** 0 a 100, inteiro (arredondado para baixo: só mostra 100 quando está mesmo concluído). */
  percent: number
  paidCount: number
  pendingCount: number
  totalCount: number
  /** Parte da meta ainda sem quadrado (só no modo B). */
  unallocated: Centavos
  completed: boolean
  cells: CellState[]
}

/** Os depósitos que contam: só os activos. Os estornados ficam apenas no histórico. */
export function activeDeposits(deposits: readonly SavingsDeposit[]): SavingsDeposit[] {
  return deposits.filter((deposit) => deposit.status === 'active')
}

/**
 * Estado de um desafio, calculado só a partir do plano e dos depósitos. Nada disto é guardado:
 * por isso não pode ficar fora de sincronia com o dinheiro.
 */
export function summarizeChallenge(
  challenge: Pick<SavingsChallenge, 'targetAmount' | 'cells'>,
  deposits: readonly SavingsDeposit[],
): ChallengeSummary {
  const active = new Map(activeDeposits(deposits).map((deposit) => [deposit.cellId, deposit]))
  const cells: CellState[] = challenge.cells.map((cell, index) => {
    const deposit = active.get(cell.id)
    return { cell, number: index + 1, paid: deposit !== undefined, ...(deposit ? { deposit } : {}) }
  })
  const saved = cells.reduce((total, state) => total + (state.deposit?.amount ?? 0), 0)
  const target = challenge.targetAmount
  const paidCount = cells.filter((state) => state.paid).length
  const completed = target > 0 && saved >= target
  return {
    target,
    saved,
    remaining: Math.max(0, target - saved),
    percent: completed ? 100 : Math.min(99, Math.floor((saved * 100) / target)),
    paidCount,
    pendingCount: cells.length - paidCount,
    totalCount: cells.length,
    unallocated: unallocatedAmount(
      target,
      challenge.cells.map((cell) => cell.amount),
    ),
    completed,
    cells,
  }
}

/** A conta com mais dinheiro, que é a escolha por defeito para tirar o dinheiro do depósito. */
export function richestAccount(
  sources: readonly Account[],
  balances: ReadonlyMap<string, Centavos>,
): string | null {
  let best: Account | null = null
  for (const account of sources) {
    if (best === null || (balances.get(account.id) ?? 0) > (balances.get(best.id) ?? 0)) {
      best = account
    }
  }
  return best?.id ?? null
}
