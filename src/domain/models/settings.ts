import type { OnboardingAnswers } from '../onboarding/suggestions'
import type { EviState } from '../evi/types'
import type { StoredPin } from '../security/pin'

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
  /** PIN da app, cifrado (D55). Existe sempre que `pinEnabled`. */
  pin?: StoredPin
  /** Impressão digital / bloqueio do telemóvel (WebAuthn), ligada ao PIN (D55). */
  biometricCredentialId?: string
  /** Segundos em segundo plano até bloquear: 0, 60 (por defeito) ou 300 (D55). */
  lockAfterSeconds?: number
  /** Tentativas erradas seguidas e até quando é preciso esperar (sobrevive a fechar a app). */
  pinFailures?: number
  pinLockedUntil?: string
  /** Quando foi feita a última cópia de segurança (D56). */
  lastBackupAt?: string
  /** O que a Evi já mostrou/foi fechado e se as dicas estão ligadas (D58, EVI §8). */
  evi?: EviState
  /** Sugestões personalizadas do Colar SMS (D61). Sem valor = ligadas. */
  smsLearning?: boolean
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
