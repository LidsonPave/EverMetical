// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { checkBudgetInvariant } from '../budget/calculateBudget'
import { StorageError, ValidationError } from '../errors'
import type { Centavos } from '../money'
import { INCOME_ORIGIN_SUGGESTIONS, QUESTIONS, SUGGESTED_GROUPS } from '../onboarding/catalog'
import {
  emptyAnswers,
  suggestCategories,
  suggestIncomeOrigins,
  toggleOption,
} from '../onboarding/suggestions'
import { getBudgetMonth, loadBudgetSnapshot } from '../services/budgetService'
import type { ServiceContext } from '../services/context'
import { completeOnboarding, type CompleteOnboardingInput } from '../services/onboardingService'

const mt = (value: number): Centavos => Math.round(value * 100)

describe('catálogo do primeiro acesso (D47)', () => {
  it('tem os quatro grupos da DN7, com "Apoio à família" em Necessidades', () => {
    expect(SUGGESTED_GROUPS.map((group) => group.name)).toEqual([
      'Necessidades',
      'Emergência',
      'Economias',
      'Lazer',
    ])
    expect(SUGGESTED_GROUPS[0]?.categories).toContain('Apoio à família')
    expect(SUGGESTED_GROUPS[1]?.categories).toContain('Emergências familiares')
  })

  it('cada resposta sugere apenas categorias que existem no catálogo', () => {
    const all = SUGGESTED_GROUPS.flatMap((group) => group.categories)
    const suggested = QUESTIONS.flatMap((question) =>
      question.options.flatMap((option) => option.suggestsCategories ?? []),
    )
    expect(suggested.filter((name) => !all.includes(name))).toEqual([])
  })

  it('as três perguntas têm os textos aprovados', () => {
    expect(QUESTIONS.map((question) => question.title)).toEqual([
      'De onde costuma vir o teu dinheiro?',
      'Com o que costumas gastar dinheiro?',
      'Para que gostarias de juntar dinheiro?',
    ])
    expect(QUESTIONS.map((question) => question.options.length)).toEqual([7, 10, 6])
  })
})

describe('respostas → sugestões (nunca decisões)', () => {
  it('permite escolher várias opções e desmarcar', () => {
    let selected = toggleOption('spending', [], 'food')
    selected = toggleOption('spending', selected, 'transport')
    expect(selected).toEqual(['food', 'transport'])
    expect(toggleOption('spending', selected, 'food')).toEqual(['transport'])
  })

  it('uma opção exclusiva desmarca as outras, e o contrário também', () => {
    const withSalary = toggleOption('incomeSources', ['salary', 'pension'], 'no_regular_income')
    expect(withSalary).toEqual(['no_regular_income'])
    expect(toggleOption('incomeSources', withSalary, 'side_jobs')).toEqual(['side_jobs'])
    expect(toggleOption('savings', ['emergency'], 'unsure')).toEqual(['unsure'])
  })

  it('sugere categorias pela ordem do catálogo, sem repetições', () => {
    const answers = {
      ...emptyAnswers(),
      spending: ['going_out', 'food'],
      savings: ['emergency'],
    }
    expect(suggestCategories(answers)).toEqual([
      'Alimentação',
      'Fundo de emergência',
      'Comer fora',
      'Passeios',
    ])
  })

  it('a pergunta sobre o dinheiro que entra e "Ainda não sei" não sugerem categorias', () => {
    const answers = { incomeSources: ['salary'], spending: [], savings: ['unsure'] }
    expect(suggestCategories(answers)).toEqual([])
  })

  it('as origens indicadas aparecem primeiro, sem criar nada', () => {
    const answers = { ...emptyAnswers(), incomeSources: ['pension', 'side_jobs'] }
    expect(suggestIncomeOrigins(answers)).toEqual([
      'Biscates',
      'Pensão',
      'Salário',
      'Negócio',
      'Ajuda de familiares',
      'Bolsa/mesada',
    ])
    expect(suggestIncomeOrigins(emptyAnswers())).toEqual([...INCOME_ORIGIN_SUGGESTIONS])
  })
})

