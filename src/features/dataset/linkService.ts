import { parseBackup, portableSettings, type BackupFile } from '../../domain/backup/backupFormat'
import { exportBackup, type ExportedBackup } from '../../domain/services/backupService'
import type { ServiceContext } from '../../domain/services/context'
import {
  APP_SETTINGS_ID,
  createDefaultSettings,
  type AppSettings,
} from '../../domain/models/settings'
import { checkPin, DEFAULT_LOCK_DELAY } from '../../domain/services/securityService'
import { hashPin, isValidPin, type StoredPin } from '../../domain/security/pin'
import { backupFingerprint } from '../sync/autoSyncSnapshot'
import { writeMarker } from './datasetMarker'
import {
  clearJournal,
  readJournal,
  writeJournal,
  writePrevious,
  type LinkJournal,
  type LinkStep,
} from './linkJournal'

/**
 * Ligar os dados locais a uma conta (D66, D70). Sequência segura:
 * 1. recusar se o destino ou o cofre da nuvem já têm dados (nunca substitui nem mistura);
 * 2. confirmar o PIN (se houver) ANTES de mexer em qualquer coisa;
 * 3. cópia de segurança verificável do dataset de origem;
 * 4. copiar para o destino numa ÚNICA transacção (ou tudo, ou nada);
 * 5. verificar impressão e contagens; se falhar, desfazer só a cópia nova;
 * 6. só então passar a abrir o destino. O dataset de origem nunca é alterado nem apagado.
 */
export type PinChoice =
  { kind: 'none' } | { kind: 'keep'; currentPin: string } | { kind: 'new'; pin: string }

export type BiometricOutcome = 'none' | 'reused' | 'needs-registration'

export type LinkFailure =
  | { ok: false; reason: 'vault-exists' | 'target-not-empty' | 'source-empty' }
  | { ok: false; reason: 'source-not-exportable' }
  | { ok: false; reason: 'pin-required' | 'pin-invalid' }
  | { ok: false; reason: 'pin-wrong'; waitSeconds: number }
  | { ok: false; reason: 'backup-not-saved' | 'copy-failed' | 'verify-failed' }

export type LinkResult =
  | {
      ok: true
      fingerprint: string
      previous: string
      backup: ExportedBackup
      /** reused: a credencial do aparelho foi confirmada e reutilizada; needs-registration: registar de novo. */
      biometric: BiometricOutcome
    }
  | LinkFailure

export interface LinkOptions {
  source: ServiceContext
  target: ServiceContext
  sourceName: string
  targetName: string
  pin: PinChoice
  /** O cofre cifrado da conta na nuvem já tem dados? Então não se liga: pergunta-se antes. */
  cloudVaultExists: boolean
  /**
   * Impressão digital da origem. A credencial só é reutilizada depois de o sistema a confirmar
   * (verify) E de o PIN ter sido confirmado; senão, fica por registar de novo (o PIN protege).
   */
  biometric?: { credentialId: string; verify: () => Promise<boolean> }
  /** Dá à pessoa a hipótese de guardar o ficheiro; se falhar, a ligação não avança. */
  onBackup?: (backup: ExportedBackup) => void | Promise<void>
  /** Chamado depois de cada passo do diário (permite interromper em testes). */
  afterStep?: (step: LinkStep) => void | Promise<void>
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
}

