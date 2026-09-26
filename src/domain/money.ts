/**
 * Valores monetários em centavos inteiros (D27): 1 MT = 100 centavos.
 * Nunca guardar nem somar valores decimais.
 */
export type Centavos = number

export function isCentavos(value: unknown): value is Centavos {
  return typeof value === 'number' && Number.isSafeInteger(value)
}
