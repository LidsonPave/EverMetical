import { isLocalDate, type LocalDate } from '../dates'

/** Etapa 5 — data e hora (SMS §4). Só formatos claros; sem data, fica `null`. */

const MONTHS: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function build(year: number, month: number, day: number): LocalDate | null {
  const full = year < 100 ? 2000 + year : year
  const date = `${full}-${pad(month)}-${pad(day)}`
  return isLocalDate(date) ? date : null
}

export function extractDateTime(folded: string): { date: LocalDate | null; time: string | null } {
  let date: LocalDate | null = null
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(folded)
  const numeric = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(folded)
  const named = /\b(\d{1,2})(?: de)? ([a-z]{3,9})\.?(?: de)? (\d{4})\b/.exec(folded)
  if (iso) date = build(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  else if (numeric) date = build(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]))
  else if (named) {
    const month = MONTHS[named[2] ?? '']
    if (month) date = build(Number(named[3]), month, Number(named[1]))
  }
  const clock = /\b([01]?\d|2[0-3])[:h]([0-5]\d)(?::[0-5]\d)?\b(?: ?([ap]m)\b)?/.exec(folded)
  const time = clock
    ? (to24h(`${clock[1]}:${clock[2]}`, clock[3]) ?? `${pad(Number(clock[1]))}:${clock[2]}`)
    : null
  return { date, time }
}

/** "28/9/26" ou "26/09/2026" (dia/mês/ano, como nos SMS de Moçambique). */
export function dateFromDmy(value: string): LocalDate | null {
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(value.trim())
  return parts ? build(Number(parts[3]), Number(parts[2]), Number(parts[1])) : null
}

/** "11:09" + "PM" → "23:09"; "12:05 AM" → "00:05". Sem AM/PM, fica como está. */
export function to24h(clock: string, ampm?: string): string | null {
  const parts = /^(\d{1,2}):(\d{2})$/.exec(clock.trim())
  if (!parts) return null
  let hour = Number(parts[1])
  const minute = Number(parts[2])
  const suffix = ampm?.toUpperCase()
  if (suffix === 'AM' || suffix === 'PM') {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (suffix === 'PM' ? 12 : 0)
  }
  if (hour > 23 || minute > 59) return null
  return `${pad(hour)}:${pad(minute)}`
}