const TABLE_KEYS = [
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

async function hasContent(context: ServiceContext): Promise<boolean> {
  const { database } = context
  for (const table of database.tables) {
    if (table.name === 'settings') continue
    if ((await table.count()) > 0) return true
  }
  const settings = await database.settings.get(APP_SETTINGS_ID)
  return settings?.onboardingCompleted === true || settings?.pin !== undefined
}

async function snapshot(context: ServiceContext): Promise<{ file: BackupFile; text: string }> {
  const { text } = await exportBackup({ recordBackup: false }, context)
  return { file: JSON.parse(text) as BackupFile, text }
}

function counts(file: BackupFile): Record<string, number> {
  return Object.fromEntries(TABLE_KEYS.map((key) => [key, (file.data[key] ?? []).length]))
}

async function clearTables(context: ServiceContext): Promise<void> {
  const { database } = context
  await database.transaction('rw', database.tables, async () => {
    await Promise.all(database.tables.map((table) => table.clear()))
  })
}

/** Só uma aba de cada vez pode ligar dados (navigator.locks); sem a API, corre directamente. */
export async function withLinkLock<T>(run: () => Promise<T>): Promise<T | 'busy'> {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks
  if (!locks) return run()
  return locks.request('evermetical-link', { ifAvailable: true }, async (lock) => {
    if (!lock) return 'busy' as const
    return run()
  })
}

export async function linkLocalDataToAccount(options: LinkOptions): Promise<LinkResult> {
  const { source, target, sourceName, targetName, storage } = options
  const step = async (name: LinkStep, fingerprint?: string) => {
    const entry: LinkJournal = {
      from: sourceName,
      to: targetName,
      step: name,
      ...(fingerprint ? { fingerprint } : {}),
      at: new Date().toISOString(),
    }
    writeJournal(entry, storage)
    await options.afterStep?.(name)
  }

  // 1. Nunca substituir nem misturar.
  if (options.cloudVaultExists) return { ok: false, reason: 'vault-exists' }
  if (!(await hasContent(source))) return { ok: false, reason: 'source-empty' }
  if (await hasContent(target)) {
    // Excepção: uma cópia NOSSA, interrompida antes de ser activada, reconhece-se pela impressão.
    const previous = readJournal(storage ?? undefined)
    const mine =
      previous !== null &&
      previous.from === sourceName &&
      previous.to === targetName &&
      previous.step !== 'activated' &&
      previous.fingerprint !== undefined
    if (!mine) return { ok: false, reason: 'target-not-empty' }
    const current = await snapshot(target).then((s) => backupFingerprint(s.file))
    if (current !== previous.fingerprint) return { ok: false, reason: 'target-not-empty' }
    await clearTables(target)
  }

  // 2. PIN confirmado antes de qualquer alteração.
  const sourceSettings =
    (await source.database.settings.get(APP_SETTINGS_ID)) ?? createDefaultSettings()
  const sourceHasPin = sourceSettings.pinEnabled && sourceSettings.pin !== undefined
  let storedPin: StoredPin | null = null
  if (options.pin.kind === 'keep') {
    if (!sourceHasPin) return { ok: false, reason: 'pin-invalid' }
    const check = await checkPin(options.pin.currentPin, source)
    if (!check.ok) return { ok: false, reason: 'pin-wrong', waitSeconds: check.waitSeconds }
    storedPin = await hashPin(options.pin.currentPin)
  } else if (options.pin.kind === 'new') {
    if (!isValidPin(options.pin.pin)) return { ok: false, reason: 'pin-invalid' }
    storedPin = await hashPin(options.pin.pin)
  } else if (sourceHasPin) {
    return { ok: false, reason: 'pin-required' }
  }

  let reusedCredential: string | null = null
  if (options.biometric && storedPin && options.pin.kind !== 'none') {
    try {
      if (await options.biometric.verify()) reusedCredential = options.biometric.credentialId
    } catch {
      reusedCredential = null
    }
  }

  await step('started')

  // 3. Cópia de segurança verificável: o que se exporta tem de ser o que a validação aceita.
  let exported: ExportedBackup
  let backup: BackupFile
  let fingerprint: string
  try {
    const raw = await snapshot(source)
    backup = parseBackup(JSON.parse(raw.text), source.database.verno)
    fingerprint = await backupFingerprint(raw.file)
    if ((await backupFingerprint(backup)) !== fingerprint) {
      return { ok: false, reason: 'source-not-exportable' }
    }
    exported = { fileName: `evermetical-copia-antes-de-ligar.json`, text: raw.text }
  } catch {
    return { ok: false, reason: 'source-not-exportable' }
  }
  try {
    await options.onBackup?.(exported)
  } catch {
    return { ok: false, reason: 'backup-not-saved' }
  }
  await step('backup-verified', fingerprint)

  // 4. Copiar numa única transacção. Se algo falhar, o destino fica exactamente como estava.
  try {
    const data = backup.data
    const settings: AppSettings = {
      ...portableSettings(data.settings),
      id: APP_SETTINGS_ID,
      onboardingCompleted: data.settings.onboardingCompleted,
      ...(storedPin
        ? {
            pinEnabled: true,
            pin: storedPin,
            lockAfterSeconds: sourceSettings.lockAfterSeconds ?? DEFAULT_LOCK_DELAY,
            ...(reusedCredential ? { biometricCredentialId: reusedCredential } : {}),
          }
        : {}),
    }
    const { database } = target
    await database.transaction('rw', database.tables, async () => {
      if (await hasContent(target)) throw new Error('O destino deixou de estar vazio.')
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
      await database.settings.put(settings)
    })
  } catch {
    return { ok: false, reason: 'copy-failed' }
  }
  await step('copied', fingerprint)

  // 5. Verificar o que ficou no destino; se não bater certo, desfazer só a cópia que fizemos.
  let verified: boolean
  try {
    const copy = await snapshot(target)
    verified =
      (await backupFingerprint(copy.file)) === fingerprint &&
      TABLE_KEYS.every((key) => counts(copy.file)[key] === counts(backup)[key])
    if (verified && storedPin && options.pin.kind !== 'none') {
      const pin = options.pin.kind === 'keep' ? options.pin.currentPin : options.pin.pin
      verified = (await checkPin(pin, target)).ok
    }
  } catch {
    verified = false
  }
  if (!verified) {
    try {
      await clearTables(target)
    } catch {
      /* o diário fica em «copied»: a próxima tentativa reconhece a cópia pela impressão */
      return { ok: false, reason: 'verify-failed' }
    }
    clearJournal(storage)
    return { ok: false, reason: 'verify-failed' }
  }
  await step('verified', fingerprint)

  // 6. Só agora se passa a abrir o destino; o dataset anterior fica guardado para desfazer.
  writePrevious(sourceName, storage)
  if (!writeMarker(targetName, storage)) return { ok: false, reason: 'copy-failed' }
  await step('activated', fingerprint)
  clearJournal(storage)
  const biometric: BiometricOutcome = reusedCredential
    ? 'reused'
    : sourceSettings.biometricCredentialId
      ? 'needs-registration'
      : 'none'
  return { ok: true, fingerprint, previous: sourceName, backup: exported, biometric }
}
