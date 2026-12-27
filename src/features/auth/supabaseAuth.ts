/**
 * Supabase Auth GoTrue client for the staged EverMetical 2.5.1 rollout.
 * This module does NOT read or synchronise the financial IndexedDB database.
 * Sessions are kept in sessionStorage (cleared on browser-tab close).
 * Never put a service_role or secret key in VITE_* variables.
 */
export type AuthConfig = { url: string; publishableKey: string }
export type AuthSession = {
  access_token: string
  refresh_token: string
  expires_at: number
  user: { id: string; email?: string }
}

const SESSION_KEY = 'evermetical:cloud-auth-session:v1'

export function parseAuthConfig(
  url: string | undefined,
  key: string | undefined,
): AuthConfig | null {
  const trimmedUrl = url?.trim().replace(/\/+$/, '')
  const trimmedKey = key?.trim()
  if (!trimmedUrl || !trimmedKey) return null
  let parsed: URL
  try {
    parsed = new URL(trimmedUrl)
  } catch {
    return null
  }
  const local = ['localhost', '127.0.0.1'].includes(parsed.hostname)
  if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return null
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null
  // Prevent accidental use of privileged keys in browser code.
  if (trimmedKey.startsWith('sb_secret_') || trimmedKey.startsWith('sb_service_')) return null
  // Legacy service_role JWTs MUST NOT go in the browser, either.
  if (trimmedKey.split('.').length === 3) {
    try {
      const part = trimmedKey.split('.')[1]
      const decoded = JSON.parse(atob((part ?? '').replace(/-/g, '+').replace(/_/g, '/'))) as {
        role?: string
      }
      if (decoded.role === 'service_role' || decoded.role === 'supabase_admin') return null
    } catch {
      return null
    }
  }
  return { url: trimmedUrl, publishableKey: trimmedKey }
}

export function configuredAuth(): AuthConfig | null {
  // import.meta.env é `any`: passa-se por `unknown` e só se aceita texto.
  const url: unknown = import.meta.env.VITE_SUPABASE_URL
  const key: unknown = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  return parseAuthConfig(
    typeof url === 'string' ? url : undefined,
    typeof key === 'string' ? key : undefined,
  )
}

function validSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<AuthSession>
  return (
    typeof candidate.access_token === 'string' &&
    candidate.access_token.length > 10 &&
    typeof candidate.refresh_token === 'string' &&
    candidate.refresh_token.length > 10 &&
    typeof candidate.expires_at === 'number' &&
    Number.isFinite(candidate.expires_at) &&
    typeof candidate.user?.id === 'string' &&
    /^[0-9a-f-]{36}$/i.test(candidate.user.id)
  )
}

export function readAuthSession(): AuthSession | null {
  try {
    const raw =
      window.localStorage.getItem(SESSION_KEY) ?? window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (validSession(value)) {
      if (!window.localStorage.getItem(SESSION_KEY)) {
        window.localStorage.setItem(SESSION_KEY, raw)
        window.sessionStorage.removeItem(SESSION_KEY)
        try {
          window.localStorage.removeItem(SESSION_KEY)
        } catch {
          /* ignore */
        }
      }
      return value
    }
  } catch {
    /* Private browsing or storage disabled: require sign-in again. */
  }
  clearAuthSession()
  return null
}

export function clearAuthSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }

  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

function saveAuthSession(payload: unknown): AuthSession {
  if (!payload || typeof payload !== 'object') throw new Error('Resposta de autenticação inválida.')
  const obj = payload as Record<string, unknown>
  const expiresAt =
    typeof obj.expires_at === 'number'
      ? obj.expires_at
      : Math.floor(Date.now() / 1000) + (typeof obj.expires_in === 'number' ? obj.expires_in : 3600)
  const session = { ...obj, expires_at: expiresAt }
  if (!validSession(session)) throw new Error('Não foi possível validar a sessão recebida.')
  const sanitized: AuthSession = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: expiresAt,
    user: { id: session.user.id, email: session.user.email },
  }
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(sanitized))
  } catch {
    throw new Error('O navegador bloqueou o armazenamento temporário da sessão.')
  }
  return sanitized
}

export function storeCallbackSession(tokens: {
  access_token: string
  refresh_token: string
  expires_in: number
}): AuthSession {
  // The recovery callback does not include user data. Ask the Auth API for user info
  // before trusting this token. Do not use this shortcut for general account login.
  const provisional: AuthSession = {
    ...tokens,
    expires_at: Math.floor(Date.now() / 1000) + tokens.expires_in,
    user: { id: '00000000-0000-4000-8000-000000000000' },
  }
  return saveAuthSession(provisional)
}

