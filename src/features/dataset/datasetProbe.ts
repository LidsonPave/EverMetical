import { APP_SETTINGS_ID } from '../../domain/models/settings'
import { isDatasetName, LOCAL_DATASET, type DatasetInfo } from './datasetResolver'

const DATA_STORES = [
  'accounts',
  'transactions',
  'transfers',
  'debts',
  'xitiqueGroups',
  'savingsChallenges',
] as const

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Falha de leitura.'))
  })
}

/** Nomes das bases de dados do navegador, ou null se o navegador não sabe listar. */
export async function listDatabaseNames(): Promise<string[] | null> {
  const factory = indexedDB as IDBFactory & { databases?: () => Promise<IDBDatabaseInfo[]> }
  if (typeof factory.databases !== 'function') return null
  try {
    const all = await factory.databases()
    return all.flatMap((entry) => (entry.name ? [entry.name] : []))
  } catch {
    return null
  }
}

/**
 * Lê só o essencial de uma base JÁ LISTADA, sem a actualizar: abre sem número de versão
 * (nunca cria nem migra) e não devolve valores financeiros.
 */
export async function probeDataset(name: string): Promise<DatasetInfo | null> {
  const unreadable: DatasetInfo = { name, hasData: false, hasPin: false, unreadable: true }
  let missing = false
  let connection: IDBDatabase
  try {
    connection = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error ?? new Error('Falha ao abrir.'))
      open.onblocked = () => reject(new Error('Bloqueada.'))
      // Se a base não existir, o navegador tentaria criá-la: cancelar para nunca criar nada.
      open.onupgradeneeded = (event) => {
        if (event.oldVersion === 0) missing = true
        open.transaction?.abort()
      }
    })
  } catch {
    return missing ? null : unreadable
  }
  try {
    const names = Array.from(connection.objectStoreNames)
    const stores = names.filter(
      (store) => store === 'settings' || DATA_STORES.some((s) => s === store),
    )
    if (stores.length === 0) return { name, hasData: false, hasPin: false, unreadable: false }
    const tx = connection.transaction(stores, 'readonly')
    let hasData = false
    let hasPin = false
    if (names.includes('settings')) {
      const raw: unknown = await request<unknown>(
        tx.objectStore('settings').get(APP_SETTINGS_ID) as IDBRequest<unknown>,
      )
      const settings = (typeof raw === 'object' ? raw : null) as {
        onboardingCompleted?: unknown
        pin?: unknown
      } | null
      hasData = settings?.onboardingCompleted === true
      hasPin = settings?.pin !== undefined && settings.pin !== null
    }
    for (const store of DATA_STORES) {
      if (hasData) break
      if (names.includes(store) && (await request(tx.objectStore(store).count())) > 0)
        hasData = true
    }
    return { name, hasData, hasPin, unreadable: false }
  } catch {
    return unreadable
  } finally {
    connection.close()
  }
}

/** Lista e analisa só os datasets que a app reconhece e que existem. */
export async function discoverDatasets(): Promise<{
  listed: string[] | null
  infos: DatasetInfo[]
}> {
  const listed = await listDatabaseNames()
  // Sem listagem (navegador antigo) só se procura a base local, que nunca é criada ao sondar.
  const names = listed === null ? [LOCAL_DATASET] : listed.filter(isDatasetName)
  const probed = await Promise.all(names.map((name) => probeDataset(name)))
  return { listed, infos: probed.filter((info): info is DatasetInfo => info !== null) }
}
