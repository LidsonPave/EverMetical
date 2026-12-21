import { describe, expect, it } from 'vitest'
import type { CategoryMonthSummary } from '../../domain/budget/calculateBudget'
import type { Category } from '../../domain/models/category'
import { getEnvelopeProgress } from './envelopeProgress'

const base: Category = {
  id: 'cat',
  groupId: 'group',
  name: 'Alimentação',
  type: 'expense',
  icon: '',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  createdAt: '2026-10-01',
  updatedAt: '2026-10-01',
}
const summary = (carryover: number, assigned: number, activity: number): CategoryMonthSummary => ({
  categoryId: 'cat',
  carryover,
  assigned,
  activity,
  available: carryover + assigned + activity,
})

describe('barras dos envelopes (apresentação, sem mutações financeiras)', () => {
  it('mostra o gasto proporcional ao valor reservado no envelope comum', () => {
    const result = getEnvelopeProgress(base, summary(50000, 200000, -100000))
    expect(result.percentage).toBe(40)
    expect(result.label).toContain('40%')
    expect(result.kind).toBe('spending')
  })
  it('mostra o progresso da poupança total para metas até uma data', () => {
    const result = getEnvelopeProgress(
      { ...base, targetType: 'by_date', targetAmount: 3000000, targetMonth: '2027-02' },
      summary(500000, 100000, 0),
    )
    expect(result.percentage).toBe(20)
    expect(result.label).toContain('Poupado')
  })
  it('mostra o distribuído para metas mensais', () => {
    const result = getEnvelopeProgress(
      { ...base, targetType: 'monthly', targetAmount: 100000 },
      summary(0, 75000, 0),
    )
    expect(result.percentage).toBe(75)
    expect(result.label).toContain('Reservado este mês')
  })
  it('nunca ultrapassa 100% em caso de excesso', () => {
    const result = getEnvelopeProgress(base, summary(0, 50000, -80000))
    expect(result.percentage).toBe(100)
    expect(result.kind).toBe('warning')
  })
  it('não inventa progresso num envelope vazio', () => {
    expect(getEnvelopeProgress(base, summary(0, 0, 0)).percentage).toBe(0)
  })
})
