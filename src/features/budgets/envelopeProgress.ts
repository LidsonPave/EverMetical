import type { CategoryMonthSummary } from '../../domain/budget/calculateBudget'
import { targetProgress } from '../../domain/budget/categoryState'
import type { Category } from '../../domain/models/category'
import { formatMoney } from '../../domain/money'

/**
 * Apresentação da barra de progresso dos envelopes. Não altera valores financeiros.
 * Meta mensal -> dinheiro distribuído neste mês.
 * Meta até uma data -> saldo poupado acumulado.
 * Envelope sem meta -> gasto líquido vs. dinheiro reservado neste mês (inclui transitado).
 */
export interface EnvelopeProgressView {
  percentage: number
  label: string
  kind: 'saving' | 'spending' | 'warning' | 'empty'
}

export function getEnvelopeProgress(
  category: Category,
  summary: CategoryMonthSummary,
): EnvelopeProgressView {
  if (category.targetType === 'by_date' && category.goalRealizedAt) {
    return {
      percentage: 100,
      label: 'Objectivo realizado · o saldo continua no envelope',
      kind: 'saving',
    }
  }
  const goal = targetProgress(category, summary)
  if (goal) {
    const pct = Math.max(0, Math.min(Math.round(goal.ratio * 100), 100))
    if (category.targetType === 'by_date') {
      return {
        percentage: pct,
        label: `Poupado: ${formatMoney(goal.saved)} de ${formatMoney(goal.goal)} · ${pct}%`,
        kind: goal.complete ? 'saving' : 'warning',
      }
    }
    return {
      percentage: pct,
      label: `Reservado este mês: ${formatMoney(goal.saved)} de ${formatMoney(goal.goal)} · ${pct}%`,
      kind: goal.complete ? 'saving' : 'warning',
    }
  }

  const reserved = Math.max(summary.carryover + summary.assigned, 0)
  const spent = Math.max(-summary.activity, 0)
  if (reserved === 0 && spent === 0) {
    return { percentage: 0, label: 'Ainda sem dinheiro reservado', kind: 'empty' }
  }
  if (reserved === 0) {
    return {
      percentage: 100,
      label: `Gasto: ${formatMoney(spent)} sem reserva`,
      kind: 'warning',
    }
  }
  const pct = Math.min(100, Math.round((spent / reserved) * 100))
  return {
    percentage: pct,
    label: `Gasto: ${formatMoney(spent)} de ${formatMoney(reserved)} · ${pct}%`,
    kind: spent > reserved || summary.available < 0 ? 'warning' : 'spending',
  }
}
