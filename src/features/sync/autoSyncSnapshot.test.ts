import { describe, expect, it } from 'vitest'
import { backupFingerprint } from './autoSyncSnapshot'
import { BACKUP_APP, BACKUP_FORMAT, type BackupFile } from '../../domain/backup/backupFormat'
import { createDefaultSettings } from '../../domain/models/settings'

describe('identificação das alterações reais do orçamento', () => {
  const empty: BackupFile = {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schemaVersion: 7,
    exportedAt: '2026-10-01T00:00:00Z',
    data: {
      accounts: [],
      categoryGroups: [],
      categories: [],
      transactions: [],
      transfers: [],
      monthlyAssignments: [],
      debts: [],
      xitiqueGroups: [],
      smsRules: [],
      settings: createDefaultSettings(),
    },
  }
  it('ignora o instante da exportação e metadados de cópia', async () => {
    const copy: BackupFile = {
      ...empty,
      exportedAt: '2027-01-02T00:00:00Z',
      data: {
        ...empty.data,
        settings: { ...empty.data.settings, lastBackupAt: '2027-01-02T00:00:00Z' },
      },
    }
    expect(await backupFingerprint(empty)).toEqual(await backupFingerprint(copy))
  })
  it('detecta uma mudança de preferência que pertence ao orçamento', async () => {
    const changed: BackupFile = {
      ...empty,
      data: { ...empty.data, settings: { ...empty.data.settings, theme: 'dark' } },
    }
    expect(await backupFingerprint(empty)).not.toEqual(await backupFingerprint(changed))
  })
  it('não muda com a versão do esquema nem com tabelas novas vazias', async () => {
    const newer: BackupFile = {
      ...empty,
      schemaVersion: 8,
      data: { ...empty.data, savingsChallenges: [], savingsDeposits: [] },
    }
    expect(await backupFingerprint(newer)).toEqual(await backupFingerprint(empty))
  })
  it('muda quando há dados de poupança', async () => {
    const withSavings: BackupFile = {
      ...empty,
      schemaVersion: 8,
      data: {
        ...empty.data,
        savingsChallenges: [
          {
            id: 'c1',
            name: 'Moto',
            mode: 'progressive',
            targetAmount: 5500,
            startDate: '2026-12-18',
            status: 'active',
            cells: [],
            createdAt: '2026-12-18T10:00:00Z',
            updatedAt: '2026-12-18T10:00:00Z',
          } as never,
        ],
      },
    }
    expect(await backupFingerprint(withSavings)).not.toEqual(await backupFingerprint(empty))
  })
  it('não depende da ordem das linhas', async () => {
    const rows = (order: string[]): BackupFile => ({
      ...empty,
      data: { ...empty.data, smsRules: order.map((id) => ({ id }) as never) },
    })
    expect(await backupFingerprint(rows(['a', 'b']))).toEqual(
      await backupFingerprint(rows(['b', 'a'])),
    )
  })
})
