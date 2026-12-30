// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { loadSettings } from '../../data/repositories/settingsRepository'
import { createAccount } from '../../domain/services/accountService'
import type { ServiceContext } from '../../domain/services/context'
import { createDebt } from '../../domain/services/debtService'
import { checkPin, setPin } from '../../domain/services/securityService'
import { exportBackup } from '../../domain/services/backupService'
import { backupFingerprint } from '../sync/autoSyncSnapshot'
import type { BackupFile } from '../../domain/backup/backupFormat'
import { MARKER_KEY } from './datasetMarker'
import { JOURNAL_KEY, PREVIOUS_KEY } from './linkJournal'
import { linkLocalDataToAccount, type LinkOptions } from './linkService'

const SOURCE = 'evermetical'
const TARGET = 'evermetical-account-11111111-1111-4111-8111-111111111111'

class MemoryStorage {
  private values = new Map<string, string>()
  getItem(key: string) {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.values.set(key, value)
  }
  removeItem(key: string) {
    this.values.delete(key)
  }
}

let counter = 0
function context(label: string): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`ligar-${label}-${counter}`),
    now: () => new Date('2026-12-24T10:00:00'),
    createId: () => {
      id += 1
      return `id-${label}-${counter}-${id}`
    },
  }
}

async function setup(options: { pin?: string } = {}) {
  const source = context('origem')
  const target = context('destino')
  await createAccount({ name: 'Carteira', type: 'cash', openingBalance: 500000 }, source)
  await createDebt({ direction: 'payable', personName: 'Tio João', amount: 100000 }, source)
  await loadSettings(source.database)
  await source.database.settings.update('app', { onboardingCompleted: true })
  if (options.pin) await setPin(options.pin, source)
  await loadSettings(target.database) // o StorageGate cria as configurações por defeito
  const storage = new MemoryStorage()
  const base: LinkOptions = {
    source,
    target,
    sourceName: SOURCE,
    targetName: TARGET,
    pin: { kind: 'none' },
    cloudVaultExists: false,
    storage,
  }
  return { source, target, storage, base }
}

async function fingerprintOf(ctx: ServiceContext): Promise<string> {
  const { text } = await exportBackup({ recordBackup: false }, ctx)
  return backupFingerprint(JSON.parse(text) as BackupFile)
}

async function rows(ctx: ServiceContext): Promise<number> {
  return (await ctx.database.accounts.count()) + (await ctx.database.debts.count())
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ligar dados locais a uma conta', () => {
  it('copia tudo, verifica, activa o destino e não altera a origem', async () => {
    const { source, target, storage, base } = await setup()
    const before = await fingerprintOf(source)
    const result = await linkLocalDataToAccount(base)

    expect(result).toMatchObject({ ok: true, previous: SOURCE })
    expect(await fingerprintOf(target)).toBe(before)
    expect(await fingerprintOf(source)).toBe(before)
    expect(await rows(target)).toBe(2)
    expect(await rows(source)).toBe(2)
    expect(storage.getItem(MARKER_KEY)).toBe(TARGET)
    expect(storage.getItem(PREVIOUS_KEY)).toBe(SOURCE)
    expect(storage.getItem(JOURNAL_KEY)).toBeNull()
  })

  it('entrega a cópia de segurança verificada antes de copiar', async () => {
    const { base } = await setup()
    const onBackup = vi.fn()
    await linkLocalDataToAccount({ ...base, onBackup })
    expect(onBackup).toHaveBeenCalledTimes(1)
    const text = (onBackup.mock.calls[0]?.[0] as { text: string }).text
    expect((JSON.parse(text) as BackupFile).data.accounts).toHaveLength(1)
  })

  it('se a cópia de segurança não ficar guardada, não avança', async () => {
    const { target, storage, base } = await setup()
    const result = await linkLocalDataToAccount({
      ...base,
      onBackup: () => {
        throw new Error('sem espaço')
      },
    })
    expect(result).toEqual({ ok: false, reason: 'backup-not-saved' })
    expect(await rows(target)).toBe(0)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
  })
})

