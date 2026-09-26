/**
 * Valores monetários em centavos inteiros (D27): 1 MT = 100 centavos.
 * Nunca guardar nem somar valores decimais.
 */
export type Centavos = number

export function isCentavos(value: unknown): value is Centavos {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

/**
 * Converte o que o utilizador escreve num valor em centavos. Aceita "2000", "2 000",
 * "1.500" (milhares), "150,50" ou "150.50" e o sufixo "MT". Devolve `null` se não for válido.
 */
export function parseMoneyInput(text: string): Centavos | null {
  const cleaned = text.replace(/mt/gi, '').replace(/[\s\u00a0]/g, '')
  const decimal = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(cleaned)
  const grouped = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(cleaned)
  const match = decimal ?? grouped
  if (!match) {
    return null
  }
  const units = Number((match[1] ?? '').replace(/\./g, ''))
  const cents = Number((match[2] ?? '').padEnd(2, '0'))
  const value = units * 100 + cents
  return Number.isSafeInteger(value) ? value : null
}

/**
 * Apresenta um valor em meticais: "5 000 MT", "5 000,50 MT", "−200 MT".
 * Espaço fixo nos milhares e antes de "MT"; centavos só quando existem (proposta D27-b).
 */
export function formatMoney(value: Centavos): string {
  const sign = value < 0 ? '\u2212' : ''
  const absolute = Math.abs(value)
  const units = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
  const cents = absolute % 100
  const decimals = cents === 0 ? '' : `,${String(cents).padStart(2, '0')}`
  return `${sign}${units}${decimals}\u00a0MT`
}

/** Valor para pôr num campo de texto editável: "1800", "150,50", "-200" (sem "MT" nem espaços). */
export function formatMoneyInput(value: Centavos): string {
  const sign = value < 0 ? '-' : ''
  const absolute = Math.abs(value)
  const cents = absolute % 100
  return `${sign}${Math.floor(absolute / 100)}${cents === 0 ? '' : `,${String(cents).padStart(2, '0')}`}`
}
