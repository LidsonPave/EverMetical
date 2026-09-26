// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Category } from '../models/category'
import type { Debt } from '../models/debt'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import type { Transaction } from '../models/transaction'
import { buildMonthReport, monthTrend, type ReportInput } from './monthReport'

const stamp = '2026-09-01T10:00:00.000Z'

const category = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  groupId: 'g',
  name,
  type: 'expense',
  icon: '',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
})

let next = 0
const tx = (
  type: Transaction['type'],
  amount: number,
  date: string,
  categoryId: string | null,
  source?: Transaction['source'],
): Transaction => {
  next += 1
  return {
    id: `t${next}`,
    type,
    amount,
    accountId: 'carteira',
    categoryId,
    date,
    ...(source ? { source } : {}),
    createdAt: stamp,
    updatedAt: stamp,
  }
}

const assignment = (categoryId: string, amount: number): MonthlyAssignment => ({
  id: `a-${categoryId}`,
  categoryId,
  month: '2026-09',
  amount,
  createdAt: stamp,
  updatedAt: stamp,
})

const debt = (id: string, direction: Debt['direction']): Debt => ({
  id,
  direction,
  personName: id,
  originalAmount: 100000,
  categoryId: 'divida',
  status: 'open',
  createdAt: stamp,
  updatedAt: stamp,
})

function input(): ReportInput {
  return {
    snapshot: {
      today: '2026-09-26',
      transfers: [],
      assignments: [assignment('comida', 150000), assignment('renda', 100000)],
      transactions: [
        tx('opening_balance', 500000, '2026-08-01', null),
        tx('income', 300000, '2026-08-25', 'salario'),
        tx('expense', -80000, '2026-08-10', 'comida'),
        tx('income', 400000, '2026-09-25', 'salario'),
        tx('income', 50000, '2026-09-12', 'biscates'),
        tx('expense', -200000, '2026-09-05', 'comida'),
        tx('expense', 20000, '2026-09-06', 'comida'),
        tx('expense', -60000, '2026-09-07', 'transporte'),
        tx('adjustment', -5000, '2026-09-08', null),
        tx('expense', -30000, '2026-09-09', 'xitique', { module: 'xitique', refId: 'x', round: 1 }),
        tx('xitique_payout', 90000, '2026-09-10', null, {
          module: 'xitique',
          refId: 'x',
          round: 2,
        }),
        tx('debt_in', 100000, '2026-09-11', null, { module: 'debt', refId: 'tio' }),
        tx('expense', -40000, '2026-09-12', 'divida', { module: 'debt', refId: 'tio' }),
        tx('expense', -25000, '2026-09-13', 'emprestado', { module: 'debt', refId: 'ana' }),
        tx('debt_in', 10000, '2026-09-14', null, { module: 'debt', refId: 'ana' }),
        tx('expense', -99000, '2026-09-30', 'comida'),
      ],
    },
    categories: [
      category('comida', 'Alimentação'),
      category('transporte', 'Transporte'),
      category('renda', 'Renda', { targetType: 'monthly', targetAmount: 100000 }),
      category('poupanca', 'Poupança', { targetType: 'monthly', targetAmount: 50000 }),
      category('salario', 'Salário', { type: 'income', groupId: null }),
      category('biscates', 'Biscates', { type: 'income', groupId: null }),
    ],
    debts: [debt('tio', 'payable'), debt('ana', 'receivable')],
  }
}

describe('relatório do mês (RF17, D57)', () => {
  it('Entrou são só receitas; Saiu é só consumo (sem Xitique, dívidas, ajustes nem futuros)', () => {
    const report = buildMonthReport(input(), '2026-09')

    expect(report.income).toBe(450000)
    expect(report.spent).toBe(240000)
    expect(report.balance).toBe(210000)
    expect(report.previous).toEqual({ month: '2026-08', income: 300000, spent: 80000 })
    expect(report.hasActivity).toBe(true)
  })

  it('onde gastaste e de onde veio, do maior para o menor, com a parte de cada um', () => {
    const report = buildMonthReport(input(), '2026-09')

    expect(report.spending).toEqual([
      { categoryId: 'comida', name: 'Alimentação', amount: 180000, share: 0.75 },
      { categoryId: 'transporte', name: 'Transporte', amount: 60000, share: 0.25 },
    ])
    expect(report.incomeSources.map((line) => [line.name, line.amount])).toEqual([
      ['Salário', 400000],
      ['Biscates', 50000],
    ])
  })

  it('Xitique e dívidas ficam em secções próprias', () => {
    const report = buildMonthReport(input(), '2026-09')

    expect(report.xitique).toEqual({ paid: 30000, received: 90000 })
    expect(report.debts).toEqual({ paid: 40000, lent: 25000, borrowed: 100000, returned: 10000 })
  })

  it('orçamento: distribuído, categorias com gasto a mais e metas cumpridas', () => {
    const report = buildMonthReport(input(), '2026-09')

    expect(report.budget.assigned).toBe(250000)
    expect(report.budget.overspent).toEqual([
      { categoryId: 'transporte', name: 'Transporte', amount: 60000 },
      { categoryId: 'comida', name: 'Alimentação', amount: 30000 },
    ])
    expect(report.budget.goalsMet).toBe(1)
    expect(report.budget.goalsTotal).toBe(2)
  })

  it('últimos 6 meses, do mais antigo para o mais recente', () => {
    const trend = monthTrend(input(), '2026-09')

    expect(trend.map((item) => item.month)).toEqual([
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
    ])
    expect(trend[4]).toEqual({ month: '2026-08', income: 300000, spent: 80000 })
    expect(buildMonthReport(input(), '2026-05').hasActivity).toBe(false)
  })
})
