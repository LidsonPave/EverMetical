import { describe, expect, it } from 'vitest'
import { compareBackups } from './compareBackups'
import { BACKUP_APP, BACKUP_FORMAT, type BackupFile } from '../../domain/backup/backupFormat'
import { createDefaultSettings } from '../../domain/models/settings'

const now = '2026-10-20T09:00:00.000Z'
const account = (id: string, name = id) => ({
  id,
  name,
  type: 'cash' as const,
  status: 'active' as const,
  sortOrder: 0,
  createdAt: now,
  updatedAt: now,
})
const base: BackupFile = {
  app: BACKUP_APP,
  format: BACKUP_FORMAT,
  schemaVersion: 7,
  exportedAt: now,
  data: {
    accounts: [account('a')],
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

describe('comparação de duas cópias sem substituir dinheiro', () => {
  it('mostra quantos registos existem em cada dispositivo', () => {
    const result = compareBackups(base, base)
    expect(result.find((item) => item.label === 'Contas')).toEqual({
      label: 'Contas',
      local: 1,
      online: 1,
      onlyLocal: 0,
      onlyOnline: 0,
      changed: 0,
    })
  })
  it('detecta movimento apenas num lado sem decidir qual deve vencer', () => {
    const changed: BackupFile = {
      ...base,
      data: { ...base.data, accounts: [account('a'), account('b')] },
    }
    expect(compareBackups(changed, base).find((item) => item.label === 'Contas')?.onlyLocal).toBe(1)
    expect(compareBackups(base, changed).find((item) => item.label === 'Contas')?.onlyOnline).toBe(
      1,
    )
  })
  it('assinala edições do mesmo registo em ambos os lados', () => {
    const changed: BackupFile = {
      ...base,
      data: { ...base.data, accounts: [account('a', 'Novo nome')] },
    }
    expect(compareBackups(base, changed).find((item) => item.label === 'Contas')?.changed).toBe(1)
  })
  it('não altera as cópias originais ao compará-las', () => {
    const original = JSON.stringify(base)
    compareBackups(base, base)
    expect(JSON.stringify(base)).toBe(original)
  })
})
