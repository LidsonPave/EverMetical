/**
 * Cores dos quadrados pagos: verde, azul, roxo, laranja, rosa e turquesa. Todas têm contraste
 * suficiente com o visto branco, no tema claro e no escuro.
 */
export const CELL_PALETTE = [
  { name: 'verde', hex: '#15803d' },
  { name: 'azul', hex: '#1d4ed8' },
  { name: 'roxo', hex: '#7e22ce' },
  { name: 'laranja', hex: '#c2410c' },
  { name: 'rosa', hex: '#be185d' },
  { name: 'turquesa', hex: '#0f766e' },
] as const

/**
 * Cor do quadrado `position` (0, 1, 2…). Determinística, para os quadrados vizinhos não terem a
 * mesma cor e para a cor ser sempre a mesma. É guardada no quadrado ao criar o desafio.
 */
export function colorForPosition(position: number): number {
  const size = CELL_PALETTE.length
  return (position * 5 + Math.floor(position / size) * 2) % size
}

export function isPaletteIndex(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < CELL_PALETTE.length
  )
}
