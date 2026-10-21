/** Plano sem efeitos secundários: uma alteração offline nunca é descartada nem mesclada silenciosamente. */
export type SyncBaseline = { revision: number; fingerprint: string }
export type SyncDecision = 'upload-new' | 'upload' | 'download' | 'equal' | 'noop' | 'conflict'

export function decideSync(
  local: string,
  remote: { revision: number; fingerprint: string } | null,
  baseline: SyncBaseline | null,
): SyncDecision {
  if (!remote) return baseline ? 'conflict' : 'upload-new'
  if (!baseline) return local === remote.fingerprint ? 'equal' : 'conflict'
  if (remote.revision < baseline.revision) return 'conflict'
  if (remote.revision === baseline.revision) {
    if (remote.fingerprint !== baseline.fingerprint) return 'conflict'
    return local === baseline.fingerprint ? 'noop' : 'upload'
  }
  if (local !== baseline.fingerprint) return 'conflict'
  return local === remote.fingerprint ? 'equal' : 'download'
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
    const b = value as Partial<SyncBaseline>
    return Number.isSafeInteger(b.revision) && (b.revision as number) >= 0 &&
      typeof b.fingerprint === 'string' && /^[a-f0-9]{64}$/.test(b.fingerprint)
      ? b as SyncBaseline : null
  } catch { return null }
}

export function storeSyncBaseline(uid: string, baseline: SyncBaseline): void {
  if (!Number.isSafeInteger(baseline.revision) || baseline.revision < 0 ||
      !/^[a-f0-9]{64}$/.test(baseline.fingerprint)) throw new Error('Marcador de sincronização inválido.')
  localStorage.setItem(syncBaselineKey(uid), JSON.stringify(baseline))
}
