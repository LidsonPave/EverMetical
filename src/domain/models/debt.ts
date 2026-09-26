import type { LocalDate } from '../dates'
import type { Centavos } from '../money'

/** `payable` = devo (alguém me emprestou ou comprei fiado); `receivable` = devem-me (emprestei). */
export type DebtDirection = 'payable' | 'receivable'

/** `open` = por pagar/receber; `settled` = paga ou recebida; `archived` = escondida (D23-f). */
export type DebtStatus = 'open' | 'settled' | 'archived'

/**
 * Dívida (D23). Quanto falta é sempre calculado a partir dos movimentos com
 * `source = { module: 'debt', refId: id }` — não se guarda um "valor em falta" (D26).
 */
export interface Debt {
  id: string
  direction: DebtDirection
  personName: string
  /** Valor total combinado, em centavos (D23-d: sem juros; regista-se o total a pagar). */
  originalAmount: Centavos
  dueDate?: LocalDate
  /**
   * Categoria de gasto ligada: em `payable`, a categoria própria "Dívida: <pessoa>" (D23-b);
   * em `receivable`, a categoria partilhada "Dinheiro emprestado" (D23-c).
   */
  categoryId: string
  status: DebtStatus
  note?: string
  createdAt: string
  updatedAt: string
}
