// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { createAccount, renameAccount } from './accountService'
import type { ServiceContext } from './context'

let counter = 0
function setup(): ServiceContext {
  counter += 1
  let seq = 0
  return {
    database: createDatabase(`evermetical-rename-${counter}`),
    now: () => new Date('2026-10-21T09:00:00Z'),
    createId: () => `id-${++seq}`,
  }
}

describe('Renomear contas sem alterar o dinheiro', () => {
  it('retira o nome de teste mantendo ID, tipo, movimentos e saldo', async () => {
    const context = setup()
    const account = await createAccount(
      { name: 'M-Pesa de teste', type: 'mpesa', openingBalance: 300000 },
      context,
    )
    const before = await context.database.transactions.toArray()
    const renamed = await renameAccount(account.id, 'M-Pesa', context)
    expect(renamed.id).toBe(account.id)
    expect(renamed.name).toBe('M-Pesa')
    expect(renamed.type).toBe('mpesa')
    expect(await context.database.transactions.toArray()).toEqual(before)
    expect((await context.database.accounts.get(account.id))?.name).toBe('M-Pesa')
  })

  it('não permite nome vazio nem um nome já atribuído a outra conta', async () => {
    const context = setup()
    const first = await createAccount(
      { name: 'Carteira de teste', type: 'cash', openingBalance: 0 },
      context,
    )
    const second = await createAccount(
      { name: 'M-Pesa', type: 'mpesa', openingBalance: 0 },
      context,
    )
    await expect(renameAccount(first.id, '   ', context)).rejects.toThrow(/nome da conta/i)
    await expect(renameAccount(first.id, 'm-pesa', context)).rejects.toThrow(/já existe/i)
    expect((await context.database.accounts.get(first.id))?.name).toBe('Carteira de teste')
    expect((await context.database.accounts.get(second.id))?.name).toBe('M-Pesa')
  })
})
