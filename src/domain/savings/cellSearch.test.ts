import { describe, expect, it } from 'vitest'
import { countCells, filterCells, parseCellQuery, searchCells } from './cellSearch'
import type { CellState } from './savingsSummary'

function cells(amounts: number[], paidNumbers: number[] = []): CellState[] {
  return amounts.map((amount, index) => ({
    cell: { id: `c${index + 1}`, amount, color: 0 },
    number: index + 1,
    paid: paidNumbers.includes(index + 1),
  }))
}

const mt = (value: number) => value * 100
const numbers = (list: CellState[]) => list.map((state) => state.number)

describe('ler a pesquisa', () => {
  it('vazio não filtra', () => {
    expect(parseCellQuery('')).toBeNull()
    expect(parseCellQuery('   ')).toBeNull()
  })

  it('número, valor e sufixos', () => {
    expect(parseCellQuery('12')).toEqual({ number: 12, amount: mt(12) })
    expect(parseCellQuery('#12')).toEqual({ number: 12, amount: mt(12) })
    expect(parseCellQuery('Quadrado 12')).toEqual({ number: 12, amount: mt(12) })
    expect(parseCellQuery('50 MT')).toEqual({ number: 50, amount: mt(50) })
    expect(parseCellQuery('1 500,50')).toEqual({ number: null, amount: 150050 })
    expect(parseCellQuery('abc')).toEqual({ number: null, amount: null })
  })
})

describe('procurar quadrados', () => {
  const list = cells([mt(5), mt(50), mt(50), mt(7), mt(50)], [2])

  it('vários quadrados com o mesmo valor aparecem todos', () => {
    expect(numbers(searchCells(list, '50'))).toEqual([2, 3, 5])
    expect(numbers(searchCells(list, '50 MT'))).toEqual([2, 3, 5])
  })

  it('o número também conta (e junta-se ao valor)', () => {
    expect(numbers(searchCells(list, '5'))).toEqual([1, 5])
    expect(numbers(searchCells(list, '4'))).toEqual([4])
  })

  it('não encontra valores que não existem nem aceita texto inválido', () => {
    expect(searchCells(list, '999')).toEqual([])
    expect(searchCells(list, 'abc')).toEqual([])
  })

  it('sem pesquisa devolve todos, na mesma ordem', () => {
    expect(numbers(searchCells(list, ''))).toEqual([1, 2, 3, 4, 5])
  })
})

describe('filtros e contagens', () => {
  const list = cells([100, 200, 300, 400], [1, 3])

  it('pendentes, pagos e todos', () => {
    expect(numbers(filterCells(list, 'pending'))).toEqual([2, 4])
    expect(numbers(filterCells(list, 'paid'))).toEqual([1, 3])
    expect(numbers(filterCells(list, 'all'))).toEqual([1, 2, 3, 4])
  })

  it('conta cada grupo', () => {
    expect(countCells(list)).toEqual({ all: 4, pending: 2, paid: 2 })
  })
})
