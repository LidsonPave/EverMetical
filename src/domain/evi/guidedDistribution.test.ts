// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Category, CategoryGroup } from '../models/category'
import type { Ledger } from '../services/ledgerService'
import {
  answer,
  back,
  currentItem,
  guidedItemsForBudget,
  guidedQuestion,
  guidedReaction,
  isFinished,
  plan,
  remaining,
  skip,
  startGuided,
  stop,
  type GuidedItem,
  type GuidedState,
} from './guidedDistribution'
import { plainText } from './guideEngine'

const money = (value: number) => `${value / 100} MT`
const items: GuidedItem[] = [
  { key: 'comida', name: 'Alimentação', group: 'Necessidades', alreadyAssigned: 0 },
  { key: 'chapa', name: 'Transporte', group: 'Necessidades', alreadyAssigned: 0 },
  { key: 'lazer', name: 'Passeios', group: 'Lazer', alreadyAssigned: 0 },
]

function ok(result: ReturnType<typeof answer>): GuidedState {
  if (!result.ok) throw new Error(`resposta recusada: ${result.reason}`)
  return result.state
}

describe('distribuição guiada (DE1, D51)', () => {
  it('uma pergunta de cada vez, com o impacto de cada resposta', () => {
    let state = startGuided(500000, items)
    expect(currentItem(state)?.name).toBe('Alimentação')
    expect(plainText(guidedQuestion(items[0] as GuidedItem), money)).toBe(
      'Quanto precisas para Alimentação até receberes dinheiro outra vez?',
    )

    state = ok(answer(state, 150000))
    expect(remaining(state)).toBe(350000)
    expect(plainText(guidedReaction(state) ?? [], money)).toBe(
      'Certo: 1500 MT para Alimentação. Faltam 3500 MT por distribuir.',
    )

    state = skip(state)
    expect(plainText(guidedReaction(state) ?? [], money)).toBe(
      'Sem problema, Transporte fica para depois. Faltam 3500 MT por distribuir.',
    )
    expect(currentItem(state)?.name).toBe('Passeios')
  })

  it('nunca aceita mais do que falta e diz quanto é o máximo', () => {
    const state = ok(answer(startGuided(200000, items), 150000))
    expect(answer(state, 60000)).toEqual({ ok: false, reason: 'tooMuch', max: 50000 })
    expect(answer(state, -1)).toEqual({ ok: false, reason: 'invalid' })
  })

  it('acaba quando tudo tem missão, quando parar ou quando não há mais perguntas', () => {
    const all = ok(answer(startGuided(100000, items), 100000))
    expect(isFinished(all)).toBe(true)

    const stopped = stop(ok(answer(startGuided(500000, items), 1000)))
    expect(isFinished(stopped)).toBe(true)
    expect(isFinished(back(stopped))).toBe(false)

    let state = startGuided(500000, items)
    state = skip(skip(skip(state)))
    expect(isFinished(state)).toBe(true)
    expect(plan(state)).toEqual([])
  })

  it('voltar desfaz a última resposta; o plano só leva valores', () => {
    let state = ok(answer(startGuided(500000, items), 150000))
    state = skip(state)
    state = ok(answer(state, 20000))
    expect(plan(state)).toEqual([
      { key: 'comida', amount: 150000 },
      { key: 'lazer', amount: 20000 },
    ])
    state = back(state)
    expect(currentItem(state)?.name).toBe('Passeios')
    expect(remaining(state)).toBe(350000)
  })

  it('com meta, a pergunta usa o valor da meta da pessoa (não inventa)', () => {
    const withTarget: GuidedItem = { ...(items[0] as GuidedItem), suggestion: 200000 }
    expect(plainText(guidedQuestion(withTarget), money)).toBe(
      'Alimentação tem uma meta: faltam 2000 MT este mês. Queres reservar esse valor?',
    )
    const already: GuidedItem = { ...(items[0] as GuidedItem), alreadyAssigned: 50000 }
    expect(plainText(guidedQuestion(already), money)).toBe(
      'Alimentação já tem 500 MT este mês. Precisas de juntar mais?',
    )
  })
})

describe('perguntas nos Orçamentos', () => {
  const stamp = '2026-09-01T10:00:00.000Z'
  const group = (id: string, name: string, sortOrder: number, isSystem = false): CategoryGroup => ({
    id,
    name,
    icon: '',
    sortOrder,
    isSystem,
    status: 'active',
    createdAt: stamp,
    updatedAt: stamp,
  })
  const category = (
    id: string,
    groupId: string,
    sortOrder: number,
    extra: Partial<Category> = {},
  ): Category => ({
    id,
    groupId,
    name: id,
    type: 'expense',
    icon: '',
    status: 'active',
    isSystem: false,
    sortOrder,
    createdAt: stamp,
    updatedAt: stamp,
    ...extra,
  })

  it('pela ordem dos grupos, metas primeiro, sem categorias de sistema', () => {
    const ledger: Ledger = {
      snapshot: { today: '2026-09-28', transactions: [], transfers: [], assignments: [] },
      accounts: [],
      groups: [
        group('lazer', 'Lazer', 1),
        group('nec', 'Necessidades', 0),
        group('div', 'Dívidas', 2, true),
      ],
      categories: [
        category('Transporte', 'nec', 0),
        category('Renda', 'nec', 1, { targetType: 'monthly', targetAmount: 300000 }),
        category('Passeios', 'lazer', 0),
        category('Dívida: Tio', 'div', 0, { isSystem: true }),
      ],
      debts: [],
      xitiqueGroups: [],
    }
    const result = guidedItemsForBudget(ledger, '2026-09')
    expect(result.map((item) => item.name)).toEqual(['Renda', 'Transporte', 'Passeios'])
    expect(result[0]?.suggestion).toBe(300000)
    expect(result[1]?.suggestion).toBeUndefined()
  })
})
