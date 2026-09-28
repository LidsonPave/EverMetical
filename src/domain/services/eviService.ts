import { DEFAULT_EVI_STATE, type EviMessage, type EviState } from '../evi/types'
import type { AppSettings } from '../models/settings'
import { defaultContext, timestampOf, type ServiceContext } from './context'
import { updateSettings } from './settingsService'

/** Estado da Evi guardado nas configurações (ou o estado inicial). */
export function eviStateOf(settings: Pick<AppSettings, 'evi'> | null | undefined): EviState {
  return settings?.evi ?? DEFAULT_EVI_STATE
}

/** Fecha uma dica: `once` não volta; `untilChange` só volta quando o valor mudar (EVI §8). */
export async function dismissEviMessage(
  message: Pick<EviMessage, 'id' | 'repeat' | 'changeKey'>,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  const stamp = timestampOf(context)
  return updateSettings((current) => {
    const evi = eviStateOf(current)
    const next: EviState =
      message.repeat === 'untilChange'
        ? { ...evi, dismissed: { ...evi.dismissed, [message.id]: message.changeKey ?? '' } }
        : { ...evi, seen: { ...evi.seen, [message.id]: stamp } }
    return { ...current, evi: next }
  }, context)
}

/** Liga ou desliga as "Dicas da Evi" (DE9). */
export async function setEviTips(
  enabled: boolean,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  return updateSettings(
    (current) => ({ ...current, evi: { ...eviStateOf(current), tips: enabled } }),
    context,
  )
}

/** "Mostrar outra vez as dicas": esquece o que já foi visto e fechado. */
export async function resetEviTips(context: ServiceContext = defaultContext): Promise<AppSettings> {
  return updateSettings(
    (current) => ({ ...current, evi: { ...eviStateOf(current), seen: {}, dismissed: {} } }),
    context,
  )
}
