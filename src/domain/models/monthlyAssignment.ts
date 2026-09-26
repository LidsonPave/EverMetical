import type { Month } from '../dates'
import type { Centavos } from '../money'

/** Distribuição: quanto foi posto numa categoria num mês. Pode ser negativo ("Retirar"). Único por categoria e mês. */
export interface MonthlyAssignment {
  id: string
  categoryId: string
  month: Month
  amount: Centavos
  createdAt: string
  updatedAt: string
}
