import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  checkUploadRevision,
  fetchCloudVault,
  markerKey,
  parseVault,
  readVaultRevision,
  rememberVaultRevision,
  writeCloudVault,
} from './cloudVaultService'
import type { AuthConfig, AuthSession } from '../auth/supabaseAuth'

const userId = '11111111-1111-4111-8111-111111111111'
const another = '22222222-2222-4222-8222-222222222222'
const config: AuthConfig = {
  url: 'https://example.supabase.co',
  publishableKey: 'sb_publishable_test',
}
const session: AuthSession = {
  user: { id: userId },
  access_token: 'access_token_test',
  refresh_token: 'refresh_token_test',
  expires_at: 9000000000,
}
const vault = { user_id: userId, revision: 3, ciphertext: '{"encrypted":true}' }
const response = (json: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(json) }) as Response

describe('cofre online por utilizador e revisão', () => {
  beforeEach(() => localStorage.clear())
  it('recusa retorno de outro utilizador e revisões inválidas', () => {
    expect(() => parseVault({ ...vault, user_id: another }, userId)).toThrow('outra conta')
    expect(() => parseVault({ ...vault, revision: -1 }, userId)).toThrow('inválidos')
  })
  it('bloqueia enviar quando não conhecemos a versão que está na nuvem', () => {
    expect(() => checkUploadRevision(null, 0)).toThrow('versão diferente')
    expect(() => checkUploadRevision(1, 2)).toThrow('versão diferente')
    expect(() => checkUploadRevision(null, null)).not.toThrow()
    expect(() => checkUploadRevision(3, 3)).not.toThrow()
  })
  it('guarda o marcador por identidade e nunca por e-mail', () => {
    rememberVaultRevision(userId, 2)
    expect(readVaultRevision(userId)).toBe(2)
    expect(readVaultRevision(another)).toBeNull()
    expect(markerKey(userId)).toContain(userId)
  })
  it('lê apenas a linha da própria conta com bearer JWT', async () => {
    const fetcher = vi.fn<typeof fetch>(() => Promise.resolve(response([vault])))
    expect(await fetchCloudVault(config, session, fetcher as unknown as typeof fetch)).toEqual(
      vault,
    )
    expect(fetcher.mock.calls[0]?.[0]).toContain(encodeURIComponent(userId))
    expect((fetcher.mock.calls[0]?.[1] as RequestInit).headers).toMatchObject({
      Authorization: 'Bearer access_token_test',
    })
  })
  it('novo cofre começa na revisão 0; o seguinte usa RPC CAS', async () => {
    const create = vi.fn<typeof fetch>(() =>
      Promise.resolve(response([{ ...vault, revision: 0 }], 201)),
    )
    expect(
      await writeCloudVault(config, session, 'encrypted', null, create as unknown as typeof fetch),
    ).toBe(0)
    expect(create.mock.calls[0]?.[0]).toContain('/user_vaults')
    const update = vi.fn<typeof fetch>(() => Promise.resolve(response(4)))
    expect(
      await writeCloudVault(config, session, 'encrypted', 3, update as unknown as typeof fetch),
    ).toBe(4)
    expect(update.mock.calls[0]?.[0]).toContain('/rpc/cas_update_vault')
  })
  it('recusa conflito de inserção inicial; não permite sobrescrever', async () => {
    const conflict = vi.fn<typeof fetch>(() => Promise.resolve(response({ code: '23505' }, 409)))
    await expect(
      writeCloudVault(config, session, 'encrypted', null, conflict as unknown as typeof fetch),
    ).rejects.toThrow('Conflito')
  })
})
