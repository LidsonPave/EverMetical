import { describe, expect, it } from 'vitest'
import { userDatabaseName } from './AccountGate'

describe('isolamento dos orçamentos de contas diferentes', () => {
  it('usa bases distintas para utilizadores distintos, sem reutilizar a base antiga', () => {
    const first = userDatabaseName('11111111-1111-4111-8111-111111111111')
    const second = userDatabaseName('22222222-2222-4222-8222-222222222222')
    expect(first).not.toBe(second)
    expect(first).not.toBe('evermetical')
    expect(second).not.toBe('evermetical')
  })

  it('não aceita nomes de bases enviados por um utilizador não validado', () => {
    expect(() => userDatabaseName('some-other-namespace')).toThrow(
      'Identificador de conta inválido',
    )
  })
})
