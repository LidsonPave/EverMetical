import {
  BACKUP_APP,
  BACKUP_FORMAT,
  BACKUP_MAX_LENGTH,
  parseBackup,
  portableSettings,
  summarizeBackup,
  type BackupFile,
  type BackupSummary,
} from '../backup/backupFormat'
import { decryptBackup, encryptBackup, isEncryptedBackup } from '../backup/backupCrypto'
import { ValidationError } from '../errors'
import { APP_SETTINGS_ID, createDefaultSettings, type AppSettings } from '../models/settings'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { updateSettings } from './settingsService'

export interface ExportedBackup {
  fileName: string
  text: string
}

/**
 * Cria a cópia de segurança (D56): todas as tabelas num ficheiro JSON, opcionalmente cifrado com
 * palavra-passe. Não sai do telemóvel: a pessoa guarda ou partilha o ficheiro.
 */
export async function exportBackup(
  options: { password?: string; recordBackup?: boolean } = {},
  context: ServiceContext = defaultContext,
): Promise<ExportedBackup> {
  const { database } = context
  const exportedAt = timestampOf(context)
  const file = await guardStorage(() =>
    database.transaction('r', database.tables, async (): Promise<BackupFile> => {
      const settings = (await database.settings.get(APP_SETTINGS_ID)) ?? createDefaultSettings()
      return {
        app: BACKUP_APP,
        format: BACKUP_FORMAT,
        schemaVersion: database.verno,
        exportedAt,
        data: {
          accounts: await database.accounts.toArray(),
          categoryGroups: await database.categoryGroups.toArray(),
          categories: await database.categories.toArray(),
          transactions: await database.transactions.toArray(),
          transfers: await database.transfers.toArray(),
          monthlyAssignments: await database.monthlyAssignments.toArray(),
          debts: await database.debts.toArray(),
          xitiqueGroups: await database.xitiqueGroups.toArray(),
          smsRules: await database.smsRules.toArray(),
          savingsChallenges: await database.savingsChallenges.toArray(),
          savingsDeposits: await database.savingsDeposits.toArray(),
          settings: { ...portableSettings(settings), lastBackupAt: exportedAt },
        },
      }
    }),
  )
  const plain = JSON.stringify(file)
  const text = options.password
    ? JSON.stringify(await encryptBackup(plain, options.password))
    : plain
  if (options.recordBackup !== false) {
    await updateSettings((current) => ({ ...current, lastBackupAt: exportedAt }), context)
  }
  return { fileName: `evermetical-copia-${todayOf(context)}.json`, text }
}

export type OpenedBackup =
  | { status: 'needsPassword' }
  | { status: 'ready'; backup: BackupFile; summary: BackupSummary }

/** Lê o texto de um ficheiro de cópia. Se for protegida e não houver palavra-passe, pede-a. */
export async function openBackup(
  text: string,
  password: string | null,
  context: ServiceContext = defaultContext,
): Promise<OpenedBackup> {
  if (text.length > BACKUP_MAX_LENGTH) {
    throw new ValidationError('Este ficheiro é demasiado grande para ser uma cópia do EverMetical.')
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new ValidationError('Este ficheiro não é uma cópia de segurança do EverMetical.')
  }
  if (isEncryptedBackup(value)) {
    if (password === null) return { status: 'needsPassword' }
    try {
      value = JSON.parse(await decryptBackup(value, password))
    } catch (error) {
      if (error instanceof ValidationError) throw error
      throw new ValidationError('Esta cópia protegida está danificada.')
    }
  }
  await context.database.open()
  const backup = parseBackup(value, context.database.verno)
  return { status: 'ready', backup, summary: summarizeBackup(backup) }
}

/**
 * Substitui todos os dados deste telemóvel pelos da cópia (D56). Mantém a segurança deste
 * telemóvel (PIN, impressão digital, tempo de bloqueio); o resto vem da cópia.
 */
export async function restoreBackup(
  backup: BackupFile,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const { database } = context
  const { data } = backup
  await guardStorage(() =>
    database.transaction('rw', database.tables, async () => {
      const current = (await database.settings.get(APP_SETTINGS_ID)) ?? createDefaultSettings()
      await Promise.all(database.tables.map((table) => table.clear()))
      await database.accounts.bulkAdd(data.accounts)
      await database.categoryGroups.bulkAdd(data.categoryGroups)
      await database.categories.bulkAdd(data.categories)
      await database.transactions.bulkAdd(data.transactions)
      await database.transfers.bulkAdd(data.transfers)
      await database.monthlyAssignments.bulkAdd(data.monthlyAssignments)
      await database.debts.bulkAdd(data.debts)
      await database.xitiqueGroups.bulkAdd(data.xitiqueGroups)
      await database.smsRules.bulkAdd(data.smsRules ?? [])
      await database.savingsChallenges.bulkAdd(data.savingsChallenges ?? [])
      await database.savingsDeposits.bulkAdd(data.savingsDeposits ?? [])
      const settings: AppSettings = {
        ...data.settings,
        id: APP_SETTINGS_ID,
        onboardingCompleted: true,
        pinEnabled: current.pinEnabled,
        ...(current.pin ? { pin: current.pin } : {}),
        ...(current.biometricCredentialId
          ? { biometricCredentialId: current.biometricCredentialId }
          : {}),
        ...(current.lockAfterSeconds !== undefined
          ? { lockAfterSeconds: current.lockAfterSeconds }
          : {}),
      }
      await database.settings.put(settings)
    }),
  )
}
