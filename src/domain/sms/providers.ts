import type { AccountType } from '../models/account'
import { EMOLA_CREDELEC, MPESA_RECEIVED, type SmsTemplate } from './templates'
import type { ProviderId } from './types'

export type { SmsTemplate } from './templates'

/**
 * Operadores (SMS §13). Um operador novo = uma definição + testes com amostras reais.
 * **Sem templates inventados:** `templates` só recebe padrões tirados de SMS reais (DS1, D62).
 * Sem template, o parser genérico faz o trabalho, com confiança limitada.
 */
export interface ProviderDefinition {
  id: Exclude<ProviderId, 'unknown'>
  name: string
  accountType: AccountType
  /** Palavras (texto sem acentos, minúsculas) que identificam o operador. */
  keywords: readonly RegExp[]
  templates: readonly SmsTemplate[]
}

export const PROVIDERS: readonly ProviderDefinition[] = [
  {
    id: 'mpesa',
    name: 'M-Pesa',
    accountType: 'mpesa',
    keywords: [/\bm-?pesa\b/],
    templates: [MPESA_RECEIVED],
  },
  {
    id: 'emola',
    name: 'e-Mola',
    accountType: 'emola',
    keywords: [/\be-?mola\b/],
    templates: [EMOLA_CREDELEC],
  },
  { id: 'mkesh', name: 'mKesh', accountType: 'mkesh', keywords: [/\bm-?kesh\b/], templates: [] },
  {
    id: 'bank',
    name: 'Banco',
    accountType: 'bank',
    keywords: [/\bbanco\b/, /\bconta (?:n[.ºo]*|numero)\b/, /\bcartao\b/, /\bmultibanco\b/],
    templates: [],
  },
]

export function providerById(id: ProviderId): ProviderDefinition | undefined {
  return PROVIDERS.find((provider) => provider.id === id)
}

/** Etapa 2 — operador pelas palavras do texto. */
export function detectProvider(folded: string): ProviderId {
  return (
    PROVIDERS.find((provider) => provider.keywords.some((regex) => regex.test(folded)))?.id ??
    'unknown'
  )
}

/** Um template real que reconhece o texto inteiro, e o operador a que pertence. */
export function detectTemplate(text: string): {
  provider: ProviderDefinition
  template: SmsTemplate
  groups: Record<string, string | undefined>
} | null {
  for (const provider of PROVIDERS) {
    for (const template of provider.templates) {
      const groups = template.pattern.exec(text)?.groups
      if (groups) return { provider, template, groups: { ...groups } }
    }
  }
  return null
}
