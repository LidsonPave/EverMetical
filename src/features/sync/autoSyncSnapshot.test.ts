import { describe, expect, it } from 'vitest'
import { backupFingerprint } from './autoSyncSnapshot'
import { BACKUP_APP, BACKUP_FORMAT, type BackupFile } from '../../domain/backup/backupFormat'
import { createDefaultSettings } from '../../domain/models/settings'

describe('identificação das alterações reais do orçamento', () => {
  const empty: BackupFile = {
    app: BACKUP_APP, format: BACKUP_FORMAT, schemaVersion: 7, exportedAt: '2026-10-01T00:00:00Z',
    data: { accounts: [], categoryGroups: [], categories: [], transactions: [], transfers: [],
      monthlyAssignments: [], debts: [], xitiqueGroups: [], smsRules: [], settings: createDefaultSettings() },
  }
  it('ignora o instante da exportação e metadados de cópia', async () => {
    const copy: BackupFile = { ...empty, exportedAt: '2027-01-02T00:00:00Z',
      data: { ...empty.data, settings: { ...empty.data.settings, lastBackupAt: '2027-01-02T00:00:00Z' } } }
    expect(await backupFingerprint(empty)).toEqual(await backupFingerprint(copy))
  })
  it('detecta uma mudança de preferência que pertence ao orçamento', async () => {
    const changed: BackupFile = { ...empty,
      data: { ...empty.data, settings: { ...empty.data.settings, theme: 'dark' } } }
    expect(await backupFingerprint(empty)).not.toEqual(await backupFingerprint(changed))
  })
})
