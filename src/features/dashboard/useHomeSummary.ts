import { useEffect, useState } from 'react'
import { calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { monthOf } from '../../domain/dates'
import type { Centavos } from '../../domain/money'
import { loadBudgetSnapshot } from '../../domain/services/budgetService'
import { defaultContext, type ServiceContext } from '../../domain/services/context'

export interface HomeSummary {
  readyToAssign: Centavos
  hasExpense: boolean
}

/** Números do Início: Por distribuir do mês actual e se já existe alguma despesa. */
export function useHomeSummary(context: ServiceContext = defaultContext): HomeSummary | null {
  const [summary, setSummary] = useState<HomeSummary | null>(null)

  useEffect(() => {
    let active = true
    void loadBudgetSnapshot(context).then(
      (snapshot) => {
        if (!active) return
        const budget = calculateBudgetMonth(snapshot, monthOf(snapshot.today))
        setSummary({
          readyToAssign: budget.readyToAssign,
          hasExpense: snapshot.transactions.some((transaction) => transaction.type === 'expense'),
        })
      },
      () => {
        if (active) setSummary(null)
      },
    )
    return () => {
      active = false
    }
  }, [context])

  return summary
}
