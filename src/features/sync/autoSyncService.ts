/**
 * Sincronização de snapshots cifrados (v2.5.4). Executa só enquanto o navegador
 * estiver aberto e a frase-passe tiver sido dada nesta sessão.
 * Não faz merge de despesas: alterações divergentes bloqueiam, sem sobrescrita.
 */
import type { ServiceContext } from '../../domain/services/context'
import { openBackup, restoreBackup } from '../../domain/services/backupService'
import { isEncryptedBackup } from '../../domain/backup/backupCrypto'
import { configuredAuth, readAuthSession, validateRemoteSession } from '../auth/supabaseAuth'
import { fetchCloudVault, rememberVaultRevision, writeCloudVault } from './cloudVaultService'
import { decideSync, readSyncBaseline, storeSyncBaseline, type SyncBaseline } from './autoSyncPlan'
import { backupFingerprint, encryptedSnapshot, localSnapshot } from './autoSyncSnapshot'

export type SyncState = {
  kind: 'off' | 'checking' | 'synced' | 'uploaded' | 'downloaded' | 'conflict' | 'offline' | 'error'
  detail: string
}
export type SyncResult = {
  kind: 'synced' | 'uploaded' | 'downloaded'
  revision: number
  fingerprint: string
}

const passwords = new Map<string, string>()
const states = new Map<string, SyncState>()
const inflight = new Set<string>()
const syncEvent = 'evermetical:auto-sync-state'

function updateState(uid: string, state: SyncState) {
  states.set(uid, state)
  window.dispatchEvent(new Event(syncEvent))
}
export function subscribeSync(listener: () => void): () => void {
  window.addEventListener(syncEvent, listener)
  return () => window.removeEventListener(syncEvent, listener)
}
export function isAutoSyncOn(uid: string): boolean {
  return passwords.has(uid)
}
export function getSyncState(uid: string): SyncState {
  return states.get(uid) ?? { kind: 'off', detail: 'Sincronização automática desligada.' }
}
export function turnOffAutoSync(uid: string): void {
  passwords.delete(uid)
  updateState(uid, { kind: 'off', detail: 'Sincronização desligada neste navegador.' })
}
function guardAccount(uid: string, context: ServiceContext) {
  if (context.database.name !== `evermetical-account-${uid.toLowerCase()}`) {
    throw new Error(
      'Os dados locais não correspondem à conta autenticada. Sincronização interrompida.',
    )
  }
}
function isConflict(error: unknown): boolean {
  return error instanceof Error && /[Cc]onflito|versão diferente|cópia mudou/.test(error.message)
}

