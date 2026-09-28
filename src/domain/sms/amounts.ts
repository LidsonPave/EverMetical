import type { Centavos } from '../money'
import type { AmountCandidate } from './types'

/**
 * Etapa 4 — valores (SMS §9). Só conta como valor um número com marca de moeda (MT, MZN,
 * meticais): "1GB" ou um código de 6 dígitos nunca são valores.
 */

const NUMBER = String.raw`\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`
const CURRENCY = String.raw`(?:mzn|mts?|meticais)\b`
const AFTER = new RegExp(String.raw`(${NUMBER})\s?${CURRENCY}`, 'gi')
const BEFORE = new RegExp(String.raw`\b(?:mzn|mts?)\.?\s?(${NUMBER})`, 'gi')

/**
 * Converte um número de SMS em centavos. Regra dos separadores: com dois tipos, o último é o
 * decimal; com um só, seguido de exactamente 2 dígitos é decimal, de 3 é milhar; outros casos são
 * ambíguos.
 */
export function parseSmsAmount(token: string): { value: Centavos; ambiguous: boolean } | null {
  const clean = token.replace(/\s/g, ' ').trim()
  const separators = [...clean.matchAll(/[ .,]/g)].map((match) => ({
    char: match[0],
    index: match.index,
  }))
  const digits = (text: string) => text.replace(/[^\d]/g, '')
  if (separators.length === 0) {
    return /^\d+$/.test(clean) ? { value: Number(clean) * 100, ambiguous: false } : null
  }
  const last = separators[separators.length - 1]
  if (!last) return null
  const kinds = new Set(separators.map((item) => item.char))
  const after = clean.slice(last.index + 1)
  let decimalIndex: number | null
  let ambiguous = false
  if (kinds.size > 1) {
    decimalIndex = last.char === ' ' ? null : last.index
  } else if (last.char !== ' ' && after.length === 2 && separators.length === 1) {
    decimalIndex = last.index
  } else if (after.length === 3) {
    decimalIndex = null
  } else if (last.char !== ' ' && separators.length === 1) {
    // "1.5": nem 2 nem 3 dígitos depois do separador.
    ambiguous = true
    decimalIndex = last.index
  } else {
    return null
  }
  const whole = digits(decimalIndex === null ? clean : clean.slice(0, decimalIndex))
  const cents = decimalIndex === null ? '0' : digits(clean.slice(decimalIndex + 1)).padEnd(2, '0')
  if (whole === '' || cents.length > 2) return null
  const value = Number(whole) * 100 + Number(cents)
  return Number.isSafeInteger(value) ? { value, ambiguous } : null
}

const FEE_WORDS = /(taxa|comissao|custo|tarifa|encargo)s?\W{0,3}(?:de\W{0,3})?$/
// "Saldo: 0.50 MT", "novo saldo M-Pesa e de 131.00MT" (o nome do operador pode vir no meio).
const BALANCE_WORDS =
  /(saldo|disponivel)(?: actual| atual| novo)?(?: (?:m-?pesa|e-?mola|m-?kesh))?(?: e)?\W{0,3}(?:de\W{0,3}|e\W{0,3})?$/

/** Todos os valores com moeda e o papel de cada um, pelas palavras que vêm antes. */
export function extractAmounts(text: string, folded: string): AmountCandidate[] {
  const found = new Map<number, AmountCandidate>()
  for (const regex of [AFTER, BEFORE]) {
    regex.lastIndex = 0
    for (const match of text.matchAll(regex)) {
      const token = match[1]
      if (token === undefined) continue
      const parsed = parseSmsAmount(token)
      if (!parsed || parsed.value === 0) continue
      const index = match.index
      const before = folded.slice(Math.max(0, index - 30), index).trimEnd()
      const role = BALANCE_WORDS.test(before) ? 'balance' : FEE_WORDS.test(before) ? 'fee' : 'main'
      if (!found.has(index)) {
        found.set(index, { value: parsed.value, role, ambiguous: parsed.ambiguous, index })
      }
    }
  }
  return [...found.values()].sort((a, b) => a.index - b.index)
}
