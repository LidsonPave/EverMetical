/** Etapa 1 — normalizar (SMS §4). */
export interface NormalizedSms {
  /** Texto com espaços arrumados (mantém maiúsculas e acentos, para extrair nomes). */
  text: string
  /** Minúsculas e sem acentos, para procurar palavras. */
  folded: string
}

export const SMS_MAX_LENGTH = 2000

export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function normalizeSms(input: string): NormalizedSms {
  const text = input
    .normalize('NFC')
    .replace(/[  ]/g, ' ')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SMS_MAX_LENGTH)
  return { text, folded: fold(text) }
}
