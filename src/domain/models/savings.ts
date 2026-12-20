import type { LocalDate } from '../dates'
import type { Centavos } from '../money'

/**
 * Desafios de Poupança.
 *
 * O desafio guarda só o plano (os quadrados). O dinheiro nunca é guardado aqui: cada depósito é
 * uma transferência normal da carteira para a conta de poupança, e o saldo continua a ser
 * calculado a partir dos movimentos. Não há uma segunda fonte de verdade.
 */

/** A: progressivo (1, 2, 3… MT) · B: valores à escolha · C: valor fixo por quadrado. */
export type ChallengeMode = 'progressive' | 'custom' | 'fixed'

/** "Concluído" é calculado (poupado = meta); só o arquivo é um estado guardado. */
export type ChallengeStatus = 'active' | 'archived'

export interface ChallengeCell {
  id: string
  /** Valor do quadrado, em centavos. */
  amount: Centavos
  /** Índice da cor na paleta. Guardado, para a cor não mudar ao reabrir a app. */
  color: number
}

export interface SavingsChallenge {
  id: string
  name: string
  description?: string
  /** Meta, em centavos. */
  targetAmount: Centavos
  mode: ChallengeMode
  /** Só no modo C: o valor fixo escolhido, em centavos. */
  fixedAmount?: Centavos
  startDate: LocalDate
  expectedEndDate?: LocalDate
  /** Conta onde a poupança fica guardada. */
  savingsAccountId: string
  /** Os quadrados, pela ordem em que aparecem na grelha. */
  cells: ChallengeCell[]
  status: ChallengeStatus
  createdAt: string
  updatedAt: string
}

/** `active` = o dinheiro está na poupança; `reversed` = estornado (o registo fica no histórico). */
export type DepositStatus = 'active' | 'reversed'

export interface SavingsDeposit {
  id: string
  challengeId: string
  cellId: string
  /** Centavos, sempre positivo. */
  amount: Centavos
  sourceAccountId: string
  /** Transferência carteira → poupança. */
  transferId: string
  /** Transferência poupança → carteira, quando estornado. */
  reversalTransferId?: string
  date: LocalDate
  status: DepositStatus
  /**
   * Igual a `cellId` enquanto o depósito está activo e ausente depois do estorno. Tem um índice
   * único: o próprio IndexedDB impede dois depósitos activos no mesmo quadrado.
   */
  activeCellId?: string
  reversedAt?: string
  createdAt: string
  updatedAt: string
}
