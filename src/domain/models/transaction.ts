import type { LocalDate } from '../dates'
import type { Centavos } from '../money'

/**
 * Tipos de movimento (D22 §7). Transferências entre contas são uma entidade à parte.
 * `debt_in` (D23-a): dinheiro emprestado que recebo ou que me devolvem — entra na conta e no
 * Por distribuir, mas não é receita.
 */
export type TransactionType =
  'income' | 'expense' | 'opening_balance' | 'adjustment' | 'xitique_payout' | 'debt_in'

export interface TransactionSource {
  module: 'debt' | 'xitique'
  refId: string
  /** Xitique: a volta a que a quota ou o recebimento pertence (1 = primeira). */
  round?: number
}

/**
 * Movimento criado a partir de um SMS colado (D59). Nunca guarda o texto do SMS: só o operador e
 * o hash SHA-256 da referência da transacção, para não registar o mesmo SMS duas vezes.
 */
export interface ImportedFrom {
  via: 'sms'
  provider: string
  refHash?: string
}

export interface Transaction {
  id: string
  type: TransactionType
  /** Centavos com sinal: entradas positivas, saídas negativas. */
  amount: Centavos
  accountId: string
  /** Obrigatório em `income` e `expense`; `null` nos restantes tipos. */
  categoryId: string | null
  date: LocalDate
  note?: string
  /** Movimentos criados por Dívidas ou Xitique só se editam nesses módulos. */
  source?: TransactionSource
  imported?: ImportedFrom
  createdAt: string
  updatedAt: string
}

export interface Transfer {
  id: string
  sourceAccountId: string
  destinationAccountId: string
  /** Centavos, sempre positivo. */
  amount: Centavos
  date: LocalDate
  note?: string
  imported?: ImportedFrom
  createdAt: string
}
