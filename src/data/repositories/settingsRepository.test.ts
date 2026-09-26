import { describe, expect, it } from 'vitest'
import { StorageError } from '../../domain/errors'
import { createDatabase } from '../db/database'
import { loadSettings } from './settingsRepository'

let counter = 0
function newTestDatabase() {
  counter += 1
  return createDatabase(`evermetical-teste-${counter}`)
}

describe('settingsRepository.loadSettings', () => {
  it('cria as configurações por defeito na primeira utilização', async () => {
    const database = newTestDatabase()

    const settings = await loadSettings(database)

    expect(settings).toEqual({
      id: 'app',
      theme: 'system',
      pinEnabled: false,
      onboardingCompleted: false,
    })
  })

  it('não duplica as configurações nas utilizações seguintes', async () => {
    const database = newTestDatabase()

    await loadSettings(database)
    await loadSettings(database)

    expect(await database.settings.count()).toBe(1)
  })

  it('converte falhas de armazenamento em StorageError', async () => {
    const database = newTestDatabase()
    database.close()

    await expect(loadSettings(database)).rejects.toBeInstanceOf(StorageError)
  })
})