describe('recusas: nunca substituir nem misturar', () => {
  it('cofre da nuvem com dados', async () => {
    const { target, base } = await setup()
    const result = await linkLocalDataToAccount({ ...base, cloudVaultExists: true })
    expect(result).toEqual({ ok: false, reason: 'vault-exists' })
    expect(await rows(target)).toBe(0)
  })

  it('destino com dados próprios', async () => {
    const { target, storage, base } = await setup()
    await createAccount({ name: 'Outra', type: 'cash', openingBalance: 1 }, target)
    const before = await fingerprintOf(target)
    const result = await linkLocalDataToAccount(base)
    expect(result).toEqual({ ok: false, reason: 'target-not-empty' })
    expect(await fingerprintOf(target)).toBe(before)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
  })

  it('origem sem dados', async () => {
    const { base } = await setup()
    const empty = context('vazia')
    const result = await linkLocalDataToAccount({ ...base, source: empty })
    expect(result).toEqual({ ok: false, reason: 'source-empty' })
  })
})

describe('PIN ao ligar (D70)', () => {
  it('mantém o PIN: confirma o actual e cria um registo novo, sem copiar o antigo', async () => {
    const { source, target, base } = await setup({ pin: '2580' })
    const oldRecord = (await loadSettings(source.database)).pin
    const result = await linkLocalDataToAccount({
      ...base,
      pin: { kind: 'keep', currentPin: '2580' },
    })
    expect(result.ok).toBe(true)
    expect(await checkPin('2580', target)).toEqual({ ok: true })
    const newRecord = (await loadSettings(target.database)).pin
    expect(newRecord?.salt).not.toBe(oldRecord?.salt)
    expect(newRecord?.hash).not.toBe(oldRecord?.hash)
    expect((await loadSettings(source.database)).pin).toEqual(oldRecord)
  })

  it('define outro PIN no destino e a origem continua com o antigo', async () => {
    const { source, target, base } = await setup({ pin: '2580' })
    const result = await linkLocalDataToAccount({ ...base, pin: { kind: 'new', pin: '135790' } })
    expect(result.ok).toBe(true)
    expect(await checkPin('135790', target)).toEqual({ ok: true })
    expect((await checkPin('135790', source)).ok).toBe(false)
    expect(await checkPin('2580', source)).toEqual({ ok: true })
  })

  it('impressão digital confirmada pelo sistema: a credencial é reutilizada', async () => {
    const { source, target, base } = await setup({ pin: '2580' })
    await source.database.settings.update('app', { biometricCredentialId: 'cred-1' })
    const result = await linkLocalDataToAccount({
      ...base,
      pin: { kind: 'keep', currentPin: '2580' },
      biometric: { credentialId: 'cred-1', verify: () => Promise.resolve(true) },
    })
    expect(result).toMatchObject({ ok: true, biometric: 'reused' })
    expect((await loadSettings(target.database)).biometricCredentialId).toBe('cred-1')
    expect((await loadSettings(source.database)).biometricCredentialId).toBe('cred-1')
  })

  it('impressão digital não confirmada: não se transfere, o PIN mantém a protecção', async () => {
    const { source, target, base } = await setup({ pin: '2580' })
    await source.database.settings.update('app', { biometricCredentialId: 'cred-1' })
    const result = await linkLocalDataToAccount({
      ...base,
      pin: { kind: 'keep', currentPin: '2580' },
      biometric: { credentialId: 'cred-1', verify: () => Promise.resolve(false) },
    })
    expect(result).toMatchObject({ ok: true, biometric: 'needs-registration' })
    const settings = await loadSettings(target.database)
    expect(settings.biometricCredentialId).toBeUndefined()
    expect(settings.pinEnabled).toBe(true)
    expect(await checkPin('2580', target)).toEqual({ ok: true })
    expect((await loadSettings(source.database)).biometricCredentialId).toBe('cred-1')
  })

  it('sem impressão digital na origem, nada a registar', async () => {
    const { base } = await setup({ pin: '2580' })
    const result = await linkLocalDataToAccount({
      ...base,
      pin: { kind: 'keep', currentPin: '2580' },
    })
    expect(result).toMatchObject({ ok: true, biometric: 'none' })
  })

  it('exige PIN no destino quando a origem tem PIN', async () => {
    const { target, storage, base } = await setup({ pin: '2580' })
    const result = await linkLocalDataToAccount(base)
    expect(result).toEqual({ ok: false, reason: 'pin-required' })
    expect(await rows(target)).toBe(0)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
  })

  it('PIN errado não altera dados e conta como tentativa falhada', async () => {
    const { source, target, storage, base } = await setup({ pin: '2580' })
    const before = await fingerprintOf(source)
    const result = await linkLocalDataToAccount({
      ...base,
      pin: { kind: 'keep', currentPin: '0000' },
    })
    expect(result).toMatchObject({ ok: false, reason: 'pin-wrong' })
    expect(await rows(target)).toBe(0)
    expect(await fingerprintOf(source)).toBe(before)
    expect((await loadSettings(source.database)).pinFailures).toBe(1)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
  })

  it('PIN novo inválido é recusado antes de mexer em dados', async () => {
    const { target, base } = await setup()
    const result = await linkLocalDataToAccount({ ...base, pin: { kind: 'new', pin: '12' } })
    expect(result).toEqual({ ok: false, reason: 'pin-invalid' })
    expect(await rows(target)).toBe(0)
  })
})

