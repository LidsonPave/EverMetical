import { describe, expect, it } from 'vitest'
import type { Category } from '../../domain/models/category'
import type { CategoryMonthSummary } from '../../domain/budget/calculateBudget'
import { goalStage } from './goalStage'
import { getEnvelopeProgress } from './envelopeProgress'
import { monthlyTargetAmount } from '../../domain/budget/categoryState'

const category: Category = {
  id: 'goal',
  groupId: 'g',
  name: 'Telefone',
  type: 'expense',
  icon: 'smartphone',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  targetType: 'by_date',
  targetAmount: 100000,
  targetMonth: '2026-11',
  createdAt: '2026-10-19',
  updatedAt: '2026-10-19',
}
const summary: CategoryMonthSummary = {
  categoryId: 'goal',
  carryover: 0,
  assigned: 0,
  activity: 0,
  available: 0,
}

describe('metas por concluir, atingidas e realizadas', () => {
  it('separa a meta ainda incompleta da que já tem dinheiro suficiente', () => {
    expect(goalStage(category, summary)).toBe('pending')
    expect(goalStage(category, { ...summary, available: 100000 })).toBe('achieved')
  })
  it('reconhece uma realização persistente mesmo após gastar o dinheiro', () => {
    const realized = { ...category, goalRealizedAt: '2026-10-20T10:00:00Z' }
    expect(goalStage(realized, summary)).toBe('realized')
    expect(getEnvelopeProgress(realized, summary).label).toContain('Objectivo realizado')
    expect(monthlyTargetAmount(realized, summary, '2026-10')).toBeNull()
  })
  it('uma meta mensal continua mensal, mesmo quando cumprida', () => {
    expect(
      goalStage(
        { ...category, targetType: 'monthly', targetMonth: undefined },
        { ...summary, assigned: 100000 },
      ),
    ).toBe('monthly')
  })
})
