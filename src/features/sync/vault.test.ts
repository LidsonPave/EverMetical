import { describe, expect, it } from 'vitest'
import { canStartSync, userDatabaseName, validateNextRevision } from './vault'
const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
describe('fundação segura de sincronização', () => {
  it('isola nomes de bases por utilizador', () => {
    expect(userDatabaseName(a)).not.toBe(userDatabaseName(b))
    expect(() => userDatabaseName('../evermetical')).toThrow()
  })
  it('recusa revision antiga, utilizador trocado e revisions inválidas', () => {
    const old = { userId: a, revision: 2, ciphertext: 'x' }
    expect(() => validateNextRevision(old, { ...old, revision: 3 })).toThrow('Conflito')
    expect(() => validateNextRevision(old, { ...old, userId: b })).toThrow('utilizadores')
    expect(() => validateNextRevision(old, { ...old, revision: -1 })).toThrow('inválida')
    expect(() => validateNextRevision(old, old)).not.toThrow()
  })
  it('não sincroniza offline nem com cache da conta errada', () => {
    expect(canStartSync({ authenticatedUserId: a, activeCacheUserId: b, online: true })).toBe(false)
    expect(canStartSync({ authenticatedUserId: a, activeCacheUserId: a, online: false })).toBe(
      false,
    )
    expect(canStartSync({ authenticatedUserId: a, activeCacheUserId: a, online: true })).toBe(true)
  })
})
