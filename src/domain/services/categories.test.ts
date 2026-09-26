// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { Centavos } from '../money'
import { createAccount } from './accountService'
import { changeAssigned } from './budgetService'
import {
  archiveCategory,
  createCategory,
  createCategoryGroup,
  renameCategory,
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
