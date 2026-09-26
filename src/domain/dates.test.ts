// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  formatMonthName,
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

  it('soma dias, incluindo fim de mês e de ano', () => {
    expect(addDays('2026-09-30', 1)).toBe('2026-10-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('escreve o dia de forma simples', () => {
    expect(formatDayLabel('2026-09-26', '2026-09-26')).toBe('Hoje')
    expect(formatDayLabel('2026-09-25', '2026-09-26')).toBe('Ontem')
    expect(formatDayLabel('2026-09-27', '2026-09-26')).toBe('Amanhã')
    expect(formatDayLabel('2026-09-03', '2026-09-26')).toBe('3 de Setembro')
    expect(formatDayLabel('2025-12-31', '2026-09-26')).toBe('31 de Dezembro de 2025')
  })

  it('escreve o mês por extenso', () => {
    expect(formatMonthLabel('2026-09')).toBe('Setembro de 2026')
    expect(formatMonthLabel('2027-01')).toBe('Janeiro de 2027')
  })

  it('escreve só o nome do mês', () => {
    expect(formatMonthName('2026-09')).toBe('Setembro')
  })
})
