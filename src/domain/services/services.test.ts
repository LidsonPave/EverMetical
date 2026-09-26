// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { checkBudgetInvariant, type BudgetMonth } from '../budget/calculateBudget'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import { createAccount } from './accountService'
import {
  changeAssigned,
  getBudgetMonth,
  loadBudgetSnapshot,
  moveMoney,
  setAssigned,
} from './budgetService'
import { createCategory, createCategoryGroup } from './categoryService'
import type { ServiceContext } from './context'
import { recordExpense, recordIncome } from './transactionService'

/** Meticais → centavos. */
const mt = (value: number): Centavos => Math.round(value * 100)

let counter = 0
function testContext(today: string): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-servicos-teste-${counter}`),
    now: () => new Date(`${today}T10:00:00`),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
}

async function expectInvariant(context: ServiceContext): Promise<void> {
  expect(checkBudgetInvariant(await loadBudgetSnapshot(context)).holds).toBe(true)
}

function available(budget: BudgetMonth, categoryId: string): Centavos | undefined {
  return budget.categories.find((summary) => summary.categoryId === categoryId)?.available
}

async function setup(context: ServiceContext) {
  const carteira = await createAccount(
    { name: 'Carteira', type: 'cash', openingBalance: mt(2000) },
    context,
  )
  const mpesa = await createAccount(
    { name: 'M-Pesa', type: 'mpesa', openingBalance: mt(3000) },
    context,
  )
  const necessidades = await createCategoryGroup({ name: 'Necessidades', icon: '🏠' }, context)
  const emergencia = await createCategoryGroup({ name: 'Emergência', icon: '🚨' }, context)
  const expense = (groupId: string, name: string) =>
    createCategory({ groupId, name, icon: '•', type: 'expense' }, context)

  return {
    carteira,
    mpesa,
    alimentacao: await expense(necessidades.id, 'Alimentação'),
    transporte: await expense(necessidades.id, 'Transporte'),
    energia: await expense(necessidades.id, 'Energia/Água'),
    fundo: await expense(emergencia.id, 'Fundo de emergência'),
    salario: await createCategory(
      { groupId: null, name: 'Salário', icon: '•', type: 'income' },
      context,
    ),
  }
}

describe('serviços — exemplo da D22 gravado na base de dados', () => {
  it('reproduz Setembro com o invariante verdadeiro depois de cada operação (RO-14)', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)
    await expectInvariant(context)
    expect((await getBudgetMonth('2026-09', context)).readyToAssign).toBe(mt(5000))

    await setAssigned({ categoryId: c.alimentacao.id, month: '2026-09', amount: mt(2500) }, context)
    await setAssigned({ categoryId: c.transporte.id, month: '2026-09', amount: mt(1000) }, context)
    await setAssigned({ categoryId: c.energia.id, month: '2026-09', amount: mt(500) }, context)
    await setAssigned({ categoryId: c.fundo.id, month: '2026-09', amount: mt(1000) }, context)
    await expectInvariant(context)
    expect((await getBudgetMonth('2026-09', context)).readyToAssign).toBe(0)

    await recordExpense(
      {
        accountId: c.carteira.id,
        categoryId: c.alimentacao.id,
        amount: mt(2700),
        date: '2026-09-20',
      },
      context,
    )
    await recordExpense(
      { accountId: c.mpesa.id, categoryId: c.transporte.id, amount: mt(800), date: '2026-09-22' },
      context,
    )
    await expectInvariant(context)
    expect(available(await getBudgetMonth('2026-09', context), c.alimentacao.id)).toBe(mt(-200))

    await moveMoney(
      {
        fromCategoryId: c.fundo.id,
        toCategoryId: c.alimentacao.id,
        month: '2026-09',
        amount: mt(200),
      },
      context,
    )
    await expectInvariant(context)

    const setembro = await getBudgetMonth('2026-09', context)
    expect(setembro.readyToAssign).toBe(0)
    expect(available(setembro, c.alimentacao.id)).toBe(0)
    expect(available(setembro, c.fundo.id)).toBe(mt(800))
    expect(checkBudgetInvariant(await loadBudgetSnapshot(context)).accounts).toBe(mt(1500))
  })

  it('uma receita entra no Por distribuir (RO-01)', async () => {
    const context = testContext('2026-10-01')
    const c = await setup(context)

    await recordIncome(
      { accountId: c.mpesa.id, categoryId: c.salario.id, amount: mt(8000), date: '2026-10-01' },
      context,
    )

    expect((await getBudgetMonth('2026-10', context)).readyToAssign).toBe(mt(13000))
    await expectInvariant(context)
  })

  it('definir o distribuído duas vezes no mesmo mês substitui o valor (uma linha por mês)', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)

    await setAssigned({ categoryId: c.energia.id, month: '2026-09', amount: mt(500) }, context)
    await setAssigned({ categoryId: c.energia.id, month: '2026-09', amount: mt(350) }, context)

    const linhas = await context.database.monthlyAssignments.toArray()
    expect(linhas).toHaveLength(1)
    expect(linhas[0]?.amount).toBe(mt(350))
  })

  it('uma conta sem saldo não cria movimento de saldo inicial', async () => {
    const context = testContext('2026-09-26')
    await createAccount({ name: 'e-Mola', type: 'emola', openingBalance: 0 }, context)

    expect(await context.database.accounts.count()).toBe(1)
    expect(await context.database.transactions.count()).toBe(0)
  })
})

describe('serviços — validação (mensagens simples, nada é gravado)', () => {
  it('rejeita conta sem nome', async () => {
    const context = testContext('2026-09-26')

    await expect(
      createAccount({ name: '   ', type: 'cash', openingBalance: mt(100) }, context),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(await context.database.accounts.count()).toBe(0)
    expect(await context.database.transactions.count()).toBe(0)
  })

  it('rejeita categoria de gasto sem grupo', async () => {
    const context = testContext('2026-09-26')

    await expect(
      createCategory({ groupId: null, name: 'Solta', icon: '•', type: 'expense' }, context),
    ).rejects.toThrow('Escolhe um grupo para a categoria.')
  })

  it('rejeita despesa com valor zero, data inválida, conta inexistente ou origem de receita', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)
    const base = { accountId: c.carteira.id, categoryId: c.alimentacao.id, date: '2026-09-26' }

    await expect(recordExpense({ ...base, amount: 0 }, context)).rejects.toThrow(
      'O valor tem de ser maior do que zero.',
    )
    await expect(
      recordExpense({ ...base, amount: mt(10), date: '2026-02-30' }, context),
    ).rejects.toThrow('A data não é válida.')
    await expect(
      recordExpense({ ...base, amount: mt(10), accountId: 'nao-existe' }, context),
    ).rejects.toThrow('Escolhe uma conta.')
    await expect(
      recordExpense({ ...base, amount: mt(10), categoryId: c.salario.id }, context),
    ).rejects.toThrow('Escolhe uma categoria de gasto.')
    const despesas = await context.database.transactions
      .filter((transaction) => transaction.type === 'expense')
      .count()
    expect(despesas).toBe(0)
  })

  it('rejeita mover dinheiro para a mesma categoria', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)

    await expect(
      moveMoney(
        { fromCategoryId: c.fundo.id, toCategoryId: c.fundo.id, month: '2026-09', amount: mt(10) },
        context,
      ),
    ).rejects.toThrow('Escolhe duas categorias diferentes.')
  })

  it('mover para uma origem de receita falha e não altera nada', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)
    await setAssigned({ categoryId: c.fundo.id, month: '2026-09', amount: mt(1000) }, context)

    await expect(
      moveMoney(
        {
          fromCategoryId: c.fundo.id,
          toCategoryId: c.salario.id,
          month: '2026-09',
          amount: mt(200),
        },
        context,
      ),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(available(await getBudgetMonth('2026-09', context), c.fundo.id)).toBe(mt(1000))
  })
})

describe('serviços — dar e tirar dinheiro de uma categoria', () => {
  it('dar tira do Por distribuir; tirar devolve; o invariante mantém-se', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)

    await changeAssigned(
      { categoryId: c.alimentacao.id, month: '2026-09', amount: mt(1800) },
      context,
    )
    await changeAssigned(
      { categoryId: c.alimentacao.id, month: '2026-09', amount: mt(500) },
      context,
    )
    let budget = await getBudgetMonth('2026-09', context)
    expect(available(budget, c.alimentacao.id)).toBe(mt(2300))
    expect(budget.readyToAssign).toBe(mt(2700))

    await changeAssigned(
      { categoryId: c.alimentacao.id, month: '2026-09', amount: -mt(300) },
      context,
    )
    budget = await getBudgetMonth('2026-09', context)
    expect(available(budget, c.alimentacao.id)).toBe(mt(2000))
    expect(budget.readyToAssign).toBe(mt(3000))
    expect(await context.database.monthlyAssignments.count()).toBe(1)
    await expectInvariant(context)
  })

  it('recusa zero e origens de receita', async () => {
    const context = testContext('2026-09-26')
    const c = await setup(context)

    await expect(
      changeAssigned({ categoryId: c.alimentacao.id, month: '2026-09', amount: 0 }, context),
    ).rejects.toThrow('O valor tem de ser maior do que zero.')
    await expect(
      changeAssigned({ categoryId: c.salario.id, month: '2026-09', amount: mt(10) }, context),
    ).rejects.toThrow('Escolhe uma categoria de gasto.')
  })
})
