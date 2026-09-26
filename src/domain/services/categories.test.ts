// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { Centavos } from '../money'
import { createAccount } from './accountService'
import { changeAssigned, getBudgetMonth } from './budgetService'
import { calculateCategoryState } from '../budget/categoryState'
import {
  archiveCategory,
  createCategory,
  createCategoryGroup,
  createGroupWithCategory,
  renameCategory,
  setCategoryTarget,
} from './categoryService'
import type { ServiceContext } from './context'
import { recordExpense } from './transactionService'

const mt = (value: number): Centavos => Math.round(value * 100)

let counter = 0
async function setup() {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-categorias-teste-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  const carteira = await createAccount(
    { name: 'Carteira', type: 'cash', openingBalance: mt(5000) },
    context,
  )
  const group = await createCategoryGroup({ name: 'Necessidades', icon: 'house' }, context)
  const alimentacao = await createCategory(
    { groupId: group.id, name: 'Alimentação', icon: '', type: 'expense' },
    context,
  )
  return { context, carteira, group, alimentacao }
}

describe('gerir categorias', () => {
  it('não cria nem renomeia para um nome que já existe (maiúsculas e acentos)', async () => {
    const { context, group, alimentacao } = await setup()

    await expect(
      createCategory(
        { groupId: group.id, name: 'alimentacao', icon: '', type: 'expense' },
        context,
      ),
    ).rejects.toThrow('Já tens uma categoria chamada "Alimentação".')
    const renda = await createCategory(
      { groupId: group.id, name: 'Renda', icon: '', type: 'expense' },
      context,
    )
    await expect(renameCategory(renda.id, ' ALIMENTAÇÃO ', context)).rejects.toThrow(
      'Já tens uma categoria chamada "Alimentação".',
    )

    const renamed = await renameCategory(alimentacao.id, 'Comida e mercado', context)
    expect(renamed.name).toBe('Comida e mercado')
    expect((await context.database.categories.get(alimentacao.id))?.name).toBe('Comida e mercado')
  })

  it('só arquiva uma categoria sem dinheiro, para nada ficar escondido', async () => {
    const { context, carteira, alimentacao } = await setup()
    await changeAssigned({ categoryId: alimentacao.id, month: '2026-09', amount: mt(500) }, context)

    await expect(archiveCategory(alimentacao.id, context)).rejects.toThrow(
      'Esta categoria ainda tem dinheiro.',
    )

    await recordExpense(
      { accountId: carteira.id, categoryId: alimentacao.id, amount: mt(500), date: '2026-09-26' },
      context,
    )
    const archived = await archiveCategory(alimentacao.id, context)
    expect(archived.status).toBe('archived')
    await expect(archiveCategory(alimentacao.id, context)).rejects.toThrow(
      'Esta categoria já não existe.',
    )
  })

  it('não arquiva com dinheiro distribuído num mês futuro', async () => {
    const { context, alimentacao } = await setup()
    await changeAssigned({ categoryId: alimentacao.id, month: '2026-10', amount: mt(100) }, context)

    await expect(archiveCategory(alimentacao.id, context)).rejects.toThrow(
      'Esta categoria ainda tem dinheiro.',
    )
  })
})

describe('metas (D22 §6, DN6)', () => {
  it('define uma meta mensal e o estado passa a pedir o que falta', async () => {
    const { context, alimentacao } = await setup()

    const withTarget = await setCategoryTarget(
      alimentacao.id,
      { type: 'monthly', amount: mt(1500) },
      context,
    )
    expect(withTarget).toMatchObject({ targetType: 'monthly', targetAmount: mt(1500) })
    expect(withTarget.targetMonth).toBeUndefined()

    await changeAssigned(
      { categoryId: alimentacao.id, month: '2026-09', amount: mt(1000) },
      context,
    )
    const summary = (await getBudgetMonth('2026-09', context)).categories.find(
      (item) => item.categoryId === alimentacao.id,
    )
    expect(summary).toBeDefined()
    if (summary) {
      expect(calculateCategoryState(withTarget, summary, '2026-09')).toMatchObject({
        status: 'underfunded',
        needed: mt(500),
      })
    }
  })

  it('troca para uma meta até uma data e depois remove', async () => {
    const { context, alimentacao } = await setup()
    await setCategoryTarget(alimentacao.id, { type: 'monthly', amount: mt(100) }, context)

    const byDate = await setCategoryTarget(
      alimentacao.id,
      { type: 'by_date', amount: mt(6000), month: '2027-01' },
      context,
    )
    expect(byDate).toMatchObject({
      targetType: 'by_date',
      targetAmount: mt(6000),
      targetMonth: '2027-01',
    })

    const removed = await setCategoryTarget(alimentacao.id, null, context)
    expect(removed.targetType).toBeUndefined()
    expect(removed.targetAmount).toBeUndefined()
    expect(removed.targetMonth).toBeUndefined()
  })

  it('recusa valor zero e meses que já passaram', async () => {
    const { context, alimentacao } = await setup()

    await expect(
      setCategoryTarget(alimentacao.id, { type: 'monthly', amount: 0 }, context),
    ).rejects.toThrow('O valor tem de ser maior do que zero.')
    await expect(
      setCategoryTarget(
        alimentacao.id,
        { type: 'by_date', amount: mt(10), month: '2026-08' },
        context,
      ),
    ).rejects.toThrow('Escolhe este mês ou um mês a seguir.')
  })
})

describe('novo grupo', () => {
  it('cria o grupo já com a primeira categoria', async () => {
    const { context } = await setup()

    const { group, category } = await createGroupWithCategory(
      { groupName: ' Poupança ', categoryName: 'Viagem' },
      context,
    )

    expect(group).toMatchObject({ name: 'Poupança', status: 'active', sortOrder: 1 })
    expect(category).toMatchObject({ name: 'Viagem', groupId: group.id, type: 'expense' })
  })

  it('não repete o nome de um grupo nem de uma categoria, e não grava nada', async () => {
    const { context } = await setup()

    await expect(
      createGroupWithCategory({ groupName: 'necessidades', categoryName: 'Renda' }, context),
    ).rejects.toThrow('Já tens um grupo chamado "Necessidades".')
    await expect(
      createGroupWithCategory({ groupName: 'Casa', categoryName: 'Alimentação' }, context),
    ).rejects.toThrow('Já tens uma categoria chamada "Alimentação".')
    expect(await context.database.categoryGroups.count()).toBe(1)
    expect(await context.database.categories.count()).toBe(1)
  })
})

