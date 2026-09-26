// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import type { Transaction, Transfer } from '../models/transaction'
import { activeFilterCount, buildHistory, filterHistory, NO_FILTERS } from './history'

const stamp = '2026-09-01T10:00:00.000Z'

function account(id: string, name: string): Account {
  return {
    id,
    name,
    type: 'cash',
    status: 'active',
    sortOrder: 0,
    createdAt: stamp,
    updatedAt: stamp,
  }
}

function category(id: string, name: string, type: Category['type']): Category {
  return {
    id,
    groupId: type === 'expense' ? 'g' : null,
    name,
    type,
    icon: '',
    status: 'active',
    isSystem: false,
    sortOrder: 0,
    createdAt: stamp,
    updatedAt: stamp,
  }
}

function transaction(
  id: string,
  type: Transaction['type'],
  amount: number,
  date: string,
  extra: Partial<Transaction> = {},
): Transaction {
  return {
    id,
    type,
    amount,
    accountId: 'carteira',
    categoryId: null,
    date,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: stamp,
    ...extra,
  }
}

const accounts = [account('carteira', 'Carteira'), account('mpesa', 'M-Pesa')]
const categories = [
  category('alimentacao', 'Alimentação', 'expense'),
  category('salario', 'Salário', 'income'),
]

describe('lista de movimentos (RF08)', () => {
  it('agrupa por dia, do mais recente para o mais antigo, com nomes legíveis', () => {
    const transfer: Transfer = {
      id: 't1',
      sourceAccountId: 'mpesa',
      destinationAccountId: 'carteira',
      amount: 50000,
      date: '2026-09-25',
      createdAt: '2026-09-25T12:00:00.000Z',
    }
    const history = buildHistory({
      today: '2026-09-26',
      accounts,
      categories,
      transfers: [transfer],
      transactions: [
        transaction('a', 'opening_balance', 200000, '2026-09-20'),
        transaction('b', 'expense', -35000, '2026-09-26', {
          categoryId: 'alimentacao',
          note: 'Mercado',
        }),
        transaction('c', 'income', 800000, '2026-09-25', {
          categoryId: 'salario',
          accountId: 'mpesa',
          createdAt: '2026-09-25T09:00:00.000Z',
        }),
      ],
    })

    expect(history.upcoming).toEqual([])
    expect(history.days.map((day) => day.date)).toEqual(['2026-09-26', '2026-09-25', '2026-09-20'])
    expect(history.days[0]?.entries[0]).toMatchObject({
      title: 'Alimentação',
      detail: 'Carteira',
      note: 'Mercado',
      amount: -35000,
      future: false,
      editable: true,
    })
    expect(history.days[2]?.entries[0]?.editable).toBe(false)
    expect(history.days[1]?.entries.map((entry) => [entry.title, entry.detail])).toEqual([
      ['Transferência', 'M-Pesa → Carteira'],
      ['Salário', 'M-Pesa'],
    ])
    expect(history.days[2]?.entries[0]?.title).toBe('Saldo inicial')
  })

  it('separa os movimentos com data futura, do mais próximo para o mais distante (DN3)', () => {
    const history = buildHistory({
      today: '2026-09-26',
      accounts,
      categories,
      transfers: [],
      transactions: [
        transaction('x', 'expense', -1000, '2026-10-05', { categoryId: 'alimentacao' }),
        transaction('y', 'expense', -2000, '2026-09-27', { categoryId: 'alimentacao' }),
        transaction('z', 'expense', -3000, '2026-09-26', { categoryId: 'alimentacao' }),
      ],
    })

    expect(history.upcoming.map((entry) => entry.id)).toEqual(['y', 'x'])
    expect(history.upcoming.every((entry) => entry.future)).toBe(true)
    expect(history.days).toHaveLength(1)
    expect(history.days[0]?.entries[0]?.id).toBe('z')
  })

  it('não falha com contas ou categorias que já não existem', () => {
    const history = buildHistory({
      today: '2026-09-26',
      accounts: [],
      categories: [],
      transfers: [],
      transactions: [transaction('a', 'expense', -100, '2026-09-26', { categoryId: 'apagada' })],
    })

    expect(history.days[0]?.entries[0]).toMatchObject({
      title: 'Sem categoria',
      detail: 'Conta removida',
    })
  })
})

describe('filtros dos movimentos (RF08)', () => {
  const history = buildHistory({
    today: '2026-09-26',
    accounts,
    categories,
    transfers: [
      {
        id: 't1',
        sourceAccountId: 'mpesa',
        destinationAccountId: 'carteira',
        amount: 50000,
        date: '2026-09-25',
        createdAt: '2026-09-25T12:00:00.000Z',
      },
    ],
    transactions: [
      transaction('e1', 'expense', -35000, '2026-09-26', {
        categoryId: 'alimentacao',
        note: 'Mercado Xipamanine',
      }),
      transaction('e2', 'expense', -1000, '2026-08-10', { categoryId: 'alimentacao' }),
      transaction('i1', 'income', 800000, '2026-09-25', {
        categoryId: 'salario',
        accountId: 'mpesa',
      }),
      transaction('f1', 'expense', -2000, '2026-10-05', { categoryId: 'alimentacao' }),
    ],
  })
  const ids = (filtered: ReturnType<typeof filterHistory>) => [
    ...filtered.upcoming.map((entry) => entry.id),
    ...filtered.days.flatMap((day) => day.entries.map((entry) => entry.id)),
  ]

  it('sem filtros mostra tudo', () => {
    expect(ids(filterHistory(history, NO_FILTERS, '2026-09-26'))).toEqual([
      'f1',
      'e1',
      't1',
      'i1',
      'e2',
    ])
    expect(activeFilterCount(NO_FILTERS)).toBe(0)
  })

  it('filtra por tipo, conta, categoria e período', () => {
    expect(ids(filterHistory(history, { ...NO_FILTERS, kind: 'transfer' }, '2026-09-26'))).toEqual([
      't1',
    ])
    expect(
      ids(filterHistory(history, { ...NO_FILTERS, accountId: 'mpesa' }, '2026-09-26')),
    ).toEqual(['t1', 'i1'])
    expect(
      ids(filterHistory(history, { ...NO_FILTERS, categoryId: 'alimentacao' }, '2026-09-26')),
    ).toEqual(['f1', 'e1', 'e2'])
    expect(
      ids(filterHistory(history, { ...NO_FILTERS, period: 'lastMonth' }, '2026-09-26')),
    ).toEqual(['e2'])
  })

  it('procura sem ligar a maiúsculas nem acentos, também na nota', () => {
    expect(
      ids(filterHistory(history, { ...NO_FILTERS, search: 'xipamanine' }, '2026-09-26')),
    ).toEqual(['e1'])
    expect(ids(filterHistory(history, { ...NO_FILTERS, search: 'SALARIO' }, '2026-09-26'))).toEqual(
      ['i1'],
    )
    expect(activeFilterCount({ ...NO_FILTERS, search: ' x ', kind: 'income' })).toBe(2)
  })
})