describe('falhas durante a ligação', () => {
  it('falha a meio da cópia (disco cheio): o destino fica vazio e o marcador não muda', async () => {
    const { source, target, storage, base } = await setup()
    const before = await fingerprintOf(source)
    vi.spyOn(target.database.debts, 'bulkAdd').mockRejectedValue(new Error('QuotaExceededError'))
    const result = await linkLocalDataToAccount(base)
    expect(result).toEqual({ ok: false, reason: 'copy-failed' })
    expect(await rows(target)).toBe(0) // as contas já adicionadas foram desfeitas
    expect(await fingerprintOf(source)).toBe(before)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
  })

  it('cópia que não bate certo na verificação é desfeita e não é activada', async () => {
    const { source, target, storage, base } = await setup()
    const before = await fingerprintOf(source)
    const result = await linkLocalDataToAccount({
      ...base,
      afterStep: async (step) => {
        if (step === 'copied') await target.database.debts.clear() // simula corrupção
      },
    })
    expect(result).toEqual({ ok: false, reason: 'verify-failed' })
    expect(await rows(target)).toBe(0)
    expect(await fingerprintOf(source)).toBe(before)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
    expect(storage.getItem(JOURNAL_KEY)).toBeNull()
  })

  for (const crashAt of ['backup-verified', 'copied', 'verified'] as const) {
    it(`interrupção depois de «${crashAt}»: nada é activado e a repetição conclui`, async () => {
      const { source, target, storage, base } = await setup({ pin: '2580' })
      const before = await fingerprintOf(source)
      const pin = { kind: 'keep', currentPin: '2580' } as const

      await expect(
        linkLocalDataToAccount({
          ...base,
          pin,
          afterStep: (step) => {
            if (step === crashAt) throw new Error('app fechada')
          },
        }),
      ).rejects.toThrow('app fechada')
      expect(storage.getItem(MARKER_KEY)).toBeNull() // continua a abrir a origem
      expect(await fingerprintOf(source)).toBe(before)
      expect(JSON.parse(storage.getItem(JOURNAL_KEY) ?? '{}')).toMatchObject({ step: crashAt })

      const retry = await linkLocalDataToAccount({ ...base, pin })
      expect(retry.ok).toBe(true)
      expect(await fingerprintOf(target)).toBe(before)
      expect(await rows(target)).toBe(2)
      expect(await checkPin('2580', target)).toEqual({ ok: true })
      expect(storage.getItem(MARKER_KEY)).toBe(TARGET)
    })
  }

  it('não limpa um destino com dados que não são a nossa cópia interrompida', async () => {
    const { target, storage, base } = await setup()
    await expect(
      linkLocalDataToAccount({
        ...base,
        afterStep: (step) => {
          if (step === 'copied') throw new Error('app fechada')
        },
      }),
    ).rejects.toThrow()
    await createAccount({ name: 'Nova', type: 'cash', openingBalance: 5 }, target) // muda o destino
    const retry = await linkLocalDataToAccount(base)
    expect(retry).toEqual({ ok: false, reason: 'target-not-empty' })
    expect(await target.database.accounts.count()).toBe(2)
    expect(storage.getItem(MARKER_KEY)).toBeNull()
  })
})
