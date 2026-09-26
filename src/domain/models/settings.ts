/** Tema da aplicação. O tema escuro depende da D25. */
export type ThemePreference = 'light'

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
}

export function createDefaultSettings(): AppSettings {
  return {
    id: APP_SETTINGS_ID,
    theme: 'light',
    pinEnabled: false,
    onboardingCompleted: false,
  }
}
