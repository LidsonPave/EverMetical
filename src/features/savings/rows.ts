import { parseMoneyInput, type Centavos } from '../../domain/money'

/** Uma linha do editor: `id` presente = quadrado que já existe; `locked` = já está pago. */
export interface CellRow {
  key: string
  id?: string
  text: string
  locked?: boolean
}

/** Valores das linhas; `null` se alguma estiver vazia ou inválida. */
export function parseRows(rows: readonly CellRow[]): Centavos[] | null {
  const values = rows.map((row) => parseMoneyInput(row.text))
  return values.every((value): value is number => value !== null && value > 0)
    ? (values as Centavos[])
    : null
}

let rowCounter = 0
export function newRow(text = ''): CellRow {
  rowCounter += 1
  return { key: `novo-${rowCounter}`, text }
}
