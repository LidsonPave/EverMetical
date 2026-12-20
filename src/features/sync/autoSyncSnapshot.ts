import { encryptBackup } from '../../domain/backup/backupCrypto'
import type { BackupFile } from '../../domain/backup/backupFormat'
import { exportBackup } from '../../domain/services/backupService'
import type { ServiceContext } from '../../domain/services/context'

const TABLES = ['accounts', 'categoryGroups', 'categories', 'transactions', 'transfers',
  'monthlyAssignments', 'debts', 'xitiqueGroups', 'smsRules', 'savingsChallenges', 'savingsDeposits'] as const

/** SHA-256 do conteúdo real, independente de timestamp da exportação e ordem das linhas. */
export async function backupFingerprint(backup: BackupFile): Promise<string> {
  const sorted: Record<string, unknown> = {}
  for (const name of TABLES) {
    const rows = backup.data[name] ?? []
    sorted[name] = [...rows].sort((a, b) => a.id.localeCompare(b.id))
  }
  const settings = { ...backup.data.settings }
  delete settings.lastBackupAt
  const canonical = JSON.stringify({ schemaVersion: backup.schemaVersion, data: { ...sorted, settings } })
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function localSnapshot(context: ServiceContext): Promise<{ plain: string; fingerprint: string }> {
  // Não actualizar o "último backup" em cada ciclo. Caso contrário, altera-se o próprio orçamento.
  const { text } = await exportBackup({ recordBackup: false }, context)
  const parsed = JSON.parse(text) as BackupFile
  return { plain: text, fingerprint: await backupFingerprint(parsed) }
}

export async function encryptedSnapshot(plain: string, passphrase: string): Promise<string> {
  return JSON.stringify(await encryptBackup(plain, passphrase))
}
