import { ValidationError } from '../errors'
import { APP_SETTINGS_ID, createDefaultSettings, type AppSettings } from '../models/settings'
import { hashPin, isValidPin, lockoutSeconds, verifyPin } from '../security/pin'
import { defaultContext, guardStorage, type ServiceContext } from './context'
import { updateSettings } from './settingsService'

/** Opções de "Bloquear" (D55), em segundos em segundo plano. */
export const LOCK_DELAYS = [0, 60, 300] as const
export const DEFAULT_LOCK_DELAY = 60

function requirePin(pin: string): void {
  if (!isValidPin(pin)) {
    throw new ValidationError('O PIN tem de ter 4 a 6 números.')
  }
}

function withoutLock(settings: AppSettings): AppSettings {
  const next: AppSettings = { ...settings, pinEnabled: false }
  delete next.pin
  delete next.biometricCredentialId
  delete next.pinFailures
  delete next.pinLockedUntil
  return next
}

/** Liga o bloqueio com um PIN novo, ou troca o PIN (quem chama já confirmou a identidade). */
export async function setPin(
  pin: string,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  requirePin(pin)
  const stored = await hashPin(pin)
  return updateSettings((current) => {
    const next: AppSettings = {
      ...current,
      pinEnabled: true,
      pin: stored,
      lockAfterSeconds: current.lockAfterSeconds ?? DEFAULT_LOCK_DELAY,
    }
    delete next.pinFailures
    delete next.pinLockedUntil
    return next
  }, context)
}

/** Desliga o bloqueio: apaga o PIN e a impressão digital. */
export async function disablePin(context: ServiceContext = defaultContext): Promise<AppSettings> {
  return updateSettings(withoutLock, context)
}

export type PinCheck = { ok: true } | { ok: false; failures: number; waitSeconds: number }

function secondsUntil(until: string | undefined, now: Date): number {
  if (!until) return 0
  return Math.max(0, Math.ceil((new Date(until).getTime() - now.getTime()) / 1000))
}

/** Quanto falta esperar antes de poder tentar o PIN outra vez. */
export function pinWaitSeconds(settings: AppSettings, now: Date): number {
  return secondsUntil(settings.pinLockedUntil, now)
}

/**
 * Confirma o PIN. Erros seguidos ficam guardados (fechar a app não os apaga); a partir do 5.º,
 * é preciso esperar (lockoutSeconds) e durante a espera nem se verifica.
 */
export async function checkPin(
  pin: string,
  context: ServiceContext = defaultContext,
): Promise<PinCheck> {
  const { database } = context
  const now = context.now()
  const settings = (await database.settings.get(APP_SETTINGS_ID)) ?? createDefaultSettings()
  if (!settings.pinEnabled || !settings.pin) return { ok: true }

  const failures = settings.pinFailures ?? 0
  const waiting = pinWaitSeconds(settings, now)
  if (waiting > 0) return { ok: false, failures, waitSeconds: waiting }

  if (await verifyPin(pin, settings.pin)) {
    if (failures > 0 || settings.pinLockedUntil) {
      await updateSettings((current) => {
        const next = { ...current }
        delete next.pinFailures
        delete next.pinLockedUntil
        return next
      }, context)
    }
    return { ok: true }
  }

  const total = failures + 1
  const waitSeconds = lockoutSeconds(total)
  await updateSettings(
    (current) => ({
      ...current,
      pinFailures: total,
      ...(waitSeconds > 0
        ? { pinLockedUntil: new Date(now.getTime() + waitSeconds * 1000).toISOString() }
        : {}),
    }),
    context,
  )
  return { ok: false, failures: total, waitSeconds }
}

/** Guarda (ou remove, com `null`) a impressão digital registada. Só com PIN ligado. */
export async function setBiometricCredential(
  credentialId: string | null,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  return updateSettings((current) => {
    if (credentialId !== null && !current.pinEnabled) {
      throw new ValidationError('Primeiro cria um PIN.')
    }
    const next = { ...current }
    if (credentialId) next.biometricCredentialId = credentialId
    else delete next.biometricCredentialId
    return next
  }, context)
}

export async function setLockDelay(
  seconds: number,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  if (!(LOCK_DELAYS as readonly number[]).includes(seconds)) {
    throw new ValidationError('Opção de bloqueio desconhecida.')
  }
  return updateSettings((current) => ({ ...current, lockAfterSeconds: seconds }), context)
}

/**
 * Apaga todos os dados desta app neste telemóvel (D54): contas, movimentos, orçamentos, dívidas,
 * Xitique, perfil, PIN e configurações. Não se desfaz. A app volta ao primeiro acesso.
 */
export async function eraseAllData(context: ServiceContext = defaultContext): Promise<void> {
  const { database } = context
  await guardStorage(() =>
    database.transaction('rw', database.tables, async () => {
      await Promise.all(database.tables.map((table) => table.clear()))
      await database.settings.put(createDefaultSettings())
    }),
  )
}
