// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { loadSettings } from '../../data/repositories/settingsRepository'
import type { ServiceContext } from './context'
import { dismissEviMessage, eviStateOf, resetEviTips, setEviTips } from './eviService'

let counter = 0
function setup(): ServiceContext {
  counter += 1
  return {
    database: createDatabase(`evermetical-evi-${counter}`),
    now: () => new Date('2026-09-28T10:00:00'),
    createId: () => 'id',
  }
}

describe('estado da Evi (EVI §8)', () => {
  it('fechar, desligar dicas e mostrar outra vez', async () => {
    const context = setup()
    expect(eviStateOf(await loadSettings(context.database))).toEqual({
      seen: {},
      dismissed: {},
      tips: true,
    })

    await dismissEviMessage({ id: 'tip.reports', repeat: 'once' }, context)
    await dismissEviMessage(
      { id: 'tip.overspent', repeat: 'untilChange', changeKey: 'comida:20000' },
      context,
    )
    await setEviTips(false, context)
    let evi = eviStateOf(await loadSettings(context.database))
    expect(Object.keys(evi.seen)).toEqual(['tip.reports'])
    expect(evi.dismissed).toEqual({ 'tip.overspent': 'comida:20000' })
    expect(evi.tips).toBe(false)

    await resetEviTips(context)
    evi = eviStateOf(await loadSettings(context.database))
    expect(evi).toEqual({ seen: {}, dismissed: {}, tips: false })
  })
})
