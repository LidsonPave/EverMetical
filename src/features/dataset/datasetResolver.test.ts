import { describe, expect, it } from 'vitest'
import {
  accountDatasetName,
  isDatasetName,
  LOCAL_DATASET,
  resolveDataset,
  type DatasetInfo,
} from './datasetResolver'

const UID_A = '11111111-1111-4111-8111-111111111111'
const UID_B = '22222222-2222-4222-8222-222222222222'
const A = accountDatasetName(UID_A)
const B = accountDatasetName(UID_B)

function info(name: string, extra: Partial<DatasetInfo> = {}): DatasetInfo {
  return { name, hasData: true, hasPin: false, unreadable: false, ...extra }
}

describe('nomes de datasets', () => {
  it('usa bases distintas para contas distintas, sem reutilizar a base local', () => {
    expect(A).not.toBe(B)
    expect(A).not.toBe(LOCAL_DATASET)
  })

  it('não aceita identificadores nem nomes que a app não gerou', () => {
    expect(() => accountDatasetName('some-other-namespace')).toThrow(
      'Identificador de conta inválido',
    )
    expect(isDatasetName('evermetical')).toBe(true)
    expect(isDatasetName(A)).toBe(true)
    expect(isDatasetName('evermetical-account-x')).toBe(false)
    expect(isDatasetName('outra-app')).toBe(false)
    expect(isDatasetName(null)).toBe(false)
  })
})

describe('resolveDataset', () => {
  it('marcador válido abre esse dataset sem depender de sessão nem de rede', () => {
    expect(
      resolveDataset({
        marker: LOCAL_DATASET,
        sessionUid: null,
        listed: [LOCAL_DATASET],
        infos: [info(LOCAL_DATASET)],
      }),
    ).toEqual({
      kind: 'open',
      name: LOCAL_DATASET,
      reason: 'marker',
    })
  })

  it('marcador de conta sem sessão continua a abrir os dados locais da conta', () => {
    expect(resolveDataset({ marker: A, sessionUid: null, listed: [A], infos: [info(A)] })).toEqual({
      kind: 'open',
      name: A,
      reason: 'marker',
    })
  })

  it('marcador que aponta para uma base inexistente enquanto há outra com dados: pergunta', () => {
    const result = resolveDataset({
      marker: A,
      sessionUid: null,
      listed: [LOCAL_DATASET],
      infos: [info(LOCAL_DATASET)],
    })
    expect(result.kind).toBe('choose')
  })

  it('marcador de conta nova, sem mais dados no dispositivo: abre-a', () => {
    expect(resolveDataset({ marker: A, sessionUid: null, listed: [], infos: [] })).toMatchObject({
      kind: 'open',
      name: A,
    })
  })

  it('marcador corrompido é ignorado', () => {
    expect(resolveDataset({ marker: 'lixo', sessionUid: null, listed: [], infos: [] })).toEqual({
      kind: 'start',
    })
  })

  it('utilizador existente com sessão e sem marcador: mantém a sua base de conta', () => {
    expect(
      resolveDataset({
        marker: null,
        sessionUid: UID_A,
        listed: [A, LOCAL_DATASET],
        infos: [info(A), info(LOCAL_DATASET)],
      }),
    ).toEqual({
      kind: 'open',
      name: A,
      reason: 'session',
    })
  })

  it('início de sessão numa conta nova com dados locais antigos: nunca decide sozinho', () => {
    const result = resolveDataset({
      marker: null,
      sessionUid: UID_B,
      listed: [LOCAL_DATASET],
      infos: [info(LOCAL_DATASET)],
    })
    expect(result).toEqual({ kind: 'choose', candidates: [info(LOCAL_DATASET)] })
  })

  it('conta nova num dispositivo vazio abre a base nova da conta', () => {
    expect(resolveDataset({ marker: null, sessionUid: UID_B, listed: [], infos: [] })).toEqual({
      kind: 'open',
      name: B,
      reason: 'new-account',
    })
  })

  it('dispositivo vazio: apresentação inicial', () => {
    expect(resolveDataset({ marker: null, sessionUid: null, listed: [], infos: [] })).toEqual({
      kind: 'start',
    })
  })

  it('bases vazias criadas por engano não impedem a apresentação inicial', () => {
    const empty = info(LOCAL_DATASET, { hasData: false })
    expect(
      resolveDataset({ marker: null, sessionUid: null, listed: [LOCAL_DATASET], infos: [empty] }),
    ).toEqual({ kind: 'start' })
  })

  it('um único dataset com dados abre-se sem iniciar configuração nova', () => {
    expect(
      resolveDataset({ marker: null, sessionUid: null, listed: [A], infos: [info(A)] }),
    ).toEqual({
      kind: 'open',
      name: A,
      reason: 'only-dataset',
    })
  })

  it('vários datasets com dados: escolha do utilizador', () => {
    const result = resolveDataset({
      marker: null,
      sessionUid: null,
      listed: [A, B],
      infos: [info(A), info(B)],
    })
    expect(result.kind).toBe('choose')
  })

  it('dataset ilegível conta sempre como ocupado, nunca como vazio', () => {
    const odd = info(LOCAL_DATASET, { hasData: false, unreadable: true })
    expect(
      resolveDataset({ marker: null, sessionUid: null, listed: [LOCAL_DATASET], infos: [odd] }),
    ).toMatchObject({ kind: 'open', name: LOCAL_DATASET })
  })

  it('sem listagem do navegador, o marcador continua a funcionar', () => {
    expect(
      resolveDataset({ marker: LOCAL_DATASET, sessionUid: null, listed: null, infos: [] }),
    ).toMatchObject({ kind: 'open', name: LOCAL_DATASET })
  })
})
