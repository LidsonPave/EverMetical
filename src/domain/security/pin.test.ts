// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { hashPin, isValidPin, lockoutSeconds, verifyPin } from './pin'

describe('PIN (D55)', () => {
  it('aceita só 4 a 6 números', () => {
    expect(isValidPin('1234')).toBe(true)
    expect(isValidPin('123456')).toBe(true)
    expect(isValidPin('123')).toBe(false)
    expect(isValidPin('1234567')).toBe(false)
    expect(isValidPin('12a4')).toBe(false)
  })

  it('não guarda o PIN e confirma só o certo', async () => {
    const stored = await hashPin('2580', 1000)
    expect(stored.hash.includes('2580')).toBe(false)
    expect(stored.length).toBe(4)
    expect(await verifyPin('2580', stored)).toBe(true)
    expect(await verifyPin('2581', stored)).toBe(false)
    expect(await verifyPin('', stored)).toBe(false)
  })

  it('o mesmo PIN dá resultados diferentes (sal aleatório)', async () => {
    const a = await hashPin('1111', 1000)
    const b = await hashPin('1111', 1000)
    expect(a.hash === b.hash).toBe(false)
  })

  it('depois de 5 erros pede para esperar, cada vez mais', () => {
    expect(lockoutSeconds(4)).toBe(0)
    expect(lockoutSeconds(5)).toBe(30)
    expect(lockoutSeconds(6)).toBe(60)
    expect(lockoutSeconds(7)).toBe(120)
    expect(lockoutSeconds(20)).toBe(900)
  })
})
