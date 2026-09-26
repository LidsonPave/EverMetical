import type { OnboardingAnswers } from '../onboarding/suggestions'

/** Tema da aplicação (D25): automático segue o tema do telemóvel. */
export type ThemePreference = 'system' | 'light' | 'dark'

export const APP_SETTINGS_ID = 'app'

/**
 * Configurações da aplicação (docs/DATABASE.md — AppSettings).
 * O campo `preferences` entra quando o seu conteúdo for definido.
 */
export interface AppSettings {
  id: typeof APP_SETTINGS_ID
  theme: ThemePreference
  pinEnabled: boolean
  onboardingCompleted: boolean
  /** Nome opcional do utilizador (D47 §6). */
  displayName?: string
  /** Foto do perfil (D54): imagem pequena em data URL, guardada só neste telemóvel. */
  avatar?: string
  /** Respostas de "Ajuda-me a escolher", sem valores financeiros (D47 §5). */
  onboardingAnswers?: OnboardingAnswers
}

export function createDefaultSettings(): AppSettings {
  return {
    id: APP_SETTINGS_ID,
    theme: 'system',
    pinEnabled: false,
    onboardingCompleted: false,
  }
}
