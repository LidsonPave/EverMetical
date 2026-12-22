/**
 * Escolha do conjunto de dados (dataset) que a app abre — D66.
 *
 * Regras (docs/DECISIONS.md D66, D70):
 * - nunca abrir um nome de base de dados que não esteja listado (abrir cria uma base vazia);
 * - nunca começar uma configuração inicial se existir qualquer dataset com dados;
 * - o início de sessão nunca muda sozinho o dataset activo;
 * - nenhuma base de dados é apagada, copiada ou renomeada aqui.
 */

/** Dataset local, sem conta: a base original da app. */
export const LOCAL_DATASET = 'evermetical'

const ACCOUNT_PREFIX = 'evermetical-account-'
const UID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Cada identidade online tem uma base independente. */
export function accountDatasetName(uid: string): string {
  if (!UID_PATTERN.test(uid)) throw new Error('Identificador de conta inválido.')
  return `${ACCOUNT_PREFIX}${uid.toLowerCase()}`
}

export function isDatasetName(name: unknown): name is string {
  if (typeof name !== 'string') return false
  if (name === LOCAL_DATASET) return true
  return name.startsWith(ACCOUNT_PREFIX) && UID_PATTERN.test(name.slice(ACCOUNT_PREFIX.length))
}

export function isAccountDataset(name: string): boolean {
  return name !== LOCAL_DATASET && isDatasetName(name)
}

/** O que se sabe de um dataset existente, sem valores financeiros. */
export interface DatasetInfo {
  name: string
  hasData: boolean
  hasPin: boolean
  /** Não foi possível ler (por exemplo, versão mais nova): conta sempre como "tem dados". */
  unreadable: boolean
}

export type DatasetResolution =
  | { kind: 'open'; name: string; reason: 'marker' | 'session' | 'only-dataset' | 'new-account' }
  | { kind: 'choose'; candidates: DatasetInfo[] }
  | { kind: 'start' }

export interface ResolveInput {
  /** Marcador guardado (já validado ou não). */
  marker: string | null
  /** Conta com sessão guardada neste dispositivo, se existir. */
  sessionUid: string | null
  /** Nomes listados por indexedDB.databases(); null se o navegador não o suporta. */
  listed: string[] | null
  /** Informação dos datasets listados que a app reconhece. */
  infos: DatasetInfo[]
}

function occupied(info: DatasetInfo): boolean {
  return info.hasData || info.unreadable
}

export function resolveDataset(input: ResolveInput): DatasetResolution {
  const { listed, infos } = input
  const marker = isDatasetName(input.marker) ? input.marker : null
  const sessionDataset = input.sessionUid ? accountDatasetName(input.sessionUid) : null
  const known = (name: string) => listed === null || listed.includes(name)
  const occupiedOthers = (except: string) =>
    infos.filter((info) => info.name !== except && occupied(info))

  // 1. Marcador válido. Se apontar para uma base que não existe mas houver outras com dados,
  //    o marcador é suspeito: pergunta-se, não se adivinha.
  if (marker) {
    if (known(marker) || occupiedOthers(marker).length === 0) {
      return { kind: 'open', name: marker, reason: 'marker' }
    }
    return { kind: 'choose', candidates: infos.filter(occupied) }
  }

  // 2. Sem marcador mas com sessão guardada (utilizadores que já existiam).
  if (sessionDataset) {
    if (known(sessionDataset)) return { kind: 'open', name: sessionDataset, reason: 'session' }
    const others = occupiedOthers(sessionDataset)
    if (others.length === 0) return { kind: 'open', name: sessionDataset, reason: 'new-account' }
    // Conta nova num dispositivo que já tem dados: nunca decidir sozinho.
    return { kind: 'choose', candidates: others }
  }

  // 3. Sem marcador nem sessão: usar o que existir no dispositivo.
  const withData = infos.filter(occupied)
  if (withData.length === 0) return { kind: 'start' }
  if (withData.length === 1) {
    const only = withData[0]
    if (only) return { kind: 'open', name: only.name, reason: 'only-dataset' }
  }
  return { kind: 'choose', candidates: withData }
}
