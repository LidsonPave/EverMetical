import { ValidationError } from '../errors'
import { formatMoney, isCentavos, type Centavos } from '../money'

/** Máximo de quadrados num desafio: mais do que isto deixa a grelha injogável num telemóvel. */
export const MAX_CELLS = 366

/** 1 MT em centavos: a unidade do modo progressivo. */
const UNIT: Centavos = 100

function requireTarget(target: Centavos): void {
  if (!isCentavos(target) || target <= 0) {
    throw new ValidationError('A meta tem de ser maior do que zero.')
  }
}

function sum(values: readonly Centavos[]): Centavos {
  return values.reduce((total, value) => total + value, 0)
}

/**
 * Modo A. Quadrados de 1 MT, 2 MT, 3 MT… enquanto a soma couber na meta. O que sobra junta-se ao
 * último quadrado, para a soma ser exactamente a meta e não ficar um quadrado pequeno e repetido.
 */
export function progressiveAmounts(target: Centavos): Centavos[] {
  requireTarget(target)
  const amounts: Centavos[] = []
  let total = 0
  for (let step = 1; total + step * UNIT <= target; step += 1) {
    amounts.push(step * UNIT)
    total += step * UNIT
    if (amounts.length > MAX_CELLS) break
  }
  if (amounts.length > MAX_CELLS) {
    throw new ValidationError(
      `Com esta meta o modo progressivo teria mais de ${MAX_CELLS} quadrados. ` +
        'Escolhe uma meta mais pequena ou o modo de valor fixo.',
    )
  }
  if (amounts.length === 0) return [target]
  amounts[amounts.length - 1] = (amounts.at(-1) ?? 0) + (target - total)
  return amounts
}

/**
 * Modo C. Todos os quadrados com o mesmo valor; se a divisão não for exacta, o último fica com o
 * que falta (nunca é maior do que o valor fixo).
 */
export function fixedAmounts(target: Centavos, fixed: Centavos): Centavos[] {
  requireTarget(target)
  if (!isCentavos(fixed) || fixed <= 0) {
    throw new ValidationError('O valor de cada quadrado tem de ser maior do que zero.')
  }
  const count = Math.ceil(target / fixed)
  if (count > MAX_CELLS) {
    throw new ValidationError(
      `Com este valor seriam precisos ${count} quadrados e o máximo é ${MAX_CELLS}. ` +
        'Aumenta o valor de cada quadrado.',
    )
  }
  const amounts = Array.from({ length: count }, () => fixed)
  amounts[count - 1] = target - fixed * (count - 1)
  return amounts
}

/**
 * Modo B. Valores à escolha. Cada um tem de ser positivo e a soma nunca pode passar a meta; pode
 * ficar abaixo (o desafio só conclui quando a poupança chegar à meta).
 */
export function validateCustomAmounts(amounts: readonly Centavos[], target: Centavos): Centavos[] {
  requireTarget(target)
  if (amounts.length === 0) {
    throw new ValidationError('Acrescenta pelo menos um quadrado.')
  }
  if (amounts.length > MAX_CELLS) {
    throw new ValidationError(`O máximo é ${MAX_CELLS} quadrados.`)
  }
  if (amounts.some((value) => !isCentavos(value) || value <= 0)) {
    throw new ValidationError('Cada quadrado tem de ter um valor maior do que zero.')
  }
  const total = sum(amounts)
  if (total > target) {
    throw new ValidationError(
      `Os quadrados somam ${formatMoney(total)}, mais do que a meta de ${formatMoney(target)}.`,
    )
  }
  return [...amounts]
}

/** Quanto da meta ainda não está distribuído por quadrados (só pode ser > 0 no modo B). */
export function unallocatedAmount(target: Centavos, amounts: readonly Centavos[]): Centavos {
  return Math.max(0, target - sum(amounts))
}
