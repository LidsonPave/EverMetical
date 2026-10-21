import type { Category } from '../../domain/models/category'
import type { CategoryMonthSummary } from '../../domain/budget/calculateBudget'
import { targetProgress } from '../../domain/budget/categoryState'

/** Metas mensais renovam-se; objectivos de poupança têm conclusão persistente. */
export type GoalStage = 'pending' | 'achieved' | 'realized' | 'monthly'

export function goalStage(category: Category, summary: CategoryMonthSummary): GoalStage {
  if (category.targetType === 'monthly') return 'monthly'
  if (category.goalRealizedAt) return 'realized'
  return targetProgress(category, summary)?.complete ? 'achieved' : 'pending'
}
