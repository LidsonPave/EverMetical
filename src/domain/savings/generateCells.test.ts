import { describe, expect, it } from 'vitest'
import {
  fixedAmounts,
  MAX_CELLS,
  progressiveAmounts,
  unallocatedAmount,
  validateCustomAmounts,
} from './generateCells'
import { CELL_PALETTE, colorForPosition } from './palette'

const mt = (value: number) => Math.round(value * 100)
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

describe('modo A: progressivo', () => {
  it.each([1, 5, 55, 100, 1000, 10000, 50000, 67000])(
    'a soma é exactamente a meta de %i MT',
    (target) => {
      const amounts = progressiveAmounts(mt(target))
      expect(sum(amounts)).toBe(mt(target))
      expect(amounts.length).toBeLessThanOrEqual(MAX_CELLS)
      expect(amounts.every((value) => value > 0)).toBe(true)
    },
  )

  it('começa em 1 MT e sobe de 1 em 1 MT', () => {
    expect(progressiveAmounts(mt(55))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(mt))
  })

  it('a sobra junta-se ao último quadrado', () => {
    const amounts = progressiveAmounts(mt(10000))
    expect(amounts).toHaveLength(140)
    expect(amounts.slice(0, 139)).toEqual(Array.from({ length: 139 }, (_, index) => mt(index + 1)))
    expect(amounts.at(-1)).toBe(mt(270))
  })

  it('uma meta abaixo de 1 MT dá um só quadrado', () => {
    expect(progressiveAmounts(50)).toEqual([50])
  })

  it('metas com centavos continuam exactas', () => {
    expect(sum(progressiveAmounts(mt(1000.5)))).toBe(mt(1000.5))
  })

  it('recusa uma meta que daria mais de 366 quadrados', () => {
    expect(() => progressiveAmounts(mt(1000000))).toThrow(/366/)
  })

  it('recusa metas inválidas', () => {
    expect(() => progressiveAmounts(0)).toThrow()
    expect(() => progressiveAmounts(-100)).toThrow()
    expect(() => progressiveAmounts(10.5)).toThrow()
  })
})

describe('modo C: valor fixo', () => {
  it('divisão exacta: todos iguais', () => {
    expect(fixedAmounts(mt(1000), mt(100))).toEqual(Array.from({ length: 10 }, () => mt(100)))
  })

  it('divisão não exacta: o último fica com o que falta', () => {
    const amounts = fixedAmounts(mt(1000), mt(300))
    expect(amounts).toEqual([mt(300), mt(300), mt(300), mt(100)])
    expect(sum(amounts)).toBe(mt(1000))
  })

  it('um valor maior do que a meta dá um só quadrado, com a meta', () => {
    expect(fixedAmounts(mt(50), mt(100))).toEqual([mt(50)])
  })

  it('recusa quando passa de 366 quadrados', () => {
    expect(() => fixedAmounts(mt(100000), mt(10))).toThrow(/366/)
    expect(fixedAmounts(mt(3660), mt(10))).toHaveLength(366)
  })

  it('recusa valores inválidos', () => {
    expect(() => fixedAmounts(mt(100), 0)).toThrow()
    expect(() => fixedAmounts(0, mt(10))).toThrow()
  })
})

describe('modo B: valores à escolha', () => {
  it('aceita uma soma igual ou abaixo da meta', () => {
    expect(validateCustomAmounts([mt(100), mt(200)], mt(300))).toEqual([mt(100), mt(200)])
    expect(validateCustomAmounts([mt(100)], mt(300))).toEqual([mt(100)])
  })

  it('recusa uma soma acima da meta', () => {
    expect(() => validateCustomAmounts([mt(200), mt(200)], mt(300))).toThrow(/mais do que a meta/)
  })

  it('recusa lista vazia, valores zero ou negativos e mais de 366', () => {
    expect(() => validateCustomAmounts([], mt(300))).toThrow()
    expect(() => validateCustomAmounts([0], mt(300))).toThrow()
    expect(() => validateCustomAmounts([-100], mt(300))).toThrow()
    expect(() =>
      validateCustomAmounts(
        Array.from({ length: 367 }, () => 1),
        mt(1000),
      ),
    ).toThrow(/366/)
  })

  it('calcula o que ainda falta distribuir', () => {
    expect(unallocatedAmount(mt(300), [mt(100)])).toBe(mt(200))
    expect(unallocatedAmount(mt(300), [mt(100), mt(200)])).toBe(0)
  })
})

describe('cores', () => {
  it('são sempre da paleta e os vizinhos nunca repetem', () => {
    const colors = Array.from({ length: MAX_CELLS }, (_, index) => colorForPosition(index))
    expect(colors.every((color) => color >= 0 && color < CELL_PALETTE.length)).toBe(true)
    colors.slice(1).forEach((color, index) => expect(color).not.toBe(colors[index]))
  })

  it('usa as seis cores', () => {
    const used = new Set(Array.from({ length: 12 }, (_, index) => colorForPosition(index)))
    expect(used.size).toBe(CELL_PALETTE.length)
  })
})
