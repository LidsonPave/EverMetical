/** Data de calendário local no formato 'AAAA-MM-DD' (o dia em que o movimento aconteceu). */
export type LocalDate = string

/** Mês no formato 'AAAA-MM'. */
export type Month = string

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0')
}

/** Converte um instante para a data local do dispositivo (não UTC). */
export function toLocalDate(date: Date): LocalDate {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function isLocalDate(value: string): boolean {
  const match = LOCAL_DATE_PATTERN.exec(value)
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function isMonth(value: string): boolean {
  const match = MONTH_PATTERN.exec(value)
  if (!match) {
    return false
  }
  const month = Number(match[2])
  return month >= 1 && month <= 12
}

export function monthOf(date: LocalDate): Month {
  if (!isLocalDate(date)) {
    throw new RangeError(`Data inválida: ${date}`)
  }
  return date.slice(0, 7)
}

export function addMonths(month: Month, amount: number): Month {
  if (!isMonth(month) || !Number.isInteger(amount)) {
    throw new RangeError(`Mês ou quantidade inválidos: ${month}, ${amount}`)
  }
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + amount
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`
}

/** Número de meses de `from` até `to` (negativo se `to` for anterior). */
export function monthsBetween(from: Month, to: Month): number {
  if (!isMonth(from) || !isMonth(to)) {
    throw new RangeError(`Mês inválido: ${from}, ${to}`)
  }
  const index = (month: Month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7))
  return index(to) - index(from)
}

/** Um movimento é futuro se a sua data for posterior a hoje (D22, RO-08). */
export function isFutureDate(date: LocalDate, today: LocalDate): boolean {
  return date > today
}

/** Soma (ou subtrai) dias a uma data local. */
export function addDays(date: LocalDate, amount: number): LocalDate {
  if (!isLocalDate(date) || !Number.isInteger(amount)) {
    throw new RangeError(`Data ou quantidade inválidas: ${date}, ${amount}`)
  }
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return toLocalDate(new Date(year, month - 1, day + amount))
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

/** "Hoje", "Ontem", "Amanhã" ou "26 de Setembro" (com o ano só quando não é o ano actual). */
export function formatDayLabel(date: LocalDate, today: LocalDate): string {
  if (date === today) return 'Hoje'
  if (date === addDays(today, -1)) return 'Ontem'
  if (date === addDays(today, 1)) return 'Amanhã'
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const label = `${day} de ${MONTH_NAMES[month - 1] ?? ''}`
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} de ${year}`
}

/** "Setembro de 2026". */
export function formatMonthLabel(month: Month): string {
  if (!isMonth(month)) {
    throw new RangeError(`Mês inválido: ${month}`)
  }
  return `${MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? ''} de ${month.slice(0, 4)}`
}

/** Só o nome do mês: "Setembro". */
export function formatMonthName(month: Month): string {
  if (!isMonth(month)) {
    throw new RangeError(`Mês inválido: ${month}`)
  }
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? ''
}

/** Dias de `from` até `to` (negativo se `to` for anterior). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  if (!isLocalDate(from) || !isLocalDate(to)) {
    throw new RangeError(`Data inválida: ${from}, ${to}`)
  }
  const toTime = (date: LocalDate) => {
    const [year, month, day] = date.split('-').map(Number) as [number, number, number]
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((toTime(to) - toTime(from)) / 86_400_000)
}

/** Soma meses a uma data, mantendo o dia (ou o último dia do mês, se não existir). */
export function addMonthsToDate(date: LocalDate, amount: number): LocalDate {
  if (!isLocalDate(date) || !Number.isInteger(amount)) {
    throw new RangeError(`Data ou quantidade inválidas: ${date}, ${amount}`)
  }
  const month = addMonths(monthOf(date), amount)
  const [year, monthNumber] = month.split('-').map(Number) as [number, number]
  const lastDay = new Date(year, monthNumber, 0).getDate()
  const day = Math.min(Number(date.slice(8, 10)), lastDay)
  return `${month}-${String(day).padStart(2, '0')}`
}
