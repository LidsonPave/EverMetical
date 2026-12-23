import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { createDefaultSettings } from '../../domain/models/settings'
import { discoverDatasets, listDatabaseNames, probeDataset } from './datasetProbe'
import { accountDatasetName, LOCAL_DATASET } from './datasetResolver'

const UID = '11111111-1111-4111-8111-111111111111'

async function wipe() {
  for (const name of (await listDatabaseNames()) ?? []) {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(name)
      req.onsuccess = () => resolve()
      req.onerror = () => resolve()
      req.onblocked = () => resolve()
    })
  }
}

describe('sondagem de datasets', () => {
  beforeEach(wipe)

  it('uma base que não existe não é criada nem aparece como vazia', async () => {
    expect(await probeDataset(LOCAL_DATASET)).toBeNull()
    expect(await listDatabaseNames()).toEqual([])
  })

  it('base criada pela app, sem dados, é lida como vazia e não é alterada', async () => {
    const database = createDatabase(LOCAL_DATASET)
    await database.open()
    database.close()
    expect(await probeDataset(LOCAL_DATASET)).toEqual({
      name: LOCAL_DATASET,
      hasData: false,
      hasPin: false,
      unreadable: false,
    })
  })

  it('reconhece dados e PIN sem abrir a base com a versão da app', async () => {
    const name = accountDatasetName(UID)
    const database = createDatabase(name)
    await database.settings.put({
      ...createDefaultSettings(),
      pinEnabled: true,
      onboardingCompleted: true,
      pin: { hash: 'x', salt: 'y', iterations: 1, length: 4 },
    })
    const before = database.verno
    database.close()
    const result = await probeDataset(name)
    expect(result).toMatchObject({ name, hasData: true, hasPin: true, unreadable: false })
    const again = createDatabase(name)
    await again.open()
    expect(again.verno).toBe(before)
    again.close()
  })

  it('descobre só datasets que a app reconhece', async () => {
    const database = createDatabase(LOCAL_DATASET)
    await database.open()
    database.close()
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('outra-app', 1)
      req.onsuccess = () => {
        req.result.close()
        resolve()
      }
      req.onerror = () => reject(req.error ?? new Error('Falha ao abrir.'))
    })
    const found = await discoverDatasets()
    expect(found.infos.map((i) => i.name)).toEqual([LOCAL_DATASET])
  })
})
