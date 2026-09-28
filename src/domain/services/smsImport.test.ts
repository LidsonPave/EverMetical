// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { calculateBudgetMonth, checkBudgetInvariant } from '../budget/calculateBudget'
import { createAccount } from './accountService'
import { exportBackup, openBackup } from './backupService'
import type { ServiceContext } from './context'
import { loadLedger } from './ledgerService'
import { completeOnboarding } from './onboardingService'
import { checkSmsBalance, confirmSmsImport, prepareSms } from './smsImportService'
import { recordExpense } from './transactionService'

/** Textos [sintético]: parser genérico. */
const CREDELEC = 'M-Pesa: Compra de Credelec 500,00MT em 27/09/2026. Ref REF128ABC.'

let counter = 0
async function setup() {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-sms-${counter}`),
    now: () => new Date('2026-09-28T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 100000 }],
      categories: [
        { groupName: 'Necessidades', name: 'Energia/Água' },
        { groupName: 'Necessidades', name: 'Comunicação' },
      ],
      assignments: [],
    },
    context,
  )
  const mpesa = await createAccount(
    { name: 'M-Pesa', type: 'mpesa', openingBalance: 300000 },
    context,
  )
  const categories = await context.database.categories.toArray()
  const idOf = (name: string) => categories.find((category) => category.name === name)?.id ?? ''
  return { context, mpesa, idOf }
}

async function dump(context: ServiceContext): Promise<string> {
  const { database } = context
  return JSON.stringify(await Promise.all(database.tables.map((table) => table.toArray())))
}

describe('Colar SMS: preparar e confirmar (D59)', () => {
  it('prepara sem gravar; confirma pelo serviço de despesas; nunca guarda o SMS', async () => {
    const { context, mpesa, idOf } = await setup()
    const before = await context.database.transactions.count()

    const prepared = await prepareSms(CREDELEC, context)
    expect(prepared.proposal.kind.value).toBe('expense')
    expect(prepared.proposal.accountId.value).toBe(mpesa.id)
    expect(prepared.proposal.categoryId.value).toBe(idOf('Energia/Água'))
    expect(prepared.refHash).toMatch(/^[0-9a-f]{64}$/)
    expect(prepared.duplicateOf).toBeNull()
    expect(await context.database.transactions.count()).toBe(before)

    await confirmSmsImport(
      {
        kind: 'expense',
        amount: 50000,
        accountId: mpesa.id,
        categoryId: idOf('Energia/Água'),
        date: '2026-09-27',
        note: 'Energia',
        provider: 'mpesa',
        refHash: prepared.refHash,
      },
      context,
    )

    const ledger = await loadLedger(context)
    const expense = ledger.snapshot.transactions.find((item) => item.type === 'expense')
    expect(expense).toMatchObject({
      amount: -50000,
      imported: { via: 'sms', provider: 'mpesa', refHash: prepared.refHash },
    })
    expect(checkBudgetInvariant(ledger.snapshot).holds).toBe(true)
    const everything = await dump(context)
    expect(everything.includes('REF128ABC')).toBe(false)
    expect(everything.includes('Compra de Credelec')).toBe(false)
  })

  it('o mesmo SMS duas vezes: detectado e recusado', async () => {
    const { context, mpesa, idOf } = await setup()
    const first = await prepareSms(CREDELEC, context)
    const input = {
      kind: 'expense' as const,
      amount: 50000,
      accountId: mpesa.id,
      categoryId: idOf('Energia/Água'),
      date: '2026-09-27',
      provider: 'mpesa',
      refHash: first.refHash,
    }
    await confirmSmsImport(input, context)

    const again = await prepareSms(CREDELEC, context)
    expect(again.duplicateOf).toBe('2026-09-27')
    await expect(confirmSmsImport(input, context)).rejects.toThrow('Já registaste este movimento.')
    expect(
      (await context.database.transactions.toArray()).filter((item) => item.type === 'expense'),
    ).toHaveLength(1)
  })

  it('levantamento com taxa: transferência (orçamento igual) + despesa da taxa', async () => {
    const { context, mpesa, idOf } = await setup()
    const [carteira] = (await context.database.accounts.toArray()).filter(
      (account) => account.type === 'cash',
    )
    await confirmSmsImport(
      {
        kind: 'transfer',
        amount: 150000,
        accountId: mpesa.id,
        toAccountId: carteira?.id ?? '',
        date: '2026-09-27',
        fee: { amount: 3000, categoryId: idOf('Comunicação') },
        provider: 'mpesa',
        refHash: null,
      },
      context,
    )
    const ledger = await loadLedger(context)
    expect(ledger.snapshot.transfers).toHaveLength(1)
    expect(ledger.snapshot.transfers[0]?.imported).toEqual({ via: 'sms', provider: 'mpesa' })
    const fee = ledger.snapshot.transactions.find((item) => item.note === 'Taxa')
    expect(fee).toMatchObject({ type: 'expense', amount: -3000, accountId: mpesa.id })
    expect(checkBudgetInvariant(ledger.snapshot).holds).toBe(true)
  })

  it('receita recebida: origem escolhida pela pessoa, entra no Por distribuir', async () => {
    const { context, mpesa } = await setup()
    const before = calculateBudgetMonth((await loadLedger(context)).snapshot, '2026-09')
    await confirmSmsImport(
      {
        kind: 'income',
        amount: 200000,
        accountId: mpesa.id,
        origin: { originName: 'Biscates' },
        date: '2026-09-27',
        provider: 'mpesa',
        refHash: null,
      },
      context,
    )
    const after = calculateBudgetMonth((await loadLedger(context)).snapshot, '2026-09')
    expect(after.readyToAssign - before.readyToAssign).toBe(200000)
  })

  it('a cópia de segurança guarda e valida a origem SMS dos movimentos', async () => {
    const { context, mpesa, idOf } = await setup()
    const prepared = await prepareSms(CREDELEC, context)
    await confirmSmsImport(
      {
        kind: 'expense',
        amount: 50000,
        accountId: mpesa.id,
        categoryId: idOf('Energia/Água'),
        date: '2026-09-27',
        provider: 'mpesa',
        refHash: prepared.refHash,
      },
      context,
    )
    const { text } = await exportBackup({}, context)
    const opened = await openBackup(text, null, context)
    if (opened.status !== 'ready') throw new Error('devia abrir')
    const expense = opened.backup.data.transactions.find((item) => item.type === 'expense')
    expect(expense?.imported?.refHash).toBe(prepared.refHash)
  })
})

describe('saldo do SMS depois de confirmar (DS4)', () => {
  it('diferente: devolve os dois saldos; igual: nada', async () => {
    const { context, mpesa } = await setup()
    // A app tem 3 000 MT na M-Pesa (saldo inicial de hoje).
    expect(
      await checkSmsBalance(
        { accountId: mpesa.id, smsBalance: 280000, date: '2026-09-28' },
        context,
      ),
    ).toEqual({
      accountId: mpesa.id,
      accountName: 'M-Pesa',
      appBalance: 300000,
      smsBalance: 280000,
    })
    expect(
      await checkSmsBalance(
        { accountId: mpesa.id, smsBalance: 300000, date: '2026-09-28' },
        context,
      ),
    ).toBeNull()
  })

  it('não compara quando há movimentos depois do SMS, nem com datas futuras; não grava nada', async () => {
    const { context, mpesa, idOf } = await setup()
    await recordExpense(
      { accountId: mpesa.id, categoryId: idOf('Comunicação'), amount: 1000, date: '2026-09-28' },
      context,
    )
    const before = await context.database.transactions.count()
    expect(
      await checkSmsBalance({ accountId: mpesa.id, smsBalance: 1, date: '2026-09-27' }, context),
    ).toBeNull()
    expect(
      await checkSmsBalance({ accountId: mpesa.id, smsBalance: 1, date: '2026-09-30' }, context),
    ).toBeNull()
    expect(await context.database.transactions.count()).toBe(before)
  })
})
