import type { LocalDate } from '../dates'
import type { Centavos } from '../money'

/**
 * Financial SMS Parser (D59, docs/SMS_PARSER_SPEC.md). Estruturas de dados puras: o parser
 * devolve uma proposta; nunca grava nem fala com a pessoa.
 */

export type ProviderId = 'mpesa' | 'emola' | 'mkesh' | 'bank' | 'unknown'

export type SmsOperation =
  | 'payment'
  | 'merchant_payment'
  | 'utility_electricity'
  | 'utility_water'
  | 'airtime'
  | 'data'
  | 'received'
  | 'sent'
  | 'own_transfer'
  | 'withdrawal'
  | 'deposit'
  | 'non_financial'
  | 'unknown'

export type Direction = 'in' | 'out' | 'unknown'

/** Serviços reconhecidos (sugerem uma intenção de categoria). */
export type SmsService =
  | 'electricity'
  | 'water'
  | 'airtime'
  | 'data'
  | 'health'
  | 'education'
  | 'transport'
  | 'food'

/** Intenção de categoria; resolvida para as categorias que a pessoa tem (SMS §8). */
export type CategoryIntent =
  | 'utilities'
  | 'communication'
  | 'health'
  | 'education'
  | 'transport'
  | 'food'

export type FieldSource = 'sms' | 'template' | 'learned' | 'service' | 'default' | 'user'
export type Certainty = 'certain' | 'likely' | 'guess'

/** Um campo da proposta, com a sua origem e certeza (SMS §6.1). */
export interface Field<T> {
  value: T | null
  source: FieldSource
  certainty: Certainty
}

export type Confidence = 'high' | 'medium' | 'low' | 'none'

export interface AmountCandidate {
  value: Centavos
  role: 'main' | 'fee' | 'balance'
  /** O texto tinha separadores ambíguos (ex.: "1.5MT"). */
  ambiguous: boolean
  index: number
}

/** Etapas 1–8: só dependem do texto (SMS §4). */
export interface SmsExtraction {
  provider: ProviderId
  /** Um template real do operador casou com o SMS inteiro (D62): pode chegar a confiança alta. */
  templateId: string | null
  /**
   * Só a estrutura do operador casou (cabeçalho, referência, data, saldo — tirados de amostras
   * reais), com uma frase do meio ainda sem amostra (D63). Lida pelas palavras-chave; nunca alta.
   */
  familyId: string | null
  operation: SmsOperation
  direction: Direction
  amounts: AmountCandidate[]
  date: LocalDate | null
  time: string | null
  counterpartyName: string | null
  /** Número moçambicano normalizado (9 dígitos). Só na memória; nunca é gravado. */
  counterpartyPhone: string | null
  /** Referência da transacção. Só na memória; guarda-se apenas o hash (SMS §10). */
  reference: string | null
  service: SmsService | null
  /** O texto parece conter mais do que um SMS. */
  multiple: boolean
}

export type MovementKind = 'expense' | 'income' | 'transfer'

/** O que falta decidir antes de confirmar (a Evi pergunta — P3). */
export type Ambiguity =
  | { kind: 'receivedFrom' }
  | { kind: 'sentTo' }
  | { kind: 'depositBy' }
  | { kind: 'account' }
  | { kind: 'toAccount' }
  | { kind: 'category'; missingIntent: CategoryIntent | null }
  | { kind: 'origin' }
  | { kind: 'date'; reason: 'missing' | 'future' | 'old' }
  | { kind: 'amount' }

/** Etapas 9–12: a proposta, já ligada às contas e categorias da pessoa. */
export interface SmsProposal {
  extraction: SmsExtraction
  kind: Field<MovementKind>
  amount: Field<number>
  fee: Field<number>
  balance: Field<number>
  date: Field<LocalDate>
  accountId: Field<string>
  toAccountId: Field<string>
  categoryId: Field<string>
  categoryIntent: CategoryIntent | null
  /** Receita: origem sugerida só por preferência aprendida (D61); senão pergunta-se (DE8). */
  originId: Field<string>
  /** Resposta habitual da pessoa à pergunta de tipo (D61). Só destaca uma opção; não responde. */
  suggestedKind: MovementKind | null
  description: Field<string>
  confidence: Confidence
  ambiguities: Ambiguity[]
  /** Parecido com um movimento já registado (sem referência). */
  similar: { date: LocalDate } | null
}
