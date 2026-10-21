// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../../domain/models/account'
import type { Category, CategoryGroup } from '../../domain/models/category'
import type { Transaction } from '../../domain/models/transaction'
import type { XitiqueGroup } from '../../domain/models/xitique'
import type { Ledger } from '../../domain/services/ledgerService'
import { buildHomeData } from './homeData'

const stamp = '2026-09-01T10:00:00.000Z'

const account = (id: string, name: string): Account => ({
  id,
  name,
  type: 'cash',
  status: 'active',
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})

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

const group: CategoryGroup = {
  id: 'g',
  name: 'Necessidades',
  icon: '',
  sortOrder: 0,
  isSystem: false,
  status: 'active',
  createdAt: stamp,
  updatedAt: stamp,
}

const tx = (
  id: string,
  type: Transaction['type'],
  amount: number,
  accountId: string,
  date: string,
  categoryId: string | null = null,
): Transaction => ({
  id,
  type,
  amount,
  accountId,
  categoryId,
  date,
  createdAt: `${date}T08:00:00.000Z`,
  updatedAt: stamp,
})

function ledger(): Ledger {
  return {
    snapshot: {
      today: '2026-09-26',
      transactions: [
        tx('o1', 'opening_balance', 500000, 'carteira', '2026-09-01'),
        tx('o2', 'opening_balance', 10000, 'mpesa', '2026-09-01'),
        tx('e1', 'expense', -200000, 'carteira', '2026-09-20', 'alimentacao'),
        tx('e2', 'expense', -30000, 'mpesa', '2026-09-25', 'transporte'),
        tx('e3', 'expense', -1000, 'carteira', '2026-10-05', 'transporte'),
      ],
      transfers: [],
      assignments: [
        {
          id: 'a1',
          categoryId: 'alimentacao',
          month: '2026-09',
          amount: 180000,
          createdAt: stamp,
          updatedAt: stamp,
        },
        {
          id: 'a2',
          categoryId: 'transporte',
          month: '2026-09',
          amount: 30000,
          createdAt: stamp,
          updatedAt: stamp,
        },
      ],
    },
    accounts: [account('carteira', 'Carteira'), account('mpesa', 'M-Pesa')],
    groups: [group],
    debts: [],
    xitiqueGroups: [],
    categories: [
      category('alimentacao', 'Alimentação'),
      category('transporte', 'Transporte'),
      category('renda', 'Renda', { targetType: 'monthly', targetAmount: 150000 }),
    ],
  }
}

describe('Início (D49, RF14)', () => {
  it('junta o total, os avisos e os últimos movimentos', () => {
    const home = buildHomeData(ledger())

    expect(home.total).toBe(280000)
    expect(home.readyToAssign).toBe(300000)
    expect(home.spentThisMonth).toBe(230000)
    expect(home.incomeThisMonth).toBe(0)
    expect(home.hasExpense).toBe(true)
    expect(home.alerts).toEqual([
      { kind: 'overspent', categoryName: 'Alimentação', amount: 20000 },
      { kind: 'negativeAccount', accountName: 'M-Pesa', amount: 20000 },
      { kind: 'goals', count: 1, amount: 150000 },
    ])
    expect(home.recent.map((entry) => entry.id)).toEqual(['e2', 'e1'])
  })

  it('sem nada fora do sítio, não há avisos', () => {
    const data = ledger()
    data.snapshot = { ...data.snapshot, transactions: data.snapshot.transactions.slice(0, 1) }
    data.categories = data.categories.slice(0, 2)

    expect(buildHomeData(data).alerts).toEqual([])
  })
})

describe('avisos de dívidas no Início (D23)', () => {
  it('avisa das dívidas a vencer em até 3 dias e das atrasadas', () => {
    const data = ledger()
    data.snapshot = { ...data.snapshot, transactions: data.snapshot.transactions.slice(0, 1) }
    data.categories = data.categories.slice(0, 2)
    const debt = (id: string, direction: 'payable' | 'receivable', dueDate: string) => ({
      id,
      direction,
      personName: id,
      originalAmount: 100000,
      dueDate,
      categoryId: 'x',
      status: 'open' as const,
      createdAt: stamp,
      updatedAt: stamp,
    })
    data.debts = [
      debt('Tio', 'payable', '2026-09-28'),
      debt('Ana', 'receivable', '2026-09-20'),
      debt('Longe', 'payable', '2026-12-01'),
    ]

    expect(buildHomeData(data).alerts).toEqual([
      { kind: 'debt', direction: 'receivable', personName: 'Ana', amount: 100000, daysToDue: -6 },
      { kind: 'debt', direction: 'payable', personName: 'Tio', amount: 100000, daysToDue: 2 },
    ])
  })
})

describe('avisos do Xitique no Início (D24)', () => {
  it('avisa das quotas atrasadas ou a vencer e da minha vez', () => {
    const data = ledger()
    data.snapshot = { ...data.snapshot, transactions: data.snapshot.transactions.slice(0, 1) }
    data.categories = data.categories.slice(0, 2)
    const group = (
      id: string,
      frequency: 'weekly' | 'monthly',
      startDate: string,
      myTurn: number,
    ): XitiqueGroup => ({
      id,
      name: id,
      contributionAmount: 50000,
      frequency,
      memberCount: 4,
      startDate,
      myTurn,
      categoryId: 'x',
      status: 'active',
      createdAt: stamp,
      updatedAt: stamp,
    })
    data.xitiqueGroups = [
      group('Colegas', 'monthly', '2026-08-20', 4),
      group('Família', 'weekly', '2026-09-28', 1),
    ]

    expect(buildHomeData(data).alerts).toEqual([
      { kind: 'xitique', groupName: 'Colegas', count: 2, amount: 100000, daysToDue: -37 },
      { kind: 'xitique', groupName: 'Família', count: 1, amount: 50000, daysToDue: 2 },
      { kind: 'xitiqueTurn', groupName: 'Família', amount: 200000, daysAway: 2 },
    ])
  })
})