/** Um ciclo completo só deve correr uma vez por conta e por separador. */
async function doCycle(
  uid: string,
  password: string,
  context: ServiceContext,
  reload?: () => void,
): Promise<SyncResult> {
  guardAccount(uid, context)
  if (readAuthSession()?.user.id !== uid) throw new Error('A conta mudou. Sincronização cancelada.')
  if (navigator.onLine === false)
    throw new Error('Sem internet. As alterações continuam guardadas neste dispositivo.')
  const config = configuredAuth()
  if (!config) throw new Error('Supabase não configurado.')
  const session = await validateRemoteSession(config)
  if (!session || session.user.id !== uid)
    throw new Error('Sessão expirada ou conta diferente. Entra novamente.')

  const local = await localSnapshot(context)
  const baseline = readSyncBaseline(uid)
  const remote = await fetchCloudVault(config, session)
  let remoteFingerprint: string | null = null
  let remoteBackup: Awaited<ReturnType<typeof openBackup>> | null = null
  if (remote) {
    // Mesmo com revisão igual, confirmamos que a cifra pertence à frase-passe apresentada.
    let encrypted: unknown
    try {
      encrypted = JSON.parse(remote.ciphertext)
    } catch {
      throw new Error('A cópia na nuvem não é válida.')
    }
    if (!isEncryptedBackup(encrypted))
      throw new Error('A cópia na nuvem não está cifrada correctamente.')
    remoteBackup = await openBackup(remote.ciphertext, password, context)
    if (remoteBackup.status !== 'ready') throw new Error('Não foi possível abrir a cópia cifrada.')
    remoteFingerprint = await backupFingerprint(remoteBackup.backup)
  }
  if (readAuthSession()?.user.id !== uid) throw new Error('A conta mudou. Sincronização cancelada.')
  const choice = decideSync(
    local.fingerprint,
    remote && remoteFingerprint
      ? { revision: remote.revision, fingerprint: remoteFingerprint }
      : null,
    baseline,
  )
  if (choice === 'conflict')
    throw new Error(
      'Conflito: este dispositivo e a nuvem têm alterações diferentes. Nada foi substituído. Desliga a sincronização e faz cópias locais antes de resolver.',
    )
  if (choice === 'noop' || choice === 'equal') {
    const revision = remote?.revision ?? 0
    storeSyncBaseline(uid, { revision, fingerprint: local.fingerprint })
    if (remote) rememberVaultRevision(uid, revision)
    return { kind: 'synced', revision, fingerprint: local.fingerprint }
  }
  if (choice === 'upload-new' || choice === 'upload') {
    if (readAuthSession()?.user.id !== uid) throw new Error('Sessão terminada. Envio cancelado.')
    // Se mudaram os dados durante o pedido à nuvem, reiniciar no próximo ciclo.
    const check = await localSnapshot(context)
    if (check.fingerprint !== local.fingerprint)
      throw new Error(
        'Houve alterações durante a verificação. Vamos tentar novamente sem substituir nada.',
      )
    const encrypted = await encryptedSnapshot(local.plain, password)
    if (readAuthSession()?.user.id !== uid) throw new Error('Sessão terminada. Envio cancelado.')
    const revision = await writeCloudVault(config, session, encrypted, remote?.revision ?? null)
    storeSyncBaseline(uid, { revision, fingerprint: local.fingerprint })
    rememberVaultRevision(uid, revision)
    return { kind: 'uploaded', revision, fingerprint: local.fingerprint }
  }
  if (!remote || !remoteBackup || remoteBackup.status !== 'ready')
    throw new Error('Falta uma cópia válida.')
  // Antes de restaurar, revalidar a situação para não descartar alterações locais entretanto feitas.
  const beforeRestore = await localSnapshot(context)
  if (beforeRestore.fingerprint !== local.fingerprint) {
    throw new Error(
      'Conflito: houve alterações neste dispositivo durante a transferência. Nada foi substituído.',
    )
  }
  const freshRemote = await fetchCloudVault(config, session)
  if (!freshRemote || freshRemote.revision !== remote.revision) {
    throw new Error('Conflito: a nuvem mudou durante a transferência. Nada foi substituído.')
  }
  if (readAuthSession()?.user.id !== uid)
    throw new Error('Sessão terminada. Recuperação cancelada.')
  await restoreBackup(remoteBackup.backup, context)
  const afterRestore = await localSnapshot(context)
  if (afterRestore.fingerprint !== remoteFingerprint) {
    // A restauração foi concluída, mas não declarar sincronização até compreender a diferença.
    throw new Error(
      'A recuperação terminou, mas a verificação dos dados divergiu. Sincronização em pausa.',
    )
  }
  storeSyncBaseline(uid, { revision: remote.revision, fingerprint: remoteFingerprint })
  rememberVaultRevision(uid, remote.revision)
  reload?.()
  return { kind: 'downloaded', revision: remote.revision, fingerprint: remoteFingerprint }
}

export async function syncOnce(
  uid: string,
  context: ServiceContext,
  reload?: () => void,
  activatingPassword?: string,
): Promise<SyncResult | null> {
  const password = activatingPassword ?? passwords.get(uid)
  if (!password) return null
  if (inflight.has(uid)) return null
  inflight.add(uid)
  updateState(uid, { kind: 'checking', detail: 'A verificar alterações…' })
  try {
    const result = await doCycle(uid, password, context, reload)
    // Guardar a frase-passe em RAM só DEPOIS de verificar conta e cifra da nuvem.
    if (activatingPassword) passwords.set(uid, activatingPassword)
    updateState(uid, {
      kind: result.kind,
      detail:
        result.kind === 'uploaded'
          ? 'Alterações enviadas e cifradas na nuvem.'
          : result.kind === 'downloaded'
            ? 'Orçamento actualizado a partir da nuvem.'
            : 'Orçamento actualizado nos dois lados.',
    })
    return result
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Não foi possível sincronizar.'
    const kind: SyncState['kind'] = isConflict(error)
      ? 'conflict'
      : /Sem internet|Sem ligação/.test(detail)
        ? 'offline'
        : 'error'
    updateState(uid, { kind, detail })
    if (kind === 'conflict') passwords.delete(uid) // nunca tentar repetidamente no conflito
    throw error
  } finally {
    inflight.delete(uid)
  }
}

export async function enableAutoSync(
  uid: string,
  password: string,
  context: ServiceContext,
  reload?: () => void,
) {
  if (password.length < 12)
    throw new Error('A frase-passe do cofre deve ter pelo menos 12 caracteres.')
  return syncOnce(uid, context, reload, password)
}

/** Actualizar marcador após acção MANUAL validada, mesmo que a sincronização automática esteja desligada. */
export async function recordManualSync(
  uid: string,
  revision: number,
  context: ServiceContext,
  snapshotFingerprint?: string,
) {
  const fingerprint = snapshotFingerprint ?? (await localSnapshot(context)).fingerprint
  const baseline: SyncBaseline = { revision, fingerprint }
  storeSyncBaseline(uid, baseline)
}
