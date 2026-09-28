// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { calculateBudgetMonth, checkBudgetInvariant } from '../budget/calculateBudget'
import { applyDistribution } from './budgetService'
import type { ServiceContext } from './context'
import { loadLedger } from './ledgerService'
import { completeOnboarding } from './onboardingService'

let counter = 0
async function setup() {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-distribuicao-${counter}`),
    now: () => new Date('2026-09-28T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
      categories: [
        { groupName: 'Necessidades', name: 'Alimentação' },
        { groupName: 'Necessidades', name: 'Transporte' },
      ],
      assignments: [{ categoryName: 'Alimentação', amount: 100000 }],
    },
    context,
  )
  const categories = await context.database.categories.toArray()
  const idOf = (name: string) => categories.find((category) => category.name === name)?.id ?? ''
  return { context, idOf }
}

async function budget(context: ServiceContext) {
  const ledger = await loadLedger(context)
  return {
    month: calculateBudgetMonth(ledger.snapshot, '2026-09'),
    invariant: checkBudgetInvariant(ledger.snapshot).holds,
  }
}

describe('gravar a distribuição guiada (DE1)', () => {
  it('grava tudo de uma vez e o invariante D22 continua certo', async () => {
    const { context, idOf } = await setup()
    await applyDistribution(
      {
        month: '2026-09',
        entries: [
          { categoryId: idOf('Alimentação'), amount: 150000 },
          { categoryId: idOf('Transporte'), amount: 50000 },
        ],
      },
      context,
    )
    const { month, invariant } = await budget(context)
    expect(month.readyToAssign).toBe(200000)
    expect(month.categories.find((item) => item.categoryId === idOf('Alimentação'))?.assigned).toBe(
      250000,
    )
    expect(invariant).toBe(true)
  })

  it('mais do que o Por distribuir: recusa e não grava nada (D51)', async () => {
    const { context, idOf } = await setup()
    await expect(
      applyDistribution(
        {
          month: '2026-09',
          entries: [
            { categoryId: idOf('Alimentação'), amount: 300000 },
            { categoryId: idOf('Transporte'), amount: 200000 },
          ],
        },
        context,
      ),
    ).rejects.toThrow('Só tens 4')
    expect((await budget(context)).month.readyToAssign).toBe(400000)
  })

  it('uma categoria inválida desfaz tudo (atómico)', async () => {
    const { context, idOf } = await setup()
    await expect(
      applyDistribution(
        {
          month: '2026-09',
          entries: [
            { categoryId: idOf('Transporte'), amount: 50000 },
            { categoryId: 'nao-existe', amount: 10000 },
          ],
        },
        context,
      ),
    ).rejects.toThrow('Escolhe uma categoria de gasto.')
    expect((await budget(context)).month.readyToAssign).toBe(400000)
  })
})
