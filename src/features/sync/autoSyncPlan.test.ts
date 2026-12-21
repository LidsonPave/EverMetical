import { beforeEach, describe, expect, it } from 'vitest'
import { decideSync, readSyncBaseline, storeSyncBaseline } from './autoSyncPlan'

const a = 'a'.repeat(64)
const b = 'b'.repeat(64)
const uid = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'

describe('sincronização segura entre dispositivos', () => {
  beforeEach(() => localStorage.clear())
  it('permite a primeira cópia apenas num cofre vazio', () => {
    expect(decideSync(a, null, null)).toBe('upload-new')
    expect(decideSync(a, { revision: 0, fingerprint: b }, null)).toBe('conflict')
    expect(decideSync(a, { revision: 0, fingerprint: a }, null)).toBe('equal')
  })
  it('envia alterações locais só quando a nuvem não mudou', () => {
    expect(decideSync(b, { revision: 5, fingerprint: a }, { revision: 5, fingerprint: a })).toBe(
      'upload',
    )
    expect(decideSync(a, { revision: 5, fingerprint: a }, { revision: 5, fingerprint: a })).toBe(
      'noop',
    )
  })
  it('descarrega alterações remotas apenas quando o dispositivo está limpo', () => {
    expect(decideSync(a, { revision: 6, fingerprint: b }, { revision: 5, fingerprint: a })).toBe(
      'download',
    )
    expect(decideSync(b, { revision: 6, fingerprint: b }, { revision: 5, fingerprint: a })).toBe(
      'conflict',
    )
  })
  it('bloqueia alterações concorrentes de ambos os lados, inclusive eliminação do cofre', () => {
    expect(
      decideSync('c'.repeat(64), { revision: 6, fingerprint: b }, { revision: 5, fingerprint: a }),
    ).toBe('conflict')
    expect(decideSync(a, null, { revision: 3, fingerprint: a })).toBe('conflict')
    expect(decideSync(a, { revision: 2, fingerprint: a }, { revision: 3, fingerprint: a })).toBe(
      'conflict',
    )
    expect(decideSync(a, { revision: 3, fingerprint: b }, { revision: 3, fingerprint: a })).toBe(
      'conflict',
    )
  })
  it('não mistura marcadores de contas diferentes', () => {
    storeSyncBaseline(uid, { revision: 8, fingerprint: a })
    expect(readSyncBaseline(uid)).toEqual({ revision: 8, fingerprint: a })
    expect(readSyncBaseline(other)).toBeNull()
  })
  it('recusa marcadores malformados ou alterados', () => {
    expect(() => storeSyncBaseline(uid, { revision: -1, fingerprint: a })).toThrow()
    expect(() => storeSyncBaseline(uid, { revision: 0, fingerprint: 'x' })).toThrow()
  })

  describe('marcador guardado por uma versão antiga do cálculo', () => {
    const key = (id: string) => `evermetical:auto-sync-base:v1:${id}`
    it('reconhece o marcador antigo (sem versão) e o novo', () => {
      localStorage.setItem(key(uid), JSON.stringify({ revision: 4, fingerprint: a }))
      expect(readSyncBaseline(uid)).toEqual({ revision: 4, fingerprint: a, legacy: true })
      storeSyncBaseline(uid, { revision: 5, fingerprint: b })
      expect(readSyncBaseline(uid)).toEqual({ revision: 5, fingerprint: b })
    })
    it('nunca escreve o sinal de marcador antigo', () => {
      storeSyncBaseline(uid, { revision: 5, fingerprint: b, legacy: true })
      expect(readSyncBaseline(uid)).toEqual({ revision: 5, fingerprint: b })
    })
    it('nuvem não mudou e os dados são iguais: nada a fazer (sem conflito falso)', () => {
      expect(
        decideSync(
          b,
          { revision: 4, fingerprint: b },
          { revision: 4, fingerprint: a, legacy: true },
        ),
      ).toBe('equal')
    })
    it('nuvem não mudou e o dispositivo tem alterações: envia', () => {
      expect(
        decideSync(
          b,
          { revision: 4, fingerprint: a },
          { revision: 4, fingerprint: a, legacy: true },
        ),
      ).toBe('upload')
    })
    it('nuvem mudou e os dados diferem: conflito, nunca descarrega por cima', () => {
      expect(
        decideSync(
          b,
          { revision: 5, fingerprint: a },
          { revision: 4, fingerprint: a, legacy: true },
        ),
      ).toBe('conflict')
    })
    it('nuvem com revisão anterior ao marcador: conflito', () => {
      expect(
        decideSync(
          a,
          { revision: 3, fingerprint: a },
          { revision: 4, fingerprint: a, legacy: true },
        ),
      ).toBe('conflict')
    })
    it('cofre apagado com marcador antigo: conflito', () => {
      expect(decideSync(a, null, { revision: 4, fingerprint: a, legacy: true })).toBe('conflict')
    })
  })
})
