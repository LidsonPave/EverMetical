// @vitest-environment node
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { backupFingerprint } from '../../features/sync/autoSyncSnapshot'
import { createAccount } from '../services/accountService'
import { exportBackup, restoreBackup } from '../services/backupService'
import type { ServiceContext } from '../services/context'
import { parseBackup, type BackupFile } from './backupFormat'

let counter = 0
function context(): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-compat-${counter}`),
    now: () => new Date('2026-12-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${counter}-${id}`
    },
  }
}

async function withData() {
  const ctx = context()
  await createAccount({ name: 'Carteira', type: 'cash', openingBalance: 500000 }, ctx)
  await ctx.database.settings.update('app', { onboardingCompleted: true })
  const { text } = await exportBackup({ recordBackup: false }, ctx)
  return { ctx, file: JSON.parse(text) as BackupFile }
}

describe('compatibilidade entre versões do esquema (D71)', () => {
  it('uma cópia da versão anterior (sem Desafios de Poupança) abre e restaura na versão actual', async () => {
    const { file } = await withData()
    const old = JSON.parse(JSON.stringify(file)) as Record<string, unknown>
    old.schemaVersion = 7
    const data = old.data as Record<string, unknown>
    delete data.savingsChallenges
    delete data.savingsDeposits

    const target = context()
    const parsed = parseBackup(old, target.database.verno)
    await restoreBackup(parsed, target)

    expect(await target.database.accounts.count()).toBe(1)
    expect(await target.database.savingsChallenges.count()).toBe(0)
    expect(await target.database.savingsDeposits.count()).toBe(0)
  })

  it('uma cópia da versão actual é recusada com mensagem clara por uma app mais antiga', async () => {
    const { file } = await withData()
    expect(file.schemaVersion).toBe(8)
    expect(() => parseBackup(file, 7)).toThrow(/versão mais nova da app/)
  })

  it('o mesmo conteúdo tem a mesma impressão de sincronização nas duas versões', async () => {
    const { file } = await withData()
    const old = JSON.parse(JSON.stringify(file)) as BackupFile
    old.schemaVersion = 7
    delete old.data.savingsChallenges
    delete old.data.savingsDeposits
    expect(await backupFingerprint(old)).toBe(await backupFingerprint(file))
  })

  it('uma app mais antiga a abrir a base nova nunca perde nem altera os dados', async () => {
    const { ctx } = await withData()
    const name = ctx.database.name
    ctx.database.close()

    const older = new Dexie(name)
    older.version(7).stores({ settings: 'id', accounts: 'id' })
    await older.open().catch(() => undefined) // pode recusar (VersionError) ou abrir: ambos são seguros
    older.close()

    const reopened = createDatabase(name)
    await reopened.open()
    expect(reopened.verno).toBe(8)
    expect(await reopened.accounts.count()).toBe(1)
    reopened.close()
  })
})
