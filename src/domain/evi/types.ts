import type { LocalDate } from '../dates'
import type { Centavos } from '../money'

/**
 * Tipos da Evi (D58, docs/EVI_PRODUCT_SPEC.md §6). A Evi descreve mensagens como dados:
 * o texto nunca leva valores "escritos à mão" — os valores são sempre partes `{ money }`
 * calculadas a partir do estado real, e a interface formata-os como no resto da app.
 */

/** Emojis permitidos (EVI §4.1): no máximo um por mensagem. */
export type EviEmoji = '👋' | '👍' | '🎉' | '💡' | '🙂' | '📩'

export type EviTextPart = string | { money: Centavos }
export type EviText = readonly EviTextPart[]

export type ConceptId =
  | 'readyToAssign'
  | 'accountsVsBudgets'
  | 'available'
  | 'target'
  | 'cover'
  | 'transfer'
  | 'debts'
  | 'xitique'

export type EviIntent =
  | { type: 'navigate'; to: string }
  | { type: 'explain'; concept: ConceptId }
  | { type: 'dismiss' }

export interface EviAction {
  label: string
  intent: EviIntent
  /** O que acontece ao tocar (EVI §5.1: a pessoa percebe o efeito antes de tocar). */
  hint?: string
}

export interface EviProgress {
  label: string
  done: number
  total: number
}

export interface EviMessage {
  /** Identificador estável (ex.: 'home.readyToAssign'), usado para "já vi / fechei". */
  id: string
  /**
   * - `situation`: o estado actual e o próximo passo (Início, Orçamentos). Não se fecha.
   * - `tip`: ajuda contextual. Fecha-se e respeita "Dicas da Evi".
   * - `feedback`: resposta a uma acção acabada de fazer.
   * - `empty`: voz da Evi num ecrã ainda vazio.
   */
  kind: 'situation' | 'tip' | 'feedback' | 'empty'
  tone: 'neutral' | 'positive' | 'attention'
  /** O que está a acontecer (título curto). */
  title?: EviText
  /** Texto principal: o próximo passo ou a explicação (≤ 2 frases). */
  text: EviText
  /** Porque é que o passo importa. */
  why?: EviText
  emoji?: EviEmoji
  actions: readonly EviAction[]
  /** Conceito que se pode explicar com ⓘ junto da mensagem. */
  concept?: ConceptId
  progress?: EviProgress
  repeat: 'once' | 'untilChange' | 'always'
  /** Com `untilChange`: quando muda, a mensagem fechada pode voltar. */
  changeKey?: string
}

/** O que a Evi guarda nas configurações (sem dados financeiros). */
export interface EviState {
  /** Mensagens `once` já vistas/fechadas → data. */
  seen: Readonly<Record<string, string>>
  /** Mensagens `untilChange` fechadas → changeKey no momento em que se fechou. */
  dismissed: Readonly<Record<string, string>>
  /** "Dicas da Evi" ligadas (DE9). */
  tips: boolean
}

export const DEFAULT_EVI_STATE: EviState = { seen: {}, dismissed: {}, tips: true }

/** Acontecimentos a que a Evi responde (EVI §7.3). */
export type EviEvent =
  | {
      type: 'recorded'
      kind: 'expense'
      categoryId: string
      amount: Centavos
      date: LocalDate
    }
  | { type: 'recorded'; kind: 'income'; amount: Centavos; date: LocalDate }
  | {
      type: 'recorded'
      kind: 'transfer'
      amount: Centavos
      date: LocalDate
      fromAccountId: string
      toAccountId: string
    }
  | { type: 'edited' }
  | { type: 'deleted' }
