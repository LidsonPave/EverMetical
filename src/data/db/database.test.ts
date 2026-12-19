import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createDefaultSettings } from '../../domain/models/settings'
import type { MonthlyAssignment } from '../../domain/models/monthlyAssignment'
import type { Transaction } from '../../domain/models/transaction'
import { createDatabase } from './database'

let counter = 0
function uniqueName(): string {
  counter += 1
  return `evermetical-schema-teste-${counter}`
}

const now = '2026-09-26T10:00:00.000Z'

function assignment(id: string, categoryId: string, month: string): MonthlyAssignment {
  return { id, categoryId, month, amount: 250000, createdAt: now, updatedAt: now }
}

function expense(id: string, categoryId: string, date: string): Transaction {
  return {
    id,
    type: 'expense',
    amount: -50000,
    accountId: 'conta-carteira',
    categoryId,
    date,
    createdAt: now,
    updatedAt: now,
  }
}

describe('schema da base de dados', () => {
  it('migra da versão 1 para a actual sem perder as configurações', async () => {
    const name = uniqueName()
    const legacy = new Dexie(name)
    legacy.version(1).stores({ settings: 'id' })
    await legacy.open()
    await legacy.table('settings').put(createDefaultSettings())
    legacy.close()

    const database = createDatabase(name)
    await database.open()

    expect(database.verno).toBe(8)
    expect(await database.settings.get('app')).toEqual(createDefaultSettings())
    database.close()
  })

  it('o tema "light" de antes da D25 passa a Automático', async () => {
    const name = uniqueName()
    const legacy = new Dexie(name)
    legacy.version(1).stores({ settings: 'id' })
    await legacy.open()
    await legacy.table('settings').put({ ...createDefaultSettings(), theme: 'light' })
    legacy.close()

    const database = createDatabase(name)
    await database.open()

    expect((await database.settings.get('app'))?.theme).toBe('system')
    database.close()
  })

  it('tem as tabelas do modelo de orçamento (D22) e das dívidas (D23)', async () => {
    const database = createDatabase(uniqueName())
    await database.open()

    expect(database.tables.map((table) => table.name).sort()).toEqual([
      'accounts',
      'categories',
      'categoryGroups',
      'debts',
      'monthlyAssignments',
      'savingsChallenges',
      'savingsDeposits',
      'settings',
      'smsRules',
      'transactions',
      'transfers',
      'xitiqueGroups',
    ])
    database.close()
  })

  it('só permite uma distribuição por categoria e mês', async () => {
    const database = createDatabase(uniqueName())

    await database.monthlyAssignments.add(assignment('a1', 'alimentacao', '2026-09'))
    await database.monthlyAssignments.add(assignment('a2', 'alimentacao', '2026-10'))
    await expect(
      database.monthlyAssignments.add(assignment('a3', 'alimentacao', '2026-09')),
    ).rejects.toThrow()
    expect(await database.monthlyAssignments.count()).toBe(2)
    database.close()
  })

  it('consulta os gastos de uma categoria num mês pelo índice [categoryId+date]', async () => {
    const database = createDatabase(uniqueName())
    await database.transactions.bulkAdd([
      expense('t1', 'alimentacao', '2026-08-31'),
      expense('t2', 'alimentacao', '2026-09-01'),
      expense('t3', 'alimentacao', '2026-09-30'),
      expense('t4', 'transporte', '2026-09-15'),
      expense('t5', 'alimentacao', '2026-10-01'),
    ])

    const september = await database.transactions
      .where('[categoryId+date]')
      .between(['alimentacao', '2026-09-01'], ['alimentacao', '2026-09-31'])
      .toArray()

    expect(september.map((transaction) => transaction.id).sort()).toEqual(['t2', 't3'])
    database.close()
  })
})
