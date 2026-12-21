/**
 * Cofre online cifrado (v2.5.3). Transferência MANUAL de cópias entre dispositivos.
 * A PostgREST usa o JWT autenticado e políticas RLS por auth.uid().
 * Não se envia o orçamento em claro; só um backup AES-GCM já cifrado.
 */
import type { AuthConfig, AuthSession } from '../auth/supabaseAuth'

export interface CloudVault {
  user_id: string
  revision: number
  ciphertext: string
}
const VAULT_LIMIT = 10_000_000

export function parseVault(value: unknown, userId: string): CloudVault {
  if (!value || typeof value !== 'object') throw new Error('Resposta inválida do cofre online.')
  const record = value as Partial<CloudVault>
  if (
    record.user_id !== userId ||
    !Number.isSafeInteger(record.revision) ||
    (record.revision as number) < 0 ||
    typeof record.ciphertext !== 'string' ||
    record.ciphertext.length < 1 ||
    record.ciphertext.length > VAULT_LIMIT
  ) {
    throw new Error('O cofre devolveu dados inválidos ou de outra conta.')
  }
  return record as CloudVault
}

async function request(
  config: AuthConfig,
  session: AuthSession,
  path: string,
  method: 'GET' | 'POST',
  body?: unknown,
  fetcher: typeof fetch = fetch,
): Promise<unknown> {
  let res: Response
  try {
    res = await fetcher(`${config.url}/rest/v1/${path}`, {
      method,
      cache: 'no-store',
      headers: {
        apikey: config.publishableKey,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch {
    throw new Error('Sem internet. O orçamento local continua disponível.')
  }
  if (res.status === 401 || res.status === 403)
    throw new Error('Sessão expirada ou acesso recusado. Entra novamente.')
  if (res.status === 404)
    throw new Error('A tabela do cofre ainda não foi criada no Supabase. Executa o SQL da v2.5.')
  if (res.status === 409 || res.status === 412)
    throw new Error('Conflito: existe uma cópia mais recente na nuvem. Não substituímos os dados.')
  if (!res.ok)
    throw new Error(
      'Não foi possível aceder ao cofre. Verifica as políticas RLS e a ligação ao Supabase.',
    )
  try {
    return await res.json()
  } catch {
    throw new Error('Resposta inesperada do cofre online.')
  }
}

export async function fetchCloudVault(
  config: AuthConfig,
  session: AuthSession,
  fetcher?: typeof fetch,
): Promise<CloudVault | null> {
  const userId = session.user.id
  const rows = await request(
    config,
    session,
    `user_vaults?user_id=eq.${encodeURIComponent(userId)}&select=user_id,revision,ciphertext`,
    'GET',
    undefined,
    fetcher,
  )
  if (!Array.isArray(rows) || rows.length > 1) throw new Error('Resposta inválida do cofre online.')
  return rows.length === 0 ? null : parseVault(rows[0], userId)
}

/** Inserts revision 0, or CAS updates the observed revision. Never silently overwrites. */
export async function writeCloudVault(
  config: AuthConfig,
  session: AuthSession,
  ciphertext: string,
  expectedRevision: number | null,
  fetcher?: typeof fetch,
): Promise<number> {
  if (!ciphertext || ciphertext.length > VAULT_LIMIT)
    throw new Error('Cópia demasiado grande para o cofre online.')
  if (expectedRevision === null) {
    const inserted = await request(
      config,
      session,
      'user_vaults',
      'POST',
      {
        user_id: session.user.id,
        revision: 0,
        ciphertext,
      },
      fetcher,
    )
    if (!Array.isArray(inserted) || inserted.length !== 1)
      throw new Error('Não foi possível confirmar a cópia online.')
    const vault = parseVault(inserted[0], session.user.id)
    if (vault.revision !== 0) throw new Error('Revisão inesperada após criação do cofre.')
    return 0
  }
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
    throw new Error('Revisão inválida.')
  let reply: unknown
  try {
    reply = await request(
      config,
      session,
      'rpc/cas_update_vault',
      'POST',
      { expected_revision: expectedRevision, new_ciphertext: ciphertext },
      fetcher,
    )
  } catch (error) {
    if (error instanceof Error && error.message.includes('Não foi possível aceder ao cofre')) {
      throw new Error(
        'Conflito possível ou falha no Supabase. A cópia anterior não deve ser substituída.',
        {
          cause: error,
        },
      )
    }
    throw error
  }
  if (!Number.isSafeInteger(reply) || (reply as number) !== expectedRevision + 1) {
    throw new Error('A revisão do cofre não foi confirmada.')
  }
  return reply as number
}

/** Revisão reconhecida neste navegador e nesta conta, nunca no email. */
export function markerKey(userId: string): string {
  return `evermetical:cloud-vault-revision:v1:${userId}`
}
export function readVaultRevision(userId: string): number | null {
  try {
    const raw = localStorage.getItem(markerKey(userId))
    if (raw === null) return null
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === 'number' && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
  } catch {
    return null
  }
}
export function rememberVaultRevision(userId: string, revision: number): void {
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('Revisão inválida.')
  try {
    localStorage.setItem(markerKey(userId), JSON.stringify(revision))
  } catch {
    throw new Error(
      'O navegador não conseguiu guardar a revisão; a cópia online existe, mas evita enviá-la novamente antes de recuperá-la.',
    )
  }
}

export function checkUploadRevision(local: number | null, remote: number | null): void {
  if (remote === null && local === null) return
  if (local !== remote)
    throw new Error(
      'Existe uma versão diferente na nuvem. Recupera ou compara os dados antes de voltar a guardar; não vamos sobrescrever nada.',
    )
}
