/** Plano sem efeitos secundários: uma alteração offline nunca é descartada nem mesclada silenciosamente. */
export type SyncBaseline = {
  revision: number
  fingerprint: string
  /**
   * Marcador guardado por uma versão antiga do cálculo da impressão (v1). Só se lê, nunca se
   * escreve: a impressão de hoje não é comparável com ela, por isso decide-se pela revisão.
   */
  legacy?: true
}
/** Versão do cálculo da impressão (v2: sem versão do esquema e sem tabelas vazias). */
const FINGERPRINT_VERSION = 2

export type SyncDecision = 'upload-new' | 'upload' | 'download' | 'equal' | 'noop' | 'conflict'

export function decideSync(
  local: string,
  remote: { revision: number; fingerprint: string } | null,
  baseline: SyncBaseline | null,
): SyncDecision {
  if (!remote) return baseline ? 'conflict' : 'upload-new'
  if (!baseline) return local === remote.fingerprint ? 'equal' : 'conflict'
  if (baseline.legacy) return decideLegacy(local, remote, baseline)
  if (remote.revision < baseline.revision) return 'conflict'
  if (remote.revision === baseline.revision) {
    if (remote.fingerprint !== baseline.fingerprint) return 'conflict'
    return local === baseline.fingerprint ? 'noop' : 'upload'
  }
  if (local !== baseline.fingerprint) return 'conflict'
  return local === remote.fingerprint ? 'equal' : 'download'
}

/**
 * Marcador de uma versão antiga do cálculo: a impressão guardada não é comparável com a de hoje.
 * Só se confia na revisão, que é um número do servidor, e nunca se descarrega por cima de dados
 * locais que não se sabe se mudaram (conflito, sem substituir nada).
 */
function decideLegacy(
  local: string,
  remote: { revision: number; fingerprint: string },
  baseline: SyncBaseline,
): SyncDecision {
  if (remote.revision < baseline.revision) return 'conflict'
  if (local === remote.fingerprint) return 'equal'
  return remote.revision === baseline.revision ? 'upload' : 'conflict'
}

export function syncBaselineKey(uid: string): string {
  return `evermetical:auto-sync-base:v1:${uid}`
}

export function readSyncBaseline(uid: string): SyncBaseline | null {
  try {
    const raw = localStorage.getItem(syncBaselineKey(uid))
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const b = value as Partial<SyncBaseline> & { version?: unknown }
    if (!Number.isSafeInteger(b.revision) || (b.revision as number) < 0) return null
    if (typeof b.fingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(b.fingerprint)) return null
    const base = { revision: b.revision as number, fingerprint: b.fingerprint }
    return b.version === FINGERPRINT_VERSION ? base : { ...base, legacy: true }
  } catch {
    return null
  }
}

export function storeSyncBaseline(uid: string, baseline: SyncBaseline): void {
  if (
    !Number.isSafeInteger(baseline.revision) ||
    baseline.revision < 0 ||
    !/^[a-f0-9]{64}$/.test(baseline.fingerprint)
  )
    throw new Error('Marcador de sincronização inválido.')
  const { revision, fingerprint } = baseline
  localStorage.setItem(
    syncBaselineKey(uid),
    JSON.stringify({ revision, fingerprint, version: FINGERPRINT_VERSION }),
  )
}
