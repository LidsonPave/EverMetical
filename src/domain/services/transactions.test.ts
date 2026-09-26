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
import { adjustAccountBalance, createAccount } from './accountService'
import { createCategory } from './categoryService'
import type { ServiceContext } from './context'
import { loadLedger } from './ledgerService'
import {
  deleteTransaction,
  INCOME_ORIGIN_ICON,
  recordExpense,
  recordIncome,
  updateExpense,
  updateIncome,
} from './transactionService'
import { deleteTransfer, recordTransfer, updateTransfer } from './transferService'

const mt = (value: number): Centavos => Math.round(value * 100)

let counter = 0
function testContext(): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-movimentos-teste-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
}

describe('receitas com origem nova (D47 §4)', () => {
  it('cria a origem só quando é escolhida e usa-a na receita', async () => {
    const context = testContext()
    const mpesa = await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 0 }, context)

    const income = await recordIncome(
      { accountId: mpesa.id, originName: '  Biscates ', amount: mt(1500), date: '2026-09-26' },
      context,
    )

    const origins = await context.database.categories.where('type').equals('income').toArray()
    expect(origins).toHaveLength(1)
    expect(origins[0]).toMatchObject({
      name: 'Biscates',
      groupId: null,
      icon: INCOME_ORIGIN_ICON,
      status: 'active',
    })
    expect(income).toMatchObject({ type: 'income', amount: mt(1500), categoryId: origins[0]?.id })

    const ledger = await loadLedger(context)
    expect(calculateBudgetMonth(ledger.snapshot, '2026-09').readyToAssign).toBe(mt(1500))
    expect(checkBudgetInvariant(ledger.snapshot).holds).toBe(true)
  })

  it('não duplica uma origem com o mesmo nome (maiúsculas e acentos)', async () => {
    const context = testContext()
    const conta = await createAccount({ name: 'Banco', type: 'bank', openingBalance: 0 }, context)
    const salario = await createCategory(
      { groupId: null, name: 'Salário', icon: INCOME_ORIGIN_ICON, type: 'income' },
      context,
    )

    const income = await recordIncome(
      { accountId: conta.id, originName: 'salario', amount: mt(8000), date: '2026-09-25' },
      context,
    )

    expect(income.categoryId).toBe(salario.id)
    expect(await context.database.categories.count()).toBe(1)
  })

  it('uma origem vazia é recusada e nada é gravado', async () => {
    const context = testContext()
    const conta = await createAccount({ name: 'Banco', type: 'bank', openingBalance: 0 }, context)

    await expect(
      recordIncome(
        { accountId: conta.id, originName: '   ', amount: mt(100), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Escreve de onde veio o dinheiro.')
    expect(await context.database.categories.count()).toBe(0)
    expect(await context.database.transactions.count()).toBe(0)
  })

  it('uma conta inválida não deixa a origem criada (tudo ou nada)', async () => {
    const context = testContext()

    await expect(
      recordIncome(
        { accountId: 'nao-existe', originName: 'Negócio', amount: mt(100), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Escolhe uma conta.')
    expect(await context.database.categories.count()).toBe(0)
  })

  it('uma receita com origem de gasto é recusada', async () => {
    const context = testContext()
    const conta = await createAccount({ name: 'Banco', type: 'bank', openingBalance: 0 }, context)

    await expect(
      recordIncome(
        { accountId: conta.id, categoryId: 'nao-existe', amount: mt(100), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Escolhe de onde veio o dinheiro.')
  })
})

describe('leitura dos movimentos', () => {
  it('lê contas, categorias e movimentos por ordem', async () => {
    const context = testContext()
    const carteira = await createAccount(
      { name: 'Carteira', type: 'cash', openingBalance: mt(2000) },
      context,
    )
    await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 0 }, context)
    await recordIncome(
      { accountId: carteira.id, originName: 'Salário', amount: mt(500), date: '2026-09-26' },
      context,
    )
    await expect(
      recordExpense(
        { accountId: carteira.id, categoryId: 'nao-existe', amount: mt(10), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Escolhe uma categoria de gasto.')

    const ledger = await loadLedger(context)
    expect(ledger.accounts.map((account) => account.name)).toEqual(['Carteira', 'M-Pesa'])
    expect(ledger.categories.map((category) => category.name)).toEqual(['Salário'])
    expect(ledger.snapshot.today).toBe('2026-09-26')
    expect(ledger.snapshot.transactions.map((transaction) => transaction.type)).toEqual([
      'opening_balance',
      'income',
    ])
  })
})

describe('transferências (RF07)', () => {
  it('muda o dinheiro de conta sem mexer no Por distribuir nem nas receitas', async () => {
    const context = testContext()
    const mpesa = await createAccount(
      { name: 'M-Pesa', type: 'mpesa', openingBalance: mt(3000) },
      context,
    )
    const carteira = await createAccount(
      { name: 'Carteira', type: 'cash', openingBalance: 0 },
      context,
    )

    await recordTransfer(
      {
        sourceAccountId: mpesa.id,
        destinationAccountId: carteira.id,
        amount: mt(1000),
        date: '2026-09-26',
        note: ' Levantamento ',
      },
      context,
    )

    const { snapshot } = await loadLedger(context)
    const balances = calculateAccountBalances(snapshot)
    expect(balances.get(mpesa.id)).toBe(mt(2000))
    expect(balances.get(carteira.id)).toBe(mt(1000))
    expect(calculateBudgetMonth(snapshot, '2026-09').readyToAssign).toBe(mt(3000))
    expect(calculateMonthlyIncome(snapshot, '2026-09')).toBe(0)
    expect(snapshot.transfers[0]?.note).toBe('Levantamento')
    expect(checkBudgetInvariant(snapshot).holds).toBe(true)
  })

  it('recusa a mesma conta, valor zero ou conta inexistente', async () => {
    const context = testContext()
    const mpesa = await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 0 }, context)
    const base = { sourceAccountId: mpesa.id, amount: mt(10), date: '2026-09-26' }

    await expect(
      recordTransfer({ ...base, destinationAccountId: mpesa.id }, context),
    ).rejects.toThrow('Escolhe duas contas diferentes.')
    await expect(
      recordTransfer({ ...base, destinationAccountId: 'nao-existe' }, context),
    ).rejects.toThrow('Escolhe a conta de onde sai e a conta para onde vai.')
    await expect(
      recordTransfer({ ...base, amount: 0, destinationAccountId: 'x' }, context),
    ).rejects.toThrow('O valor tem de ser maior do que zero.')
    expect(await context.database.transfers.count()).toBe(0)
  })
})

describe('corrigir e apagar movimentos (RF09, RF10)', () => {
  async function scenario() {
    const context = testContext()
    const carteira = await createAccount(
      { name: 'Carteira', type: 'cash', openingBalance: mt(5000) },
      context,
    )
    const mpesa = await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 0 }, context)
    const salario = await createCategory(
      { groupId: null, name: 'Salário', icon: INCOME_ORIGIN_ICON, type: 'income' },
      context,
    )
    return { context, carteira, mpesa, salario }
  }

  it('corrigir uma receita mantém o id e a data de criação e recalcula tudo', async () => {
    const { context, carteira, mpesa, salario } = await scenario()
    const income = await recordIncome(
      {
        accountId: carteira.id,
        categoryId: salario.id,
        amount: mt(800),
        date: '2026-09-26',
        note: 'x',
      },
      context,
    )

    const updated = await updateIncome(
      income.id,
      { accountId: mpesa.id, originName: 'Biscates', amount: mt(1000), date: '2026-09-25' },
      context,
    )

    expect(updated).toMatchObject({ id: income.id, createdAt: income.createdAt, amount: mt(1000) })
    expect(updated.note).toBeUndefined()
    const { snapshot } = await loadLedger(context)
    expect(snapshot.transactions).toHaveLength(2)
    expect(calculateAccountBalances(snapshot).get(mpesa.id)).toBe(mt(1000))
    expect(calculateBudgetMonth(snapshot, '2026-09').readyToAssign).toBe(mt(6000))
    expect(checkBudgetInvariant(snapshot).holds).toBe(true)
  })

  it('não muda o tipo nem mexe no saldo inicial', async () => {
    const { context, carteira, salario } = await scenario()
    const income = await recordIncome(
      { accountId: carteira.id, categoryId: salario.id, amount: mt(100), date: '2026-09-26' },
      context,
    )
    const opening = (await context.database.transactions.toArray()).find(
      (transaction) => transaction.type === 'opening_balance',
    )

    await expect(
      updateExpense(
        income.id,
        { accountId: carteira.id, categoryId: salario.id, amount: mt(1), date: '2026-09-26' },
        context,
      ),
    ).rejects.toThrow('Não é possível mudar o tipo do movimento.')
    await expect(deleteTransaction(opening?.id ?? '', context)).rejects.toThrow(
      'Este movimento não pode ser alterado aqui.',
    )
    await expect(deleteTransaction('nao-existe', context)).rejects.toThrow(
      'Este movimento já não existe.',
    )
  })

  it('apagar uma receita tira-a do Por distribuir', async () => {
    const { context, carteira, salario } = await scenario()
    const income = await recordIncome(
      { accountId: carteira.id, categoryId: salario.id, amount: mt(800), date: '2026-09-26' },
      context,
    )

    await deleteTransaction(income.id, context)

    const { snapshot } = await loadLedger(context)
    expect(calculateBudgetMonth(snapshot, '2026-09').readyToAssign).toBe(mt(5000))
    expect(checkBudgetInvariant(snapshot).holds).toBe(true)
  })

  it('corrige e apaga transferências', async () => {
    const { context, carteira, mpesa } = await scenario()
    const transfer = await recordTransfer(
      {
        sourceAccountId: carteira.id,
        destinationAccountId: mpesa.id,
        amount: mt(500),
        date: '2026-09-26',
      },
      context,
    )

    await updateTransfer(
      transfer.id,
      {
        sourceAccountId: carteira.id,
        destinationAccountId: mpesa.id,
        amount: mt(700),
        date: '2026-09-26',
      },
      context,
    )
    let balances = calculateAccountBalances((await loadLedger(context)).snapshot)
    expect(balances.get(mpesa.id)).toBe(mt(700))
    expect(await context.database.transfers.count()).toBe(1)

    await deleteTransfer(transfer.id, context)
    balances = calculateAccountBalances((await loadLedger(context)).snapshot)
    expect(balances.get(mpesa.id) ?? 0).toBe(0)
    expect(balances.get(carteira.id)).toBe(mt(5000))
  })
})

describe('corrigir saldo de uma conta (RO-11)', () => {
  it('cria um ajuste com a diferença, que muda o Por distribuir e não conta como receita', async () => {
    const context = testContext()
    const mpesa = await createAccount(
      { name: 'M-Pesa', type: 'mpesa', openingBalance: mt(3000) },
      context,
    )

    const up = await adjustAccountBalance({ accountId: mpesa.id, actualBalance: mt(3200) }, context)
    expect(up).toMatchObject({ type: 'adjustment', amount: mt(200), categoryId: null })
    const down = await adjustAccountBalance(
      { accountId: mpesa.id, actualBalance: mt(2900) },
      context,
    )
    expect(down.amount).toBe(-mt(300))

    const { snapshot } = await loadLedger(context)
    expect(calculateAccountBalances(snapshot).get(mpesa.id)).toBe(mt(2900))
    expect(calculateBudgetMonth(snapshot, '2026-09').readyToAssign).toBe(mt(2900))
    expect(calculateMonthlyIncome(snapshot, '2026-09')).toBe(0)
    expect(checkBudgetInvariant(snapshot).holds).toBe(true)
  })

  it('não cria nada quando o saldo já está certo', async () => {
    const context = testContext()
    const mpesa = await createAccount(
      { name: 'M-Pesa', type: 'mpesa', openingBalance: mt(3000) },
      context,
    )

    await expect(
      adjustAccountBalance({ accountId: mpesa.id, actualBalance: mt(3000) }, context),
    ).rejects.toThrow('O saldo já está certo.')
    expect(await context.database.transactions.count()).toBe(1)
  })
})
