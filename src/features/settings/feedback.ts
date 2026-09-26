/** Para onde vão as opiniões (D54). */
export const SUPPORT_EMAIL = 'everymetical.suporte@gmail.com'
export const FEEDBACK_SUBJECT = 'Opinião sobre o EverMetical'

export interface FeedbackInput {
  message: string
  /** 1 a 5, ou `null` sem nota. */
  rating: number | null
  version: string
}

export function feedbackBody({ message, rating, version }: FeedbackInput): string {
  const stars =
    rating === null ? 'sem nota' : `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating} de 5)`
  return `${message.trim()}\n\nNota: ${stars}\nVersão da app: ${version}`
}

/**
 * Link `mailto:` que abre a app de e-mail da pessoa já preenchida (D54). Sem servidor e sem dados
 * financeiros: só o que a pessoa escreveu, a nota e a versão.
 */
export function buildFeedbackMailto(input: FeedbackInput): string {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(FEEDBACK_SUBJECT)}&body=${encodeURIComponent(feedbackBody(input))}`
}
