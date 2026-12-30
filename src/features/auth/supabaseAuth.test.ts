import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AccountExistsError,
  clearAuthSession,
  createAccount,
  parseAuthConfig,
  readAuthSession,
  signIn,
  signOut,
  getFreshSession,
  requestPasswordRecovery,
  validateRemoteSession,
} from './supabaseAuth'

const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' }
const valid = {
  access_token: 'a'.repeat(80),
  refresh_token: 'r'.repeat(80),
  expires_in: 3600,
  user: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'ola@example.com' },
}

beforeEach(() => {
  clearAuthSession()
  vi.restoreAllMocks()
})
afterEach(() => {
  clearAuthSession()
  vi.unstubAllGlobals()
})
function mockApi(response: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(response), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('contas online sem acesso aos dados locais', () => {
  it('aceita uma chave pública e rejeita URLs e chaves privilegiadas', () => {
    expect(parseAuthConfig(config.url, config.publishableKey)).toEqual(config)
    expect(parseAuthConfig('http://example.com', config.publishableKey)).toBe(null)
    expect(parseAuthConfig(config.url, 'sb_secret_fake')).toBe(null)
    expect(parseAuthConfig(undefined, 'sb_publishable_fake')).toBe(null)
  })

  it('faz login real através de HTTPS e mantém a sessão apenas no separador', async () => {
    const fetchMock = mockApi(valid)
    const session = await signIn(config, ' ola@example.com ', 'senha123456')
    expect(session.user.id).toBe(valid.user.id)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${config.url}/auth/v1/token?grant_type=password`)
    const options = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect((options.headers as Record<string, string>).apikey).toBe(config.publishableKey)
    expect(JSON.parse(options.body as string)).toEqual({
      email: 'ola@example.com',
      password: 'senha123456',
    })
    expect(readAuthSession()?.user.email).toBe('ola@example.com')
  })

  it('ao criar conta com confirmação por e-mail não inventa sessão', async () => {
    mockApi({ user: valid.user, session: null })
    expect(await createAccount(config, 'ola@example.com', 'senha123456')).toBe('confirm-email')
    expect(readAuthSession()).toBeNull()
  })

  it('e-mail que já tem conta (resposta sem identidades) não conta como conta nova', async () => {
    mockApi({ ...valid.user, identities: [] })
    await expect(
      createAccount(config, 'ola@example.com', 'outra-senha-123'),
    ).rejects.toBeInstanceOf(AccountExistsError)
    expect(readAuthSession()).toBeNull()
  })

  it('e-mail já registado recusado pelo servidor também é explicado', async () => {
    mockApi({ error_code: 'user_already_exists', msg: 'User already registered' }, 422)
    await expect(createAccount(config, 'ola@example.com', 'outra-senha-123')).rejects.toThrow(
      /já tem uma conta/,
    )
  })

  it('conta nova com confirmação por e-mail (com identidade) continua a pedir confirmação', async () => {
    mockApi({ ...valid.user, identities: [{ provider: 'email' }] })
    expect(await createAccount(config, 'novo@example.com', 'senha123456')).toBe('confirm-email')
  })

  it('terminar sessão apaga o token local ainda que a rede falhe', async () => {
    mockApi(valid)
    await signIn(config, 'ola@example.com', 'senha123456')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await signOut(config)
    expect(readAuthSession()).toBeNull()
  })

  it('termina a sessão local mesmo quando o servidor ainda não respondeu', async () => {
    mockApi(valid)
    await signIn(config, 'ola@example.com', 'senha123456')
    let finish!: (value: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve
          }),
      ),
    )
    const pending = signOut(config)
    expect(readAuthSession()).toBeNull()
    finish(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))
    await pending
  })

  it('renova uma sessão expirada sem aceder ao orçamento', async () => {
    mockApi({ ...valid, expires_in: 1 })
    await signIn(config, 'ola@example.com', 'senha123456')
    const next = mockApi({ ...valid, access_token: 'b'.repeat(80) })
    expect((await getFreshSession(config))?.access_token).toBe('b'.repeat(80))
    expect(next.mock.calls[0]?.[0]).toContain('grant_type=refresh_token')
  })

  it('mantém a identidade local quando a renovação falha apenas por falta de Internet', async () => {
    mockApi({ ...valid, expires_in: 1 })
    await signIn(config, 'ola@example.com', 'senha123456')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(getFreshSession(config)).rejects.toThrow('Sem ligação ao servidor')
    // O Gate mostrará apenas o orçamento local, assinalado como offline.
    expect(readAuthSession()?.user.id).toBe(valid.user.id)
  })

  it('uma renovação rejeitada pelo servidor apaga a sessão inválida', async () => {
    mockApi({ ...valid, expires_in: 1 })
    await signIn(config, 'ola@example.com', 'senha123456')
    mockApi({ error_code: 'invalid_grant' }, 401)
    expect(await getFreshSession(config)).toBeNull()
    expect(readAuthSession()).toBeNull()
  })

  it('a sessão de outra conta não permite validar a identidade original', async () => {
    mockApi(valid)
    await signIn(config, 'ola@example.com', 'senha123456')
    mockApi({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' })
    expect(await validateRemoteSession(config)).toBeNull()
    expect(readAuthSession()).toBeNull()
  })

  it('o pedido de recuperação aponta para o endereço do EverMetical', async () => {
    const fetchMock = mockApi({})
    await requestPasswordRecovery(config, 'ola@example.com')
    expect(fetchMock.mock.calls[0]?.[0]).toContain('recover?redirect_to=')
    expect(JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string)).toEqual({
      email: 'ola@example.com',
    })
  })
})
