import { encryptBackup } from '../../domain/backup/backupCrypto'
import type { BackupFile } from '../../domain/backup/backupFormat'
import { exportBackup } from '../../domain/services/backupService'
import type { ServiceContext } from '../../domain/services/context'

const TABLES = [
  'accounts',
  'categoryGroups',
  'categories',
  'transactions',
  'transfers',
  'monthlyAssignments',
  'debts',
  'xitiqueGroups',
  'smsRules',
  'savingsChallenges',
  'savingsDeposits',
] as const

/**
 * SHA-256 do conteúdo real, independente de timestamp da exportação e ordem das linhas.
 *
 * Só conta o conteúdo: o número da versão do esquema não entra, e tabelas vazias são omitidas.
 * Assim, uma actualização da app (nova versão do esquema, tabelas novas) não muda a impressão de
 * dados que não mudaram, e não causa conflitos falsos de sincronização.
 */
export async function backupFingerprint(backup: BackupFile): Promise<string> {
  const sorted: Record<string, unknown> = {}
  for (const name of TABLES) {
    const rows = backup.data[name] ?? []
    if (rows.length === 0) continue
    sorted[name] = [...rows].sort((a, b) => a.id.localeCompare(b.id))
  }
  const settings = { ...backup.data.settings }
  delete settings.lastBackupAt
  const canonical = JSON.stringify({ data: { ...sorted, settings } })
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function localSnapshot(
  context: ServiceContext,
): Promise<{ plain: string; fingerprint: string }> {
  // Não actualizar o "último backup" em cada ciclo. Caso contrário, altera-se o próprio orçamento.
  const { text } = await exportBackup({ recordBackup: false }, context)
  const parsed = JSON.parse(text) as BackupFile
  return { plain: text, fingerprint: await backupFingerprint(parsed) }
}

export async function encryptedSnapshot(plain: string, passphrase: string): Promise<string> {
  return JSON.stringify(await encryptBackup(plain, passphrase))
}
