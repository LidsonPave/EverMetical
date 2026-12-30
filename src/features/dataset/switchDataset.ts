import { writeMarker } from './datasetMarker'

/**
 * Passa a abrir outro dataset. Não apaga, copia nem altera nenhum dos dois: só muda o marcador
 * e recarrega a app, que volta a abrir (e a pedir o PIN de) o dataset escolhido.
 */
export function switchDataset(name: string): boolean {
  if (!writeMarker(name)) return false
  window.location.reload()
  return true
}
