// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { loadSettings } from '../../data/repositories/settingsRepository'
import { createAccount } from './accountService'
import { exportBackup, openBackup, restoreBackup } from './backupService'
import type { ServiceContext } from './context'
import { createDebt } from './debtService'
import { dismissEviMessage } from './eviService'
import { setPin } from './securityService'
import { updateDisplayName } from './settingsService'

let counter = 0
function newContext(): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-copia-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${counter}-${id}`
    },
  }
}

async function withData() {
  const context = newContext()
  const carteira = await createAccount(
    { name: 'Carteira', type: 'cash', openingBalance: 500000 },
    context,
  )
  await createDebt({ direction: 'payable', personName: 'Tio João', amount: 100000 }, context)
  await updateDisplayName('Lidson', context)
  return { context, carteira }
}

async function ready(text: string, password: string | null, context: ServiceContext) {
  const opened = await openBackup(text, password, context)
  if (opened.status !== 'ready') throw new Error('devia abrir')
  return opened
}

describe('cópia de segurança (D56)', () => {
  it('exporta e restaura tudo noutro telemóvel', async () => {
    const { context } = await withData()
    await setPin('2580', context)
    await dismissEviMessage({ id: 'tip.reports', repeat: 'once' }, context)
    const exported = await exportBackup({}, context)

    expect(exported.fileName).toBe('evermetical-copia-2026-09-26.json')
    expect(exported.text.includes('2580')).toBe(false)
    expect(exported.text.includes('"pin"')).toBe(false)
    expect((await loadSettings(context.database)).lastBackupAt).toBe(
      new Date('2026-09-26T10:00:00').toISOString(),
    )

    const other = newContext()
    const opened = await ready(exported.text, null, other)
    expect(opened.summary).toMatchObject({ accounts: 1, transactions: 1, debts: 1 })

    await restoreBackup(opened.backup, other)
    expect(await other.database.accounts.count()).toBe(1)
    expect(await other.database.debts.count()).toBe(1)
    const settings = await loadSettings(other.database)
    expect(settings.displayName).toBe('Lidson')
    expect(Object.keys(settings.evi?.seen ?? {})).toEqual(['tip.reports'])
    expect(settings.onboardingCompleted).toBe(true)
    expect(settings.pinEnabled).toBe(false)
  })

  it('restaurar mantém o PIN deste telemóvel', async () => {
    const { context } = await withData()
    const exported = await exportBackup({}, context)
    const phone = newContext()
    await setPin('1111', phone)

    await restoreBackup((await ready(exported.text, null, phone)).backup, phone)

    expect((await loadSettings(phone.database)).pinEnabled).toBe(true)
  })

  it('com palavra-passe: sem ela pede-a; errada recusa; certa abre', async () => {
    const { context } = await withData()
    const exported = await exportBackup({ password: 'segredo1' }, context)
    expect(exported.text.includes('Carteira')).toBe(false)

    const other = newContext()
    expect(await openBackup(exported.text, null, other)).toEqual({ status: 'needsPassword' })
    await expect(openBackup(exported.text, 'errada1', other)).rejects.toThrow(
      'Palavra-passe errada',
    )
    expect((await ready(exported.text, 'segredo1', other)).summary.accounts).toBe(1)
    await expect(exportBackup({ password: '123' }, context)).rejects.toThrow('pelo menos 6')
  })

  it('recusa ficheiros que não são cópias ou estão danificados', async () => {
    const context = newContext()
    await expect(openBackup('olá', null, context)).rejects.toThrow('não é uma cópia')
    await expect(openBackup('{"app":"Outra"}', null, context)).rejects.toThrow('não é uma cópia')

    const { context: source } = await withData()
    const good = JSON.parse((await exportBackup({}, source)).text) as {
      schemaVersion: number
      data: { transactions: { amount: unknown; accountId: string }[] }
    }

    const newer = { ...good, schemaVersion: 99 }
    await expect(openBackup(JSON.stringify(newer), null, context)).rejects.toThrow('mais nova')

    const badAmount = structuredClone(good)
    const first = badAmount.data.transactions[0]
    if (first) first.amount = '5000'
    await expect(openBackup(JSON.stringify(badAmount), null, context)).rejects.toThrow(
      'movimentos, registo 1, campo amount',
    )

    const broken = structuredClone(good)
    const moved = broken.data.transactions[0]
    if (moved) moved.accountId = 'nao-existe'
    await expect(openBackup(JSON.stringify(broken), null, context)).rejects.toThrow(
      'um movimento aponta para algo que não existe',
    )
  })
})
