import { isDatasetName } from './datasetResolver'

/** O marcador só diz qual dataset abrir; não contém dados nem segredos. */
export const MARKER_KEY = 'evermetical:dataset:v1'

export function readMarker(storage: Pick<Storage, 'getItem'> = window.localStorage): string | null {
  try {
    const value = storage.getItem(MARKER_KEY)
    return isDatasetName(value) ? value : null
  } catch {
    return null
  }
}

export function writeMarker(
  name: string,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): boolean {
  if (!isDatasetName(name)) return false
  try {
    storage.setItem(MARKER_KEY, name)
    return true
  } catch {
    return false
  }
}
