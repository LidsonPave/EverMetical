// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import type { Transaction } from '../models/transaction'
import type { Ledger } from '../services/ledgerService'
import {
  budgetsSituation,
  firstStepsProgress,
  homeSituation,
  isVisible,
  plainText,
  recordedFeedback,
  screenTip,
} from './guideEngine'
import { DEFAULT_EVI_STATE, type EviMessage, type EviState } from './types'

const stamp = '2026-09-01T10:00:00.000Z'
const money = (value: number) => `${value / 100} MT`
const text = (message: EviMessage) => plainText(message.text, money)
const title = (message: EviMessage) => plainText(message.title ?? [], money)

const account = (id: string, name: string): Account => ({
  id,
  name,
  type: 'cash',
  status: 'active',
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
})

const category = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  groupId: 'g',
  name,
  type: 'expense',
  icon: '',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
})

let next = 0
const tx = (
  type: Transaction['type'],
  amount: number,
  date: string,
  categoryId: string | null = null,
  accountId = 'carteira',
): Transaction => {
  next += 1
  return {
    id: `t${next}`,
    type,
    amount,
    accountId,
    categoryId,
    date,
    createdAt: stamp,
    updatedAt: stamp,
  }
}

const assign = (categoryId: string, amount: number): MonthlyAssignment => ({
  id: `a-${categoryId}`,
  categoryId,
  month: '2026-09',
  amount,
  createdAt: stamp,
  updatedAt: stamp,
})

function ledger(
  transactions: Transaction[],
  assignments: MonthlyAssignment[] = [],
  categories: Category[] = [category('comida', 'Alimentação'), category('chapa', 'Transporte')],
): Ledger {
  return {
    snapshot: { today: '2026-09-28', transactions, transfers: [], assignments },
    accounts: [account('carteira', 'Carteira'), account('mpesa', 'M-Pesa')],
    groups: [],
    categories,
    debts: [],
    xitiqueGroups: [],
  }
}

const opening = () => tx('opening_balance', 500000, '2026-09-01')

describe('situação do Início (DE2): o que acontece, próximo passo, porquê e o que faz o botão', () => {
  it('com dinheiro por distribuir', () => {
    const message = homeSituation(ledger([opening()], [assign('comida', 270000)]))

    expect(title(message)).toBe('Ainda tens 2300 MT por distribuir.')
    expect(text(message)).toBe('Próximo passo: dar uma missão a este dinheiro.')
    expect(message.why).toBeDefined()
    expect(message.actions.map((action) => action.label)).toEqual(['Guiar-me', 'Faço sozinho'])
    expect(message.actions[0]?.intent).toEqual({ type: 'navigate', to: '/distribuir' })
    expect(message.actions[1]?.hint).toBe(
      'Abre os Orçamentos: tocas numa categoria e dás-lhe dinheiro.',
    )
    expect(message.progress).toEqual({ label: 'Primeiros passos', done: 2, total: 4 })
  })

  it('distribuído a mais', () => {
    const message = homeSituation(ledger([opening()], [assign('comida', 530000)]))
    expect(message.tone).toBe('attention')
    expect(title(message)).toBe('Distribuíste 300 MT a mais do que tens.')
    expect(message.emoji).toBeUndefined()
  })

  it('tudo distribuído e ainda sem despesas: o próximo passo é a primeira despesa', () => {
    const message = homeSituation(ledger([opening()], [assign('comida', 500000)]))
    expect(message.id).toBe('home.firstExpense')
    expect(message.actions[0]?.intent).toEqual({ type: 'navigate', to: '/adicionar' })
    expect(message.progress).toEqual({ label: 'Primeiros passos', done: 3, total: 4 })
  })

  it('tudo feito: sem progresso e sem acção inventada', () => {
    const data = ledger(
      [opening(), tx('expense', -10000, '2026-09-10', 'comida')],
      [assign('comida', 500000)],
    )
    const message = homeSituation(data)
    expect(message.id).toBe('home.allAssigned')
    expect(message.progress).toBeUndefined()
    expect(firstStepsProgress(data)).toBeUndefined()
  })
})

describe('Orçamentos', () => {
  it('a frase do Por distribuir acompanha o valor', () => {
    expect(plainText(budgetsSituation(100), money)).toContain('toca numa categoria')
    expect(plainText(budgetsSituation(0), money)).toBe('Cada metical tem uma missão.')
    expect(plainText(budgetsSituation(-1), money)).toContain('Distribuíste mais do que tens')
  })

  it('dica de gasto a mais: a categoria com mais em falta, até o valor mudar', () => {
    const data = ledger(
      [
        opening(),
        tx('expense', -120000, '2026-09-10', 'comida'),
        tx('expense', -30000, '2026-09-11', 'chapa'),
      ],
      [assign('comida', 100000)],
    )
    const tip = screenTip('budgets', data, DEFAULT_EVI_STATE)
    expect(tip && text(tip)).toBe(
      'Transporte ficou 300 MT abaixo de zero. Toca nela e escolhe Cobrir: tiras dinheiro do Por distribuir ou de outra categoria.',
    )
    const closed: EviState = {
      ...DEFAULT_EVI_STATE,
      dismissed: { 'tip.overspent': tip?.changeKey ?? '' },
    }
    expect(screenTip('budgets', data, closed)).toBeNull()

    const worse = ledger(
      [...data.snapshot.transactions, tx('expense', -5000, '2026-09-12', 'chapa')],
      [assign('comida', 100000)],
    )
    expect(screenTip('budgets', worse, closed)).not.toBeNull()
  })

  it('sem gastos a mais, a Evi não fala por falar', () => {
    expect(screenTip('budgets', ledger([opening()]), DEFAULT_EVI_STATE)).toBeNull()
  })
})

