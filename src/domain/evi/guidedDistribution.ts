import { calculateBudgetMonth } from '../budget/calculateBudget'
import { calculateCategoryState } from '../budget/categoryState'
import type { Month } from '../dates'
import type { Centavos } from '../money'
import type { Ledger } from '../services/ledgerService'
import type { EviText } from './types'

/**
 * Distribuição guiada (D58, EVI §7.1, DE1): a Evi pergunta categoria a categoria e a pessoa
 * decide cada valor. Máquina de estados pura: nada é gravado aqui. O plano só é gravado depois
 * do resumo e da confirmação, de uma só vez (onboarding: completeOnboarding; Orçamentos:
 * applyDistribution).
 */

export interface GuidedItem {
  /** Id da categoria (Orçamentos) ou nome (primeiro acesso, antes de a categoria existir). */
  key: string
  name: string
  group: string
  /** O que a meta da pessoa ainda pede este mês. Vem da meta dela: nunca é inventado (R1). */
  suggestion?: Centavos
  /** Já distribuído este mês. */
  alreadyAssigned: Centavos
}

export interface GuidedAnswer {
  key: string
  /** 0 = "Nada agora". */
  amount: Centavos
}

export interface GuidedState {
  total: Centavos
  items: readonly GuidedItem[]
  answers: readonly GuidedAnswer[]
  /** A pessoa escolheu "Parar aqui" (ou não há mais perguntas). */
  stopped: boolean
}

export function startGuided(total: Centavos, items: readonly GuidedItem[]): GuidedState {
  return { total, items, answers: [], stopped: false }
}

export function assignedSoFar(state: GuidedState): Centavos {
  return state.answers.reduce((sum, answer) => sum + answer.amount, 0)
}

export function remaining(state: GuidedState): Centavos {
  return state.total - assignedSoFar(state)
}

/** A pergunta actual, ou `null` quando acabou (todas respondidas, tudo distribuído ou parou). */
export function currentItem(state: GuidedState): GuidedItem | null {
  if (state.stopped || remaining(state) <= 0) return null
  return state.items[state.answers.length] ?? null
}

export function isFinished(state: GuidedState): boolean {
  return currentItem(state) === null
}

export type AnswerResult =
  | { ok: true; state: GuidedState }
  | { ok: false; reason: 'tooMuch'; max: Centavos }
  | { ok: false; reason: 'invalid' }

/** Responde à pergunta actual. Nunca aceita mais do que falta distribuir (D51). */
export function answer(state: GuidedState, amount: Centavos): AnswerResult {
  const item = currentItem(state)
  if (!item || !Number.isSafeInteger(amount) || amount < 0) return { ok: false, reason: 'invalid' }
  const left = remaining(state)
  if (amount > left) return { ok: false, reason: 'tooMuch', max: left }
  return {
    ok: true,
    state: { ...state, answers: [...state.answers, { key: item.key, amount }] },
  }
}

/** "Nada agora": a categoria fica para depois. */
export function skip(state: GuidedState): GuidedState {
  const result = answer(state, 0)
  return result.ok ? result.state : state
}

/** "Parar aqui": vai para o resumo com o que já foi decidido. */
export function stop(state: GuidedState): GuidedState {
  return { ...state, stopped: true }
}

/** Voltar à pergunta anterior (ou sair do resumo para mudar a última resposta). */
export function back(state: GuidedState): GuidedState {
  if (state.stopped) return { ...state, stopped: false }
  return { ...state, answers: state.answers.slice(0, -1) }
}

/** O plano a gravar: só as categorias com valor. */
export function plan(state: GuidedState): GuidedAnswer[] {
  return state.answers.filter((item) => item.amount > 0)
}

/**
 * As perguntas nos Orçamentos: categorias de gasto activas (sem as de sistema), pela ordem dos
 * grupos; dentro de cada grupo, primeiro as que têm meta por cumprir.
 */
export function guidedItemsForBudget(ledger: Ledger, month: Month): GuidedItem[] {
  const budget = calculateBudgetMonth(ledger.snapshot, month)
  const groups = ledger.groups
    .filter((group) => group.status === 'active' && !group.isSystem)
    .sort((a, b) => a.sortOrder - b.sortOrder)
  return groups.flatMap((group) =>
    ledger.categories
      .filter(
        (category) =>
          category.groupId === group.id &&
          category.type === 'expense' &&
          category.status === 'active' &&
          !category.isSystem,
      )
      .map((category) => {
        const summary = budget.categories.find((item) => item.categoryId === category.id) ?? {
          categoryId: category.id,
          carryover: 0,
          assigned: 0,
          activity: 0,
          available: 0,
        }
        const needed = calculateCategoryState(category, summary, month).needed
        return {
          item: {
            key: category.id,
            name: category.name,
            group: group.name,
            ...(needed > 0 ? { suggestion: needed } : {}),
            alreadyAssigned: summary.assigned,
          },
          order: category.sortOrder,
        }
      })
      .sort(
        (a, b) =>
          Number(b.item.suggestion !== undefined) - Number(a.item.suggestion !== undefined) ||
          a.order - b.order,
      )
      .map(({ item }) => item),
  )
}

// ——— Voz da Evi na distribuição guiada (EVI §7.1) ———

export function guidedIntro(state: GuidedState): EviText {
  return ['Vamos por partes. Tens ', { money: state.total }, ' para distribuir.']
}

/** A pergunta da Evi para a categoria actual. */
export function guidedQuestion(item: GuidedItem): EviText {
  if (item.suggestion !== undefined) {
    return [
      `${item.name} tem uma meta: faltam `,
      { money: item.suggestion },
      ' este mês. Queres reservar esse valor?',
    ]
  }
  if (item.alreadyAssigned > 0) {
    return [
      `${item.name} já tem `,
      { money: item.alreadyAssigned },
      ' este mês. Precisas de juntar mais?',
    ]
  }
  return [`Quanto precisas para ${item.name} até receberes dinheiro outra vez?`]
}

/** A reacção da Evi à última resposta, com o impacto (R5). */
export function guidedReaction(state: GuidedState): EviText | null {
  const last = state.answers[state.answers.length - 1]
  if (!last) return null
  const item = state.items.find((candidate) => candidate.key === last.key)
  const name = item?.name ?? ''
  const left = remaining(state)
  const after: EviText =
    left > 0 ? [' Faltam ', { money: left }, ' por distribuir.'] : [' Já não falta nada.']
  return last.amount > 0
    ? ['Certo: ', { money: last.amount }, ` para ${name}.`, ...after]
    : [`Sem problema, ${name} fica para depois.`, ...after]
}

/** Quando a pessoa escreve mais do que falta (D51). */
export function guidedTooMuch(max: Centavos): EviText {
  return ['Só faltam ', { money: max }, ' por distribuir. Queres reservar esse valor?']
}

/** A frase do resumo, antes de confirmar. */
export function guidedSummary(state: GuidedState): EviText {
  const left = remaining(state)
  return left > 0
    ? ['Fica ', { money: left }, ' por distribuir. Podes decidir depois.']
    : ['Cada metical fica com uma missão.']
}
