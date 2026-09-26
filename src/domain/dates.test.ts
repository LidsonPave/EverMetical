// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  addMonths,
  isFutureDate,
  isLocalDate,
  isMonth,
  monthOf,
  monthsBetween,
  toLocalDate,
} from './dates'

describe('datas locais', () => {
  it('usa o dia local do dispositivo, não UTC', () => {
    expect(toLocalDate(new Date(2026, 8, 1, 0, 30))).toBe('2026-09-01')
    expect(toLocalDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })

  it('valida datas reais do calendário', () => {
    expect(isLocalDate('2026-09-26')).toBe(true)
    expect(isLocalDate('2028-02-29')).toBe(true)
    expect(isLocalDate('2026-02-29')).toBe(false)
    expect(isLocalDate('2026-13-01')).toBe(false)
    expect(isLocalDate('26-09-2026')).toBe(false)
  })

  it('valida meses', () => {
    expect(isMonth('2026-09')).toBe(true)
    expect(isMonth('2026-00')).toBe(false)
    expect(isMonth('2026-9')).toBe(false)
  })

  it('obtém o mês de uma data', () => {
    expect(monthOf('2026-09-26')).toBe('2026-09')
    expect(() => monthOf('2026-02-30')).toThrow(RangeError)
  })

  it('soma e subtrai meses, incluindo a passagem de ano', () => {
    expect(addMonths('2026-09', 1)).toBe('2026-10')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-09', -21)).toBe('2024-12')
    expect(addMonths('2026-09', 0)).toBe('2026-09')
  })

  it('conta os meses entre dois meses', () => {
    expect(monthsBetween('2026-09', '2027-01')).toBe(4)
    expect(monthsBetween('2026-09', '2026-09')).toBe(0)
    expect(monthsBetween('2027-01', '2026-09')).toBe(-4)
  })

  it('identifica movimentos futuros em relação a hoje', () => {
    expect(isFutureDate('2026-10-05', '2026-09-26')).toBe(true)
    expect(isFutureDate('2026-09-26', '2026-09-26')).toBe(false)
    expect(isFutureDate('2026-09-01', '2026-09-26')).toBe(false)
  })
})
