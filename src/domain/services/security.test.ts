// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { loadSettings } from '../../data/repositories/settingsRepository'
import { createAccount } from './accountService'
import type { ServiceContext } from './context'
import {
  checkPin,
  disablePin,
  eraseAllData,
  setBiometricCredential,
  setLockDelay,
  setPin,
} from './securityService'

let counter = 0
function setup() {
  counter += 1
  let clock = new Date('2026-09-26T10:00:00')
  const context: ServiceContext = {
    database: createDatabase(`evermetical-seguranca-${counter}`),
    now: () => clock,
    createId: () => `id-${counter}`,
  }
  const advance = (seconds: number) => {
    clock = new Date(clock.getTime() + seconds * 1000)
  }
  return { context, advance }
}

describe('PIN e bloqueio (D55)', () => {
  it('liga o PIN sem o guardar como está; por defeito bloqueia após 1 minuto', async () => {
    const { context } = setup()
    const settings = await setPin('2580', context)

    expect(settings.pinEnabled).toBe(true)
    expect(settings.lockAfterSeconds).toBe(60)
    expect(JSON.stringify(settings).includes('2580')).toBe(false)
    expect(await checkPin('2580', context)).toEqual({ ok: true })
    await expect(setPin('12', context)).rejects.toThrow('4 a 6 números')
  })

  it('5 erros seguidos pedem 30 s de espera; durante a espera nem o certo entra', async () => {
    const { context, advance } = setup()
    await setPin('2580', context)

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      expect(await checkPin('0000', context)).toEqual({
        ok: false,
        failures: attempt,
        waitSeconds: 0,
      })
    }
    expect(await checkPin('0000', context)).toEqual({ ok: false, failures: 5, waitSeconds: 30 })
    expect(await checkPin('2580', context)).toEqual({ ok: false, failures: 5, waitSeconds: 30 })

    advance(31)
    expect(await checkPin('2580', context)).toEqual({ ok: true })
    const settings = await loadSettings(context.database)
    expect(settings.pinFailures).toBe(undefined)
    expect(settings.pinLockedUntil).toBe(undefined)
  })

  it('impressão digital só com PIN; desligar o PIN apaga tudo do bloqueio', async () => {
    const { context } = setup()
    await expect(setBiometricCredential('cred', context)).rejects.toThrow('Primeiro cria um PIN.')

    await setPin('2580', context)
    await setBiometricCredential('cred', context)
    await setLockDelay(0, context)
    await expect(setLockDelay(10, context)).rejects.toThrow('desconhecida')

    const off = await disablePin(context)
    expect(off.pinEnabled).toBe(false)
    expect(off.pin).toBe(undefined)
    expect(off.biometricCredentialId).toBe(undefined)
  })
})

describe('apagar todos os dados (D54)', () => {
  it('deixa a app como nova', async () => {
    const { context } = setup()
    await createAccount({ name: 'Carteira', type: 'cash', openingBalance: 5000 }, context)
    await setPin('2580', context)

    await eraseAllData(context)

    expect(await context.database.accounts.count()).toBe(0)
    expect(await context.database.transactions.count()).toBe(0)
    const settings = await loadSettings(context.database)
    expect(settings.pinEnabled).toBe(false)
    expect(settings.onboardingCompleted).toBe(false)
  })
})
