import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import {
  archiveCategory,
  setCategoryTarget,
  setGoalRealized,
} from '../../domain/services/categoryService'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { recordExpense } from '../../domain/services/transactionService'
import { BudgetsScreen } from './BudgetsScreen'

let count = 0
async function setup(): Promise<ServiceContext> {
  const context: ServiceContext = {
    database: createDatabase(`evermetical-goal-completed-${++count}`),
    now: () => new Date('2026-10-20T12:00:00'),
    createId: (() => {
      let i = 0
      return () => `goal-id-${++i}`
    })(),
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 200000 }],
      categories: [
        { groupName: 'Economias', name: 'Telefone' },
        { groupName: 'Necessidades', name: 'Compras' },
      ],
      assignments: [{ categoryName: 'Telefone', amount: 100000 }],
    },
    context,
  )
  const goal = (await context.database.categories.toArray()).find((c) => c.name === 'Telefone')!
  await setCategoryTarget(goal.id, { type: 'by_date', amount: 100000, month: '2026-12' }, context)
  return context
}

describe('conclusão de objectivos sem movimentar dinheiro', () => {
  it('separa atingidas de por concluir e não incentiva a reservar mais', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Metas' }))
    const achieved = within(screen.getByRole('region', { name: 'Atingidas' }))
    expect(await achieved.findByRole('button', { name: /^Telefone, 100%/ })).toBeInTheDocument()
    expect(achieved.queryByRole('button', { name: 'Reservar dinheiro' })).not.toBeInTheDocument()
    fireEvent.click(achieved.getByRole('button', { name: /^Telefone, 100%/ }))
    expect(achieved.getByRole('button', { name: 'Já realizei este objectivo' })).toBeInTheDocument()
    fireEvent.click(achieved.getByRole('button', { name: 'Já realizei este objectivo' }))
    fireEvent.click(achieved.getByRole('button', { name: 'Confirmar objectivo realizado' }))
    await waitFor(() => {
      const completed = within(screen.getByRole('region', { name: 'Realizadas' }))
      expect(
        completed.getByRole('button', { name: 'Telefone, objectivo realizado' }),
      ).toBeInTheDocument()
    })
    expect(
      (await context.database.categories.toArray()).find((c) => c.name === 'Telefone')
        ?.goalRealizedAt,
    ).toBeTruthy()
  })

  it('guarda a realização e mantém histórico mesmo após a despesa', async () => {
    const context = await setup()
    const goal = (await context.database.categories.toArray()).find((c) => c.name === 'Telefone')!
    const before = calculateBudgetMonth(
      {
        today: '2026-10-20',
        transactions: await context.database.transactions.toArray(),
        transfers: [],
        assignments: await context.database.monthlyAssignments.toArray(),
      },
      '2026-10',
    )
    const entriesBefore = await context.database.monthlyAssignments.toArray()
    await setGoalRealized(goal.id, true, context)
    expect((await context.database.categories.get(goal.id))?.goalRealizedAt).toBeTruthy()
    expect(await context.database.monthlyAssignments.toArray()).toEqual(entriesBefore)
    const after = calculateBudgetMonth(
      {
        today: '2026-10-20',
        transactions: await context.database.transactions.toArray(),
        transfers: [],
        assignments: await context.database.monthlyAssignments.toArray(),
      },
      '2026-10',
    )
    expect(after).toEqual(before)

    const wallet = (await context.database.accounts.toArray()).find((a) => a.name === 'Carteira')!
    await recordExpense(
      { accountId: wallet.id, categoryId: goal.id, amount: 100000, date: '2026-10-20' },
      context,
    )
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Metas' }))
    const done = within(screen.getByRole('region', { name: 'Realizadas' }))
    expect(
      await done.findByRole('button', { name: 'Telefone, objectivo realizado' }),
    ).toBeInTheDocument()
    const marked = await context.database.categories.get(goal.id)
    expect(marked?.goalRealizedAt).toBeTruthy()
    expect(
      (await context.database.transactions.toArray()).some((t) => t.categoryId === goal.id),
    ).toBe(true)
    await archiveCategory(goal.id, context)
    expect((await context.database.categories.get(goal.id))?.status).toBe('archived')
  })

  it('não deixa marcar metas incompletas e repõe o estado ao editar a meta', async () => {
    const context = await setup()
    const goal = (await context.database.categories.toArray()).find((c) => c.name === 'Telefone')!
    await setCategoryTarget(goal.id, { type: 'by_date', amount: 150000, month: '2026-12' }, context)
    await expect(setGoalRealized(goal.id, true, context)).rejects.toThrow('Primeiro junta')
    await setCategoryTarget(goal.id, { type: 'by_date', amount: 100000, month: '2026-12' }, context)
    await setGoalRealized(goal.id, true, context)
    await setCategoryTarget(goal.id, { type: 'by_date', amount: 180000, month: '2026-12' }, context)
    await waitFor(async () =>
      expect((await context.database.categories.get(goal.id))?.goalRealizedAt).toBeUndefined(),
    )
  })
})
