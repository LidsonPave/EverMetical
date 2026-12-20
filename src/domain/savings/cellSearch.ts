import { parseMoneyInput, type Centavos } from '../money'
import type { CellState } from './savingsSummary'

export type CellFilter = 'all' | 'pending' | 'paid'

/** O que se procura: um número de quadrado, um valor, ou os dois (ex.: "50" pode ser ambos). */
export interface CellQuery {
  number: number | null
  amount: Centavos | null
}

/**
 * Lê o que o utilizador escreveu: "12", "#12", "quadrado 12", "50", "50 MT", "1 500,50".
 * Devolve `null` quando não há nada escrito (mostra todos os quadrados).
 */
export function parseCellQuery(text: string): CellQuery | null {
  const cleaned = text
    .toLowerCase()
    .replace(/quadrado|n\.?[ºo°]|#|meticais?|\bmt\b/g, '')
    .replace(/[\s\u00a0]/g, '')
  if (cleaned === '') return null
  return {
    number: /^\d+$/.test(cleaned) ? Number(cleaned) : null,
    amount: parseMoneyInput(cleaned),
  }
}

/** Quadrados cujo número ou valor é exactamente o procurado. Texto inválido não encontra nada. */
export function searchCells(cells: readonly CellState[], text: string): CellState[] {
  const query = parseCellQuery(text)
  if (query === null) return [...cells]
  return cells.filter(
    (state) =>
      (query.number !== null && state.number === query.number) ||
      (query.amount !== null && state.cell.amount === query.amount),
  )
}

export function filterCells(cells: readonly CellState[], filter: CellFilter): CellState[] {
  if (filter === 'all') return [...cells]
  return cells.filter((state) => (filter === 'paid' ? state.paid : !state.paid))
}

export interface CellCounts {
  all: number
  pending: number
  paid: number
}

export function countCells(cells: readonly CellState[]): CellCounts {
  const paid = cells.filter((state) => state.paid).length
  return { all: cells.length, pending: cells.length - paid, paid }
}