let counter = 0
function testContext(createId?: () => string): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-onboarding-teste-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId:
      createId ??
      (() => {
        id += 1
        return `id-${id}`
      }),
  }
}

const input: CompleteOnboardingInput = {
  displayName: '  Lidson ',
  accounts: [
    { name: 'Carteira', type: 'cash', openingBalance: mt(2000) },
    { name: 'M-Pesa', type: 'mpesa', openingBalance: mt(3000) },
  ],
  categories: [
    { groupName: 'Necessidades', name: 'Alimentação' },
    { groupName: 'Necessidades', name: 'Transporte' },
    { groupName: 'Emergência', name: 'Fundo de emergência' },
  ],
  assignments: [
    { categoryName: 'Alimentação', amount: mt(1800) },
    { categoryName: 'Transporte', amount: mt(700) },
    { categoryName: 'Fundo de emergência', amount: mt(500) },
  ],
  answers: { incomeSources: ['salary'], spending: ['food', 'transport'], savings: ['emergency'] },
}

describe('concluir o primeiro acesso (D47 §7)', () => {
  it('grava contas, grupos, categorias, distribuição e respostas de uma só vez', async () => {
    const context = testContext()
    const result = await completeOnboarding(input, context)
    const { database } = context

    expect(result.accounts.map((account) => account.name)).toEqual(['Carteira', 'M-Pesa'])
    expect(await database.categoryGroups.count()).toBe(4)
    expect(await database.categories.count()).toBe(3)
    expect((await getBudgetMonth('2026-09', context)).readyToAssign).toBe(mt(2000))
    expect(checkBudgetInvariant(await loadBudgetSnapshot(context)).holds).toBe(true)

    const settings = await database.settings.get('app')
    expect(settings).toMatchObject({
      onboardingCompleted: true,
      displayName: 'Lidson',
      onboardingAnswers: input.answers,
    })
  })

  it('permite começar sem categorias (D68) e grava o resto', async () => {
    const context = testContext()

    await completeOnboarding({ ...input, categories: [], assignments: [] }, context)

    expect(await context.database.accounts.count()).toBeGreaterThan(0)
    expect(await context.database.categories.count()).toBe(0)
    expect(await context.database.settings.get('app')).toMatchObject({
      onboardingCompleted: true,
    })
  })

  it('não grava nada quando falta o nome da conta', async () => {
    const context = testContext()

    await expect(
      completeOnboarding(
        { ...input, accounts: [{ name: '  ', type: 'cash', openingBalance: 0 }] },
        context,
      ),
    ).rejects.toThrow()
    expect(await context.database.accounts.count()).toBe(0)
    expect(await context.database.settings.get('app')).toBeUndefined()
  })

  it('não distribui para categorias que não foram escolhidas', async () => {
    const context = testContext()

    await expect(
      completeOnboarding(
        { ...input, assignments: [{ categoryName: 'Lazer', amount: mt(100) }] },
        context,
      ),
    ).rejects.toBeInstanceOf(ValidationError)
  })

  it('não pode ser concluído duas vezes (sem duplicar contas)', async () => {
    const context = testContext()
    await completeOnboarding(input, context)

    await expect(completeOnboarding(input, context)).rejects.toThrow(
      'O primeiro acesso já foi concluído.',
    )
    expect(await context.database.accounts.count()).toBe(2)
  })

  it('se a gravação falhar a meio, nada fica gravado', async () => {
    const context = testContext(() => 'id-repetido')

    await expect(completeOnboarding(input, context)).rejects.toBeInstanceOf(StorageError)
    expect(await context.database.accounts.count()).toBe(0)
    expect(await context.database.transactions.count()).toBe(0)
    expect(await context.database.categories.count()).toBe(0)
  })
})
