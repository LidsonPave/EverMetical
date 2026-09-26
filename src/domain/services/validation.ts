import { isLocalDate, isMonth, type LocalDate, type Month } from '../dates'
import { ValidationError } from '../errors'
import { isCentavos, type Centavos } from '../money'

export function requireName(value: string, label: string): string {
  const name = value.trim()
  if (name.length === 0) {
    throw new ValidationError(`${label} não pode ficar vazio.`)
  }
  return name
}

export function requirePositiveAmount(amount: Centavos): Centavos {
  if (!isCentavos(amount) || amount <= 0) {
    throw new ValidationError('O valor tem de ser maior do que zero.')
  }
  return amount
}

export function requireAmount(amount: Centavos): Centavos {
  if (!isCentavos(amount)) {
    throw new ValidationError('O valor não é válido.')
  }
  return amount
}

export function requireDate(date: LocalDate): LocalDate {
  if (!isLocalDate(date)) {
    throw new ValidationError('A data não é válida.')
  }
  return date
}

export function requireMonth(month: Month): Month {
  if (!isMonth(month)) {
    throw new ValidationError('O mês não é válido.')
  }
  return month
}
