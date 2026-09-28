import type { AccountType } from '../models/account'
import type { ProviderId, SmsOperation } from './types'

/**
 * Operadores (SMS §13). Um operador novo = uma definição + testes com amostras reais.
 * **Sem templates inventados:** a lista `templates` só recebe padrões tirados de SMS reais
 * anonimizados (DS1). Até lá, o parser genérico faz o trabalho, com confiança limitada.
 */
export interface SmsTemplate {
  id: string
  operation: SmsOperation
  /** Grupos nomeados: amount, fee, balance, name, phone, ref, date, time. */
  pattern: RegExp
}

export interface ProviderDefinition {
  id: Exclude<ProviderId, 'unknown'>
  name: string
  accountType: AccountType
  /** Palavras (texto sem acentos, minúsculas) que identificam o operador. */
  keywords: readonly RegExp[]
  templates: readonly SmsTemplate[]
}

export const PROVIDERS: readonly ProviderDefinition[] = [
  { id: 'mpesa', name: 'M-Pesa', accountType: 'mpesa', keywords: [/\bm-?pesa\b/], templates: [] },
  { id: 'emola', name: 'e-Mola', accountType: 'emola', keywords: [/\be-?mola\b/], templates: [] },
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
