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
import type { ServiceContext } from './context'
import { loadLedger } from './ledgerService'
import {
  archiveXitique,
  createXitique,
  deleteXitique,
  payContribution,
  receivePayout,
  setMyTurn,
  XITIQUE_GROUP_NAME,
} from './xitiqueService'

const mt = (value: number): Centavos => Math.round(value * 100)

let counter = 0
async function setup(opening = 5000) {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-xitique-teste-${counter}`),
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
  const group = await createXitique(
    {
      name: 'Colegas',
      contributionAmount: mt(1000),
      frequency: 'weekly',
      memberCount: 4,
      startDate: '2026-09-15',
      myTurn: 3,
    },
    context,
  )
  return { context, carteira, group }
}

async function state(context: ServiceContext) {
  const ledger = await loadLedger(context)
  const budget = calculateBudgetMonth(ledger.snapshot, '2026-09')
  return {
    ledger,
    balances: calculateAccountBalances(ledger.snapshot),
    budget,
    income: calculateMonthlyIncome(ledger.snapshot, '2026-09'),
    invariant: checkBudgetInvariant(ledger.snapshot).holds,
  }
}

describe('Xitique (D24, D22 §8)', () => {
  it('criar o grupo cria a categoria em Compromissos com meta mensal, sem mexer em dinheiro', async () => {
    const { context, group } = await setup()
    const { ledger, budget } = await state(context)

    const commitments = ledger.groups.find((item) => item.name === XITIQUE_GROUP_NAME)
    expect(commitments?.isSystem).toBe(true)
    expect(ledger.categories.find((item) => item.id === group.categoryId)).toMatchObject({
      name: 'Xitique: Colegas',
      groupId: commitments?.id,
      targetType: 'monthly',
      targetAmount: mt(4000),
    })
    expect(budget.readyToAssign).toBe(mt(5000))
  })

  it('pagar a quota tira da categoria do grupo; não se paga a mesma volta duas vezes', async () => {
    const { context, carteira, group } = await setup()

    await payContribution(
      group.id,
      { round: 1, accountId: carteira.id, date: '2026-09-15' },
      context,
    )
    const { budget, balances, invariant } = await state(context)
    expect(balances.get(carteira.id)).toBe(mt(4000))
    expect(budget.categories.find((item) => item.categoryId === group.categoryId)?.available).toBe(
      -mt(1000),
    )
    expect(invariant).toBe(true)

    await expect(
      payContribution(group.id, { round: 1, accountId: carteira.id, date: '2026-09-16' }, context),
    ).rejects.toThrow('A quota da 1.ª volta já está paga.')
    await expect(
      payContribution(group.id, { round: 9, accountId: carteira.id, date: '2026-09-16' }, context),
    ).rejects.toThrow('Esta volta não existe.')
  })

  it('receber aumenta a conta e o Por distribuir, mas não é receita (testes obrigatórios DN10)', async () => {
    const { context, carteira, group } = await setup()

    await receivePayout(
      group.id,
      { accountId: carteira.id, amount: mt(4000), date: '2026-09-26' },
      context,
    )
    const { balances, budget, income, invariant } = await state(context)
    expect(balances.get(carteira.id)).toBe(mt(9000))
    expect(budget.readyToAssign).toBe(mt(9000))
    expect(income).toBe(0)
    expect(invariant).toBe(true)
    await expect(
      receivePayout(
        group.id,
        { accountId: carteira.id, amount: mt(1), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Já registaste que recebeste neste grupo.')
    await expect(setMyTurn(group.id, 2, context)).rejects.toThrow('a tua vez não pode mudar')
  })

  it('um recebimento com data futura não conta antes da data', async () => {
    const { context, carteira, group } = await setup()
    await receivePayout(
      group.id,
      { accountId: carteira.id, amount: mt(4000), date: '2026-10-06' },
      context,
    )
    const { balances, budget, invariant } = await state(context)
    expect(balances.get(carteira.id)).toBe(mt(5000))
    expect(budget.readyToAssign).toBe(mt(5000))
    expect(invariant).toBe(true)
  })

  it('sem a minha vez não se recebe; a vez tem de existir', async () => {
    const { context, carteira, group } = await setup()
    await setMyTurn(group.id, null, context)
    await expect(
      receivePayout(
        group.id,
        { accountId: carteira.id, amount: mt(10), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Primeiro diz qual é a tua vez.')
    await expect(setMyTurn(group.id, 5, context)).rejects.toThrow('entre a 1.ª e a 4.ª volta')
  })

  it('apagar só sem quotas; arquivar esconde o grupo', async () => {
    const { context, carteira, group } = await setup()
    await payContribution(
      group.id,
      { round: 1, accountId: carteira.id, date: '2026-09-15' },
      context,
    )
    await expect(deleteXitique(group.id, context)).rejects.toThrow('Em vez de apagar, arquiva-o')
    expect((await archiveXitique(group.id, context)).status).toBe('archived')

    const other = await createXitique(
      {
        name: 'Família',
        contributionAmount: mt(500),
        frequency: 'monthly',
        memberCount: 5,
        startDate: '2026-10-01',
        myTurn: null,
      },
      context,
    )
    await deleteXitique(other.id, context)
    const { ledger } = await state(context)
    expect(ledger.xitiqueGroups.map((item) => item.name)).toEqual(['Colegas'])
    expect(ledger.categories.find((item) => item.id === other.categoryId)).toBeUndefined()
  })
})
