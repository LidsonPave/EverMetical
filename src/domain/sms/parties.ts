/** Etapa 6 — contraparte, telefone e referência (SMS §4). Ficam só na memória. */

const PHONE = /(?:\+?258[\s-]?)?\b(8[2-7]\d{7})\b/

/** Número moçambicano (9 dígitos, começa por 82–87). */
export function extractPhone(text: string): string | null {
  return PHONE.exec(text)?.[1] ?? null
}

/** "84•••••12": para mostrar sem expor o número inteiro. */
export function maskPhone(phone: string): string {
  return `${phone.slice(0, 2)}•••••${phone.slice(-2)}`
}

const REFERENCE_KEY =
  /\b(?:ref(?:erencia)?|id(?: da transacao)?|transacao|codigo|txn|tid)\.?\s*(?:n[.ºo]*\s*)?[:#-]?\s*([a-z0-9]{6,20})\b/i

/** Código da transacção: depois de "Ref", "ID", "Transação"… ou um código de letras e números. */
export function extractReference(text: string, folded: string): string | null {
  const keyed = REFERENCE_KEY.exec(folded)
  if (keyed?.[1] && /\d/.test(keyed[1])) {
    const start = keyed.index + keyed[0].length - keyed[1].length
    return text.slice(start, start + keyed[1].length).toUpperCase()
  }
  const code = /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,14}\b/.exec(text)
  return code?.[0] ?? null
}

const NOT_NAMES = new Set(['MT', 'MZN', 'SALDO', 'TAXA', 'REF', 'ID', 'CONTA', 'M-PESA', 'MPESA'])

/** Nome depois de "para", "a" ou "de" (ex.: "a FARMACIA X", "de NOME"). Pista fraca. */
export function extractCounterparty(text: string): string | null {
  const match =
    /\b(?:para|a|de|do|da)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ'&-]*(?:\s+[A-ZÀ-Ý0-9][A-Za-zÀ-ÿ0-9'&-]*){0,4})/.exec(
      text,
    )
  const name = match?.[1]?.trim()
  if (!name) return null
  const words: string[] = []
  for (const word of name.split(/\s+/)) {
    // Pára no primeiro número (telefone, conta, valor): não faz parte do nome.
    if (/\d/.test(word)) break
    if (!NOT_NAMES.has(word.toUpperCase().replace(/[.,;:]+$/, ''))) words.push(word)
  }
  const cleaned = words.join(' ').replace(/[.,;:]+$/, '')
  return cleaned.length >= 2 && !/^\d+$/.test(cleaned) ? cleaned : null
}
