// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Debt } from '../models/debt'
import type { Transaction } from '../models/transaction'
import { summarizeDebt } from './debtSummary'

const stamp = '2026-09-01T10:00:00.000Z'

const debt = (direction: Debt['direction'], extra: Partial<Debt> = {}): Debt => ({
  id: 'd1',
  direction,
  personName: 'Tio João',
  originalAmount: 500000,
  categoryId: 'c1',
  status: 'open',
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
})

const tx = (id: string, type: Transaction['type'], amount: number, date: string): Transaction => ({
  id,
  type,
  amount,
  accountId: 'a',
  categoryId: type === 'expense' ? 'c1' : null,
  date,
  source: { module: 'debt', refId: 'd1' },
  createdAt: stamp,
  updatedAt: stamp,
})

describe('resumo de uma dívida (D23)', () => {
  it('devo: só os pagamentos contam, não a entrada do empréstimo', () => {
    const summary = summarizeDebt(
      debt('payable', { dueDate: '2026-12-31' }),
      [
        tx('in', 'debt_in', 500000, '2026-09-01'),
        tx('p1', 'expense', -150000, '2026-09-20'),
        tx('p2', 'expense', -50000, '2026-09-26'),
        tx('futuro', 'expense', -100000, '2026-10-10'),
      ],
      '2026-09-26',
    )
    expect(summary).toMatchObject({
      settled: 200000,
      remaining: 300000,
      ratio: 0.4,
      overdue: false,
    })
    expect(summary.daysToDue).toBe(96)
  })

  it('devem-me: só as devoluções contam, não o empréstimo que fiz', () => {
    const summary = summarizeDebt(
      debt('receivable', { dueDate: '2026-09-20' }),
      [tx('out', 'expense', -500000, '2026-09-01'), tx('r1', 'debt_in', 100000, '2026-09-10')],
      '2026-09-26',
    )
    expect(summary).toMatchObject({ settled: 100000, remaining: 400000, overdue: true })
    expect(summary.daysToDue).toBe(-6)
  })

  it('ignora movimentos de outras dívidas e nunca fica negativa', () => {
    const other: Transaction = {
      ...tx('x', 'expense', -999, '2026-09-10'),
      source: { module: 'debt', refId: 'd2' },
    }
    const summary = summarizeDebt(
      debt('payable'),
      [other, tx('p', 'expense', -600000, '2026-09-10')],
      '2026-09-26',
    )
    expect(summary).toMatchObject({ settled: 600000, remaining: 0, ratio: 1, daysToDue: null })
  })
})
