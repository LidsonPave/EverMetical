import {
  APP_SETTINGS_ID,
  createDefaultSettings,
  type AppSettings,
  type ThemePreference,
} from '../models/settings'
import { ValidationError } from '../errors'
import { defaultContext, guardStorage, type ServiceContext } from './context'

/** Tamanho máximo do nome no perfil. */
export const NAME_MAX_LENGTH = 40

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark']

/** Lê, altera e grava as configurações numa transacção. */
export async function updateSettings(
  change: (current: AppSettings) => AppSettings,
  context: ServiceContext,
): Promise<AppSettings> {
  const { database } = context
  return guardStorage(() =>
    database.transaction('rw', database.settings, async () => {
      const current = (await database.settings.get(APP_SETTINGS_ID)) ?? createDefaultSettings()
      const updated = change(current)
      await database.settings.put(updated)
      return updated
    }),
  )
}

/** Muda o nome do perfil; vazio remove-o (o Início volta a mostrar o lema). */
export async function updateDisplayName(
  name: string,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  const trimmed = name.trim()
  if (trimmed.length > NAME_MAX_LENGTH) {
    throw new ValidationError(`O nome pode ter no máximo ${NAME_MAX_LENGTH} letras.`)
  }
  return updateSettings((current) => {
    const next: AppSettings = { ...current }
    if (trimmed) next.displayName = trimmed
    else delete next.displayName
    return next
  }, context)
}

/** Tamanho máximo da foto guardada (a app reduz a imagem antes; isto é só uma protecção). */
export const AVATAR_MAX_LENGTH = 400_000

/** Guarda ou remove (`null`) a foto do perfil. Nunca sai do telemóvel. */
export async function updateAvatar(
  dataUrl: string | null,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  if (
    dataUrl !== null &&
    (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) || dataUrl.length > AVATAR_MAX_LENGTH)
  ) {
    throw new ValidationError('Não foi possível usar esta imagem. Escolhe outra foto.')
  }
  return updateSettings((current) => {
    const next: AppSettings = { ...current }
    if (dataUrl) next.avatar = dataUrl
    else delete next.avatar
    return next
  }, context)
}

/** Tema escolhido nas Configurações (D25). */
export async function updateTheme(
  theme: ThemePreference,
  context: ServiceContext = defaultContext,
): Promise<AppSettings> {
  if (!THEMES.includes(theme)) {
    throw new ValidationError('Tema desconhecido.')
  }
  return updateSettings((current) => ({ ...current, theme }), context)
}
