// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import {
  calculateAccountBalances,
  calculateBudgetMonth,
  calculateMonthlyIncome,
  checkBudgetInvariant,
} from '../budget/calculateBudget'
import type { Centavos } from '../money'
import { createAccount } from './accountService'
import { changeAssigned } from './budgetService'
import type { ServiceContext } from './context'
import {
  archiveDebt,
  createDebt,
  DEBT_GROUP_NAME,
  deleteDebt,
  LENT_CATEGORY_NAME,
  settleDebt,
} from './debtService'
import { loadLedger } from './ledgerService'

const mt = (value: number): Centavos => Math.round(value * 100)

let counter = 0
async function setup(opening = 0) {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-dividas-teste-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  const carteira = await createAccount(
    { name: 'Carteira', type: 'cash', openingBalance: mt(opening) },
    context,
  )
  return { context, carteira }
}

async function state(context: ServiceContext) {
  const ledger = await loadLedger(context)
  return {
    ledger,
    balances: calculateAccountBalances(ledger.snapshot),
    budget: calculateBudgetMonth(ledger.snapshot, '2026-09'),
    income: calculateMonthlyIncome(ledger.snapshot, '2026-09'),
    invariant: checkBudgetInvariant(ledger.snapshot).holds,
  }
}

describe('Devo (D23)', () => {
  it('recebi o dinheiro: entra na conta e no Por distribuir, mas não é receita', async () => {
    const { context, carteira } = await setup()

    const debt = await createDebt(
      {
        direction: 'payable',
        personName: 'Tio João',
        amount: mt(5000),
        dueDate: '2026-11-30',
        received: { accountId: carteira.id, date: '2026-09-26' },
      },
      context,
    )

    const { ledger, balances, budget, income, invariant } = await state(context)
    expect(balances.get(carteira.id)).toBe(mt(5000))
    expect(budget.readyToAssign).toBe(mt(5000))
    expect(income).toBe(0)
    expect(invariant).toBe(true)
    const group = ledger.groups.find((item) => item.name === DEBT_GROUP_NAME)
    expect(group).toMatchObject({ isSystem: true })
    const category = ledger.categories.find((item) => item.id === debt.categoryId)
    expect(category).toMatchObject({
      name: 'Dívida: Tio João',
      groupId: group?.id,
      targetType: 'by_date',
      targetAmount: mt(5000),
      targetMonth: '2026-11',
    })
  })

  it('pagamentos parciais até ficar paga; não se paga mais do que falta', async () => {
    const { context, carteira } = await setup(10000)
    const debt = await createDebt(
      { direction: 'payable', personName: 'Loja do bairro', amount: mt(5000) },
      context,
    )
    expect((await state(context)).ledger.snapshot.transactions).toHaveLength(1)

    const partial = await settleDebt(
      debt.id,
      { accountId: carteira.id, amount: mt(2000), date: '2026-09-26' },
      context,
    )
    expect(partial.status).toBe('open')
    await expect(
      settleDebt(
        debt.id,
        { accountId: carteira.id, amount: mt(3500), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow(/Só faltam 3\s000\sMT\./)

    const paid = await settleDebt(
      debt.id,
      { accountId: carteira.id, amount: mt(3000), date: '2026-09-26' },
      context,
    )
    expect(paid.status).toBe('settled')
    const { balances, invariant } = await state(context)
    expect(balances.get(carteira.id)).toBe(mt(5000))
    expect(invariant).toBe(true)
    await expect(
      settleDebt(debt.id, { accountId: carteira.id, amount: mt(1), date: '2026-09-26' }, context),
    ).rejects.toThrow('Esta dívida já não está em aberto.')
  })

  it('duas dívidas com a mesma pessoa têm categorias diferentes', async () => {
    const { context } = await setup()
    await createDebt({ direction: 'payable', personName: 'Ana', amount: mt(100) }, context)
    const second = await createDebt(
      { direction: 'payable', personName: 'ana', amount: mt(200) },
      context,
    )
    const category = (await state(context)).ledger.categories.find(
      (item) => item.id === second.categoryId,
    )
    expect(category?.name).toBe('Dívida: ana (2)')
  })
})

describe('Devem-me (D23)', () => {
  it('emprestar sai da conta e de "Dinheiro emprestado"; receber volta ao Por distribuir', async () => {
    const { context, carteira } = await setup(5000)

    const debt = await createDebt(
      {
        direction: 'receivable',
        personName: 'Ana',
        amount: mt(2000),
        accountId: carteira.id,
        date: '2026-09-26',
      },
      context,
    )
    let current = await state(context)
    expect(current.balances.get(carteira.id)).toBe(mt(3000))
    const lent = current.ledger.categories.find((item) => item.id === debt.categoryId)
    expect(lent?.name).toBe(LENT_CATEGORY_NAME)
    expect(current.ledger.snapshot.transactions.find((item) => item.type === 'expense')?.note).toBe(
      'Emprestado a Ana',
    )

    await settleDebt(
      debt.id,
      { accountId: carteira.id, amount: mt(500), date: '2026-09-26' },
      context,
    )
    current = await state(context)
    expect(current.balances.get(carteira.id)).toBe(mt(3500))
    expect(current.budget.readyToAssign).toBe(mt(5500))
    expect(current.income).toBe(0)
    expect(current.invariant).toBe(true)

    const second = await createDebt(
      {
        direction: 'receivable',
        personName: 'Zito',
        amount: mt(100),
        accountId: carteira.id,
        date: '2026-09-26',
      },
      context,
    )
    expect(second.categoryId).toBe(debt.categoryId)
  })
})

describe('apagar e arquivar (D23-f)', () => {
  it('sem pagamentos apaga tudo o que foi criado; com pagamentos recusa', async () => {
    const { context, carteira } = await setup()
    const debt = await createDebt(
      {
        direction: 'payable',
        personName: 'Tio João',
        amount: mt(1000),
        received: { accountId: carteira.id, date: '2026-09-26' },
      },
      context,
    )

    await deleteDebt(debt.id, context)
    const { ledger } = await state(context)
    expect(ledger.debts).toHaveLength(0)
    expect(ledger.snapshot.transactions.map((item) => item.type)).toEqual([])
    expect(ledger.categories.find((item) => item.id === debt.categoryId)).toBeUndefined()

    const other = await createDebt(
      {
        direction: 'payable',
        personName: 'Loja',
        amount: mt(1000),
        received: { accountId: carteira.id, date: '2026-09-26' },
      },
      context,
    )
    await settleDebt(
      other.id,
      { accountId: carteira.id, amount: mt(100), date: '2026-09-26' },
      context,
    )
    await expect(deleteDebt(other.id, context)).rejects.toThrow('Em vez de apagar, arquiva-a')
  })

  it('arquivar esconde a dívida e a categoria quando está a 0 MT', async () => {
    const { context, carteira } = await setup(5000)
    const debt = await createDebt(
      { direction: 'payable', personName: 'Loja', amount: mt(1000) },
      context,
    )
    await changeAssigned(
      { categoryId: debt.categoryId, month: '2026-09', amount: mt(1000) },
      context,
    )
    await settleDebt(
      debt.id,
      { accountId: carteira.id, amount: mt(1000), date: '2026-09-26' },
      context,
    )

    const archived = await archiveDebt(debt.id, context)
    expect(archived.status).toBe('archived')
    const { ledger, invariant } = await state(context)
    expect(ledger.categories.find((item) => item.id === debt.categoryId)?.status).toBe('archived')
    expect(invariant).toBe(true)
  })
})
