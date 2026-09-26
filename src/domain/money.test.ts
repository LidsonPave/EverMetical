// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { formatMoney, formatMoneyInput, isCentavos, parseMoneyInput } from './money'

describe('centavos', () => {
  it('aceita apenas inteiros seguros', () => {
    expect(isCentavos(123450)).toBe(true)
    expect(isCentavos(-20000)).toBe(true)
    expect(isCentavos(0)).toBe(true)
    expect(isCentavos(12.5)).toBe(false)
    expect(isCentavos(Number.MAX_SAFE_INTEGER + 1)).toBe(false)
    expect(isCentavos('1000')).toBe(false)
  })
})

describe('ler o valor escrito pelo utilizador', () => {
  it('aceita as formas mais comuns', () => {
    expect(parseMoneyInput('2000')).toBe(200000)
    expect(parseMoneyInput('2 000')).toBe(200000)
    expect(parseMoneyInput('1.500')).toBe(150000)
    expect(parseMoneyInput('150,50')).toBe(15050)
    expect(parseMoneyInput('150.5')).toBe(15050)
    expect(parseMoneyInput('3 000 MT')).toBe(300000)
    expect(parseMoneyInput('0')).toBe(0)
  })

  it('rejeita o que não é um valor', () => {
    expect(parseMoneyInput('')).toBeNull()
    expect(parseMoneyInput('abc')).toBeNull()
    expect(parseMoneyInput('-100')).toBeNull()
    expect(parseMoneyInput('1,234')).toBeNull()
  })
})

describe('apresentar meticais', () => {
  it('usa espaço nos milhares e mostra centavos só quando existem', () => {
    expect(formatMoney(500000)).toBe('5\u00a0000\u00a0MT')
    expect(formatMoney(500050)).toBe('5\u00a0000,50\u00a0MT')
    expect(formatMoney(0)).toBe('0\u00a0MT')
    expect(formatMoney(123456789)).toBe('1\u00a0234\u00a0567,89\u00a0MT')
  })

  it('valores negativos levam o sinal − (D43)', () => {
    expect(formatMoney(-20000)).toBe('\u2212200\u00a0MT')
  })
})

describe('valor para editar', () => {
  it('escreve o valor como o utilizador o escreveria, e volta a ler igual', () => {
    expect(formatMoneyInput(180000)).toBe('1800')
    expect(formatMoneyInput(15050)).toBe('150,50')
    expect(formatMoneyInput(5)).toBe('0,05')
    expect(formatMoneyInput(0)).toBe('0')
    expect(parseMoneyInput(formatMoneyInput(15050))).toBe(15050)
  })
})
