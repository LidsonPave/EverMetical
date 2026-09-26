// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isCentavos } from './money'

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
