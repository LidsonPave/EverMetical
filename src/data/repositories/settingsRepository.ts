import { StorageError } from '../../domain/errors'
import {
  APP_SETTINGS_ID,
  createDefaultSettings,
  type AppSettings,
} from '../../domain/models/settings'
import { db, type EverMeticalDatabase } from '../db/database'

/** Lê as configurações; na primeira utilização cria as configurações por defeito. */
export async function loadSettings(database: EverMeticalDatabase = db): Promise<AppSettings> {
  try {
    return await database.transaction('rw', database.settings, async () => {
      const existing = await database.settings.get(APP_SETTINGS_ID)
      if (existing) {
        return existing
      }
      const defaults = createDefaultSettings()
      await database.settings.add(defaults)
      return defaults
    })
  } catch (error) {
    throw new StorageError('Não foi possível abrir os dados guardados neste dispositivo.', {
      cause: error,
    })
  }
}
