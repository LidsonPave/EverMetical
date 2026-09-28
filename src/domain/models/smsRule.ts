/**
 * Preferência aprendida no Colar SMS (D61). Não guarda o SMS: só uma chave curta (nome do
 * comerciante/pessoa normalizado, ou o serviço), o que a pessoa escolheu e quantas vezes seguidas.
 */
export interface SmsRule {
  id: string
  /** O que a preferência sugere. */
  kind: 'category' | 'origin' | 'movement'
  /** De onde vem a chave. */
  keyType: 'counterparty' | 'service'
  /** Nome normalizado (minúsculas, sem acentos) ou id do serviço (ex.: 'electricity'). */
  key: string
  /** O que aparece nas Configurações (ex.: "FARMACIA X", "Energia"). */
  label: string
  /** categoryId, ou 'expense' | 'income' | 'transfer' para `movement`. */
  value: string
  /** Confirmações seguidas com este mesmo valor. */
  streak: number
  updatedAt: string
}