function authHeaders(config: AuthConfig, token?: string): HeadersInit {
  return {
    apikey: config.publishableKey,
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

/** O e-mail já tem conta: não se cria outra nem se altera a palavra-passe existente. */
export class AccountExistsError extends Error {
  constructor() {
    super('Este e-mail já tem uma conta. Entra com a tua palavra-passe ou recupera-a.')
    this.name = 'AccountExistsError'
  }
}

async function callAuth(
  config: AuthConfig,
  path: string,
  init: RequestInit = {},
  token?: string,
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(`${config.url}/auth/v1/${path}`, {
      ...init,
      headers: { ...authHeaders(config, token), ...init.headers },
      cache: 'no-store',
    })
  } catch {
    throw new Error('Sem ligação ao servidor. Tenta novamente quando tiveres internet.')
  }
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const data = result && typeof result === 'object' ? (result as Record<string, unknown>) : {}
    const code =
      typeof data.error_code === 'string'
        ? data.error_code
        : typeof data.code === 'string'
          ? data.code
          : ''
    if (response.status === 429) throw new Error('Demasiadas tentativas. Aguarda um pouco.')
    if (code === 'user_already_exists' || code === 'email_exists') throw new AccountExistsError()
    if (code === 'email_not_confirmed') throw new Error('Confirma primeiro o e-mail que recebeste.')
    if (
      code === 'invalid_credentials' ||
      (response.status === 400 && path.includes('grant_type=password'))
    )
      throw new Error('E-mail ou palavra-passe incorrectos.')
    if (response.status === 401 || response.status === 403)
      throw new Error('Sessão inválida ou expirada. Entra novamente.')
    // Avoid echoing arbitrary server errors that might disclose sensitive details.
    throw new Error('Não foi possível concluir a operação. Verifica os dados e tenta novamente.')
  }
  return result
}

export async function createAccount(
  config: AuthConfig,
  email: string,
  password: string,
): Promise<'confirm-email' | 'signed-in'> {
  const result = await callAuth(config, 'signup', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (result && typeof result === 'object' && 'access_token' in result) {
    saveAuthSession(result)
    return 'signed-in'
  }
  // Com confirmação por e-mail, o servidor responde "com sucesso" a um e-mail já registado,
  // mas sem identidades: nesse caso a conta já existia e nada foi criado nem alterado.
  const user: unknown =
    result && typeof result === 'object' && 'user' in result
      ? (result as { user: unknown }).user
      : result
  if (
    user &&
    typeof user === 'object' &&
    'identities' in user &&
    Array.isArray((user as { identities: unknown }).identities) &&
    (user as { identities: unknown[] }).identities.length === 0
  ) {
    throw new AccountExistsError()
  }
  return 'confirm-email'
}

export async function signIn(
  config: AuthConfig,
  email: string,
  password: string,
): Promise<AuthSession> {
  const result = await callAuth(config, 'token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  })
  return saveAuthSession(result)
}

export async function getFreshSession(config: AuthConfig): Promise<AuthSession | null> {
  const session = readAuthSession()
  if (!session) return null
  // Renew tokens a minute before expiry; if offline, still return session but never
  // claim the server is connected and never synchronise with expired credentials.
  if (session.expires_at > Math.floor(Date.now() / 1000) + 60) return session
  try {
    return saveAuthSession(
      await callAuth(config, 'token?grant_type=refresh_token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      }),
    )
  } catch (error) {
    // Uma falha de Internet não invalida uma identidade que já foi autenticada
    // neste separador. O acesso offline aos dados locais é decidido pelo Gate;
    // este método NUNCA devolve um token expirado para pedidos online.
    if (error instanceof Error && error.message.startsWith('Sem ligação ao servidor.')) throw error
    clearAuthSession()
    return null
  }
}

export async function validateRemoteSession(config: AuthConfig): Promise<AuthSession | null> {
  const session = await getFreshSession(config)
  if (!session) return null
  const user = await callAuth(config, 'user', { method: 'GET' }, session.access_token)
  if (!user || typeof user !== 'object' || (user as { id?: unknown }).id !== session.user.id) {
    clearAuthSession()
    return null
  }
  return session
}

export async function signOut(config: AuthConfig): Promise<void> {
  const session = readAuthSession()
  clearAuthSession() // Local logout always happens, even when offline.
  if (session) {
    try {
      await callAuth(config, 'logout', { method: 'POST' }, session.access_token)
    } catch {
      /* Remote revocation pending: session already removed from this tab. */
    }
  }
}

export async function requestPasswordRecovery(config: AuthConfig, email: string): Promise<void> {
  const base = window.location.origin + window.location.pathname
  await callAuth(config, `recover?redirect_to=${encodeURIComponent(base)}`, {
    method: 'POST',
    body: JSON.stringify({ email: email.trim() }),
  })
}

export async function updatePassword(config: AuthConfig, newPassword: string): Promise<void> {
  const session = await getFreshSession(config)
  if (!session) throw new Error('Ligação de recuperação expirada. Pede outro e-mail.')
  await callAuth(
    config,
    'user',
    {
      method: 'PUT',
      body: JSON.stringify({ password: newPassword }),
    },
    session.access_token,
  )
  await signOut(config) // Require sign-in again with the new password.
}

export function consumeSupabaseCallback(): boolean {
  const raw = window.location.hash
  // The app uses a hash router (#/orcamentos); an Auth token callback is different.
  if (!raw.startsWith('#access_token=')) return false
  const params = new URLSearchParams(raw.slice(1))
  const access = params.get('access_token')
  const refresh = params.get('refresh_token')
  const ttl = Number(params.get('expires_in') ?? 3600)
  const isRecovery = params.get('type') === 'recovery'
  // Always remove tokens from the visible URL and browser history immediately.
  window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/')
  if (!isRecovery || !access || !refresh || !Number.isFinite(ttl) || ttl < 1) return false
  try {
    storeCallbackSession({ access_token: access, refresh_token: refresh, expires_in: ttl })
  } catch {
    return false
  }
  return isRecovery
}