describe('dicas de primeira visita e "Dicas da Evi" (DE9)', () => {
  it('aparecem uma vez e respeitam o interruptor', () => {
    const data = ledger([opening()])
    const tip = screenTip('reports', data, DEFAULT_EVI_STATE)
    expect(tip?.repeat).toBe('once')

    const seen: EviState = { ...DEFAULT_EVI_STATE, seen: { 'tip.reports': '2026-09-28' } }
    expect(screenTip('reports', data, seen)).toBeNull()
    expect(screenTip('reports', data, { ...DEFAULT_EVI_STATE, tips: false })).toBeNull()
  })

  it('situações e respostas não dependem das dicas', () => {
    const off = { ...DEFAULT_EVI_STATE, tips: false }
    expect(isVisible(homeSituation(ledger([opening()])), off)).toBe(true)
  })
})

describe('resposta depois de gravar (DE3)', () => {
  it('primeira despesa: mostra quanto ficou na categoria', () => {
    const data = ledger(
      [opening(), tx('expense', -35000, '2026-09-28', 'comida')],
      [assign('comida', 180000)],
    )
    const message = recordedFeedback(
      {
        type: 'recorded',
        kind: 'expense',
        categoryId: 'comida',
        amount: 35000,
        date: '2026-09-28',
      },
      data,
    )
    expect(text(message)).toBe(
      'Esta é a tua primeira despesa. Alimentação ficou com 1450 MT disponíveis.',
    )
    expect(message.emoji).toBe('👍')
  })

  it('despesa que deixa a categoria abaixo de zero: sem emoji e com Cobrir', () => {
    const data = ledger(
      [
        opening(),
        tx('expense', -10000, '2026-09-20', 'chapa'),
        tx('expense', -200000, '2026-09-28', 'comida'),
      ],
      [assign('comida', 180000)],
    )
    const message = recordedFeedback(
      {
        type: 'recorded',
        kind: 'expense',
        categoryId: 'comida',
        amount: 200000,
        date: '2026-09-28',
      },
      data,
    )
    expect(text(message)).toBe('Registado. Alimentação ficou 200 MT abaixo de zero.')
    expect(message.emoji).toBeUndefined()
    expect(message.actions[0]?.label).toBe('Cobrir')
  })

  it('receita: quanto entrou e quanto está por distribuir', () => {
    const data = ledger(
      [
        opening(),
        tx('income', 100000, '2026-09-02', 'sal'),
        tx('income', 200000, '2026-09-28', 'sal'),
      ],
      [assign('comida', 500000)],
    )
    const message = recordedFeedback(
      { type: 'recorded', kind: 'income', amount: 200000, date: '2026-09-28' },
      data,
    )
    expect(text(message)).toBe('Entraram 2000 MT. Tens 3000 MT por distribuir.')
    expect(message.actions[0]?.label).toBe('Distribuir')
  })

  it('transferência: não mexe no orçamento', () => {
    const message = recordedFeedback(
      {
        type: 'recorded',
        kind: 'transfer',
        amount: 100000,
        date: '2026-09-28',
        fromAccountId: 'mpesa',
        toAccountId: 'carteira',
      },
      ledger([opening()]),
    )
    expect(text(message)).toBe('Passaram 1000 MT de M-Pesa para Carteira. O orçamento fica igual.')
  })

  it('movimento com data futura fica agendado', () => {
    const message = recordedFeedback(
      { type: 'recorded', kind: 'income', amount: 100, date: '2026-10-03' },
      ledger([opening()]),
    )
    expect(text(message)).toBe(
      'Registado para 3 de Outubro. Só conta nesse dia; até lá fica nos agendados.',
    )
  })
})

describe('regras invioláveis (R1, EVI §4.1)', () => {
  it('no máximo um emoji e nenhum em mensagens de atenção', () => {
    const messages = [
      homeSituation(ledger([opening()])),
      homeSituation(ledger([opening()], [assign('comida', 600000)])),
      homeSituation(ledger([opening()], [assign('comida', 500000)])),
    ]
    for (const message of messages) {
      if (message.tone === 'attention') expect(message.emoji).toBeUndefined()
      const all = [message.title ?? [], message.text, message.why ?? []]
        .map((part) => plainText(part, money))
        .join(' ')
      expect(/\p{Extended_Pictographic}/u.test(all)).toBe(false)
    }
  })
})
