import { calculateBudgetMonth, countedTransactions } from '../budget/calculateBudget'
import { calculateCategoryState } from '../budget/categoryState'
import { formatDayLabel, formatMonthName, isFutureDate, monthOf } from '../dates'
import type { Ledger } from '../services/ledgerService'
import type { EviEvent, EviMessage, EviProgress, EviState, EviText } from './types'

/**
 * Evi Guide Engine (D58, EVI §6): funções puras que olham para o estado real (ledger + cálculos
 * da D22) e devolvem a mensagem certa, ou nenhuma. Não grava nada e não calcula dinheiro por
 * conta própria: todos os valores vêm de `calculateBudgetMonth` e dos movimentos.
 */

function readyToAssign(ledger: Ledger): number {
  return calculateBudgetMonth(ledger.snapshot, monthOf(ledger.snapshot.today)).readyToAssign
}

function hasExpense(ledger: Ledger): boolean {
  return ledger.snapshot.transactions.some((transaction) => transaction.type === 'expense')
}

function activeExpenseCategories(ledger: Ledger) {
  return ledger.categories.filter(
    (category) => category.type === 'expense' && category.status === 'active' && !category.isSystem,
  )
}

/** Primeiros passos (RF23), como progresso da Evi: só aparece enquanto falta algum. */
export function firstStepsProgress(ledger: Ledger): EviProgress | undefined {
  const steps = [
    true, // dizer quanto dinheiro tens (feito no primeiro acesso)
    activeExpenseCategories(ledger).length > 0,
    readyToAssign(ledger) <= 0,
    hasExpense(ledger),
  ]
  const done = steps.filter(Boolean).length
  return done === steps.length
    ? undefined
    : { label: 'Primeiros passos', done, total: steps.length }
}

/**
 * A situação do Início (D49 + DE2): o que está a acontecer, o próximo passo, porque importa e o
 * que acontece ao tocar. Substitui o cartão do Por distribuir e os Primeiros passos, sem perder
 * a clareza deles.
 */
export function homeSituation(ledger: Ledger): EviMessage {
  const rta = readyToAssign(ledger)
  const progress = firstStepsProgress(ledger)
  const base = { kind: 'situation' as const, repeat: 'always' as const, progress }

  if (rta < 0) {
    return {
      ...base,
      id: 'home.overAssigned',
      tone: 'attention',
      title: ['Distribuíste ', { money: -rta }, ' a mais do que tens.'],
      text: ['Próximo passo: tirar esse valor de uma categoria.'],
      why: ['Assim o orçamento volta a bater certo com o dinheiro que existe.'],
      concept: 'readyToAssign',
      actions: [
        {
          label: 'Corrigir nos Orçamentos',
          intent: { type: 'navigate', to: '/orcamentos' },
          hint: 'Abre os Orçamentos: tocas numa categoria e escolhes Tirar.',
        },
      ],
    }
  }
  if (rta > 0) {
    return {
      ...base,
      id: 'home.readyToAssign',
      tone: 'neutral',
      title: ['Ainda tens ', { money: rta }, ' por distribuir.'],
      text: ['Próximo passo: dar uma missão a este dinheiro.'],
      why: ['Assim sabes quanto podes gastar em cada coisa antes de gastares.'],
      concept: 'readyToAssign',
      actions: [
        {
          label: 'Guiar-me',
          intent: { type: 'navigate', to: '/distribuir' },
          hint: 'Pergunto categoria a categoria; tu decides cada valor.',
        },
        {
          label: 'Faço sozinho',
          intent: { type: 'navigate', to: '/orcamentos' },
          hint: 'Abre os Orçamentos: tocas numa categoria e dás-lhe dinheiro.',
        },
      ],
    }
  }
  if (!hasExpense(ledger)) {
    return {
      ...base,
      id: 'home.firstExpense',
      tone: 'positive',
      title: ['Todo o teu dinheiro tem uma missão.'],
      text: ['Próximo passo: quando gastares, regista a primeira despesa.'],
      why: ['Cada despesa sai da categoria certa e vês logo quanto sobra.'],
      emoji: '🎉',
      actions: [
        {
          label: 'Registar despesa',
          intent: { type: 'navigate', to: '/adicionar' },
          hint: 'Leva poucos segundos: valor, categoria e conta.',
        },
      ],
    }
  }
  return {
    ...base,
    id: 'home.allAssigned',
    tone: 'positive',
    title: ['Cada metical tem uma missão.'],
    text: ['Quando entrar dinheiro novo, dá-lhe uma missão nos Orçamentos.'],
    concept: 'readyToAssign',
    actions: [],
  }
}

/** A frase da Evi no cartão do Por distribuir dos Orçamentos. */
export function budgetsSituation(readyToAssignAmount: number): EviText {
  if (readyToAssignAmount > 0) {
    return ['À espera de uma missão: toca numa categoria para lhe dar dinheiro.']
  }
  if (readyToAssignAmount < 0) {
    return ['Distribuíste mais do que tens. Tira dinheiro de uma categoria até voltar a 0.']
  }
  return ['Cada metical tem uma missão.']
}

export type EviScreen = 'budgets' | 'accounts' | 'debts' | 'xitique' | 'reports'

const FIRST_VISIT: Record<Exclude<EviScreen, 'budgets'>, EviMessage> = {
  accounts: {
    id: 'tip.accounts',
    kind: 'tip',
    tone: 'neutral',
    text: ['Contas mostram onde o dinheiro está. Orçamentos mostram para que o dinheiro serve.'],
    emoji: '💡',
    actions: [{ label: 'Entendi', intent: { type: 'dismiss' } }],
    repeat: 'once',
  },
  debts: {
    id: 'tip.debts',
    kind: 'tip',
    tone: 'neutral',
    text: [
      'Aqui registas o que deves e o que te devem. Pedir emprestado não é receita, e emprestar não é gasto do dia-a-dia.',
    ],
    emoji: '💡',
    actions: [{ label: 'Entendi', intent: { type: 'dismiss' } }],
    repeat: 'once',
  },
  xitique: {
    id: 'tip.xitique',
    kind: 'tip',
    tone: 'neutral',
    text: [
      'O Xitique é uma poupança em grupo: todos põem a mesma quantia e, em cada volta, uma pessoa recebe tudo. Aqui registas as tuas quotas e o dia em que recebes.',
    ],
    emoji: '💡',
    actions: [{ label: 'Entendi', intent: { type: 'dismiss' } }],
    repeat: 'once',
  },
  reports: {
    id: 'tip.reports',
    kind: 'tip',
    tone: 'neutral',
    text: ['Aqui vês quanto entrou, quanto saiu e onde gastaste, mês a mês.'],
    emoji: '💡',
    actions: [{ label: 'Entendi', intent: { type: 'dismiss' } }],
    repeat: 'once',
  },
}

/** Ajuda nos Orçamentos: a categoria com mais gasto a mais, e como a cobrir. */
function overspentTip(ledger: Ledger): EviMessage | null {
  const month = monthOf(ledger.snapshot.today)
  const budget = calculateBudgetMonth(ledger.snapshot, month)
  let worst: { name: string; amount: number; id: string } | null = null
  for (const category of activeExpenseCategories(ledger)) {
    const summary = budget.categories.find((item) => item.categoryId === category.id)
    if (!summary) continue
    const state = calculateCategoryState(category, summary, month)
    if (state.status === 'overspent' && (!worst || state.overspent > worst.amount)) {
      worst = { name: category.name, amount: state.overspent, id: category.id }
    }
  }
  if (!worst) return null
  return {
    id: 'tip.overspent',
    kind: 'tip',
    tone: 'attention',
    text: [
      `${worst.name} ficou `,
      { money: worst.amount },
      ' abaixo de zero. Toca nela e escolhe Cobrir: tiras dinheiro do Por distribuir ou de outra categoria.',
    ],
    concept: 'cover',
    actions: [],
    repeat: 'untilChange',
    changeKey: `${worst.id}:${worst.amount}`,
  }
}

/** Uma mensagem pode aparecer? Aplica "uma vez", "até mudar" e "Dicas da Evi" (EVI §8). */
export function isVisible(message: EviMessage, state: EviState): boolean {
  if (message.kind === 'tip' && !state.tips) return false
  if (message.repeat === 'once') return state.seen[message.id] === undefined
  if (message.repeat === 'untilChange') {
    return state.dismissed[message.id] !== (message.changeKey ?? '')
  }
  return true
}

/** A dica da Evi para um ecrã, se houver uma útil e ainda não fechada (no máximo uma — R6). */
export function screenTip(screen: EviScreen, ledger: Ledger, state: EviState): EviMessage | null {
  const candidate = screen === 'budgets' ? overspentTip(ledger) : FIRST_VISIT[screen]
  return candidate && isVisible(candidate, state) ? candidate : null
}

/** Estados vazios com a voz da Evi. */
export function emptyMessage(screen: 'movements' | 'budgets'): EviMessage {
  return screen === 'movements'
    ? {
        id: 'empty.movements',
        kind: 'empty',
        tone: 'neutral',
        title: ['Ainda não há movimentos'],
        text: [
          'Aqui vais ver para onde o teu dinheiro foi. Regista o que gastas e o que recebes: leva poucos segundos.',
        ],
        actions: [{ label: 'Registar despesa', intent: { type: 'navigate', to: '/adicionar' } }],
        repeat: 'always',
      }
    : {
        id: 'empty.categories',
        kind: 'empty',
        tone: 'neutral',
        title: ['Ainda não tens categorias'],
        text: ['Cada categoria é uma missão para o teu dinheiro. Cria a primeira em Novo grupo.'],
        actions: [],
        repeat: 'always',
      }
}

/**
 * Resposta da Evi depois de gravar (EVI §7.3, DE3): a consequência real, calculada com o
 * ledger já actualizado.
 */
export function recordedFeedback(event: EviEvent, ledger: Ledger): EviMessage {
  const base = { kind: 'feedback' as const, repeat: 'always' as const, actions: [] }
  const today = ledger.snapshot.today
  if (event.type === 'edited') {
    return {
      ...base,
      id: 'feedback.edited',
      tone: 'neutral',
      text: ['Movimento corrigido. Saldos e orçamento actualizados.'],
    }
  }
  if (event.type === 'deleted') {
    return {
      ...base,
      id: 'feedback.deleted',
      tone: 'neutral',
      text: ['Movimento apagado. Saldos e orçamento actualizados.'],
    }
  }
  if (isFutureDate(event.date, today)) {
    return {
      ...base,
      id: 'feedback.scheduled',
      tone: 'neutral',
      text: [
        `Registado para ${formatDayLabel(event.date, today)}. Só conta nesse dia; até lá fica nos agendados.`,
      ],
    }
  }

  if (event.kind === 'transfer') {
    const nameOf = (id: string) => ledger.accounts.find((account) => account.id === id)?.name ?? ''
    return {
      ...base,
      id: 'feedback.transfer',
      tone: 'neutral',
      text: [
        'Passaram ',
        { money: event.amount },
        ` de ${nameOf(event.fromAccountId)} para ${nameOf(event.toAccountId)}. O orçamento fica igual.`,
      ],
    }
  }

  const month = monthOf(today)
  const budget = calculateBudgetMonth(ledger.snapshot, month)
  const counted = countedTransactions(ledger.snapshot)

  if (event.kind === 'income') {
    const first = counted.filter((transaction) => transaction.type === 'income').length === 1
    const rta = budget.readyToAssign
    return {
      ...base,
      id: first ? 'feedback.firstIncome' : 'feedback.income',
      tone: 'positive',
      text:
        rta > 0
          ? first
            ? [
                'O dinheiro entrou. Tens ',
                { money: rta },
                ' por distribuir: agora podes decidir para que ele vai servir.',
              ]
            : ['Entraram ', { money: event.amount }, '. Tens ', { money: rta }, ' por distribuir.']
          : ['Entraram ', { money: event.amount }, '.'],
      emoji: first ? undefined : '🙂',
      actions:
        rta > 0
          ? [
              {
                label: 'Distribuir',
                intent: { type: 'navigate', to: '/orcamentos' },
                hint: 'Abre os Orçamentos.',
              },
            ]
          : [],
    }
  }

  const category = ledger.categories.find((item) => item.id === event.categoryId)
  const name = category?.name ?? 'A categoria'
  if (monthOf(event.date) !== month) {
    return {
      ...base,
      id: 'feedback.expensePast',
      tone: 'neutral',
      text: [`Registado em ${formatMonthName(monthOf(event.date))}, em ${name}.`],
    }
  }
  const available =
    budget.categories.find((summary) => summary.categoryId === event.categoryId)?.available ?? 0
  const first = counted.filter((transaction) => transaction.type === 'expense').length === 1
  if (available < 0) {
    return {
      ...base,
      id: 'feedback.expenseOverspent',
      tone: 'attention',
      text: [
        first ? 'Esta é a tua primeira despesa. ' : 'Registado. ',
        `${name} ficou `,
        { money: -available },
        ' abaixo de zero.',
      ],
      concept: 'cover',
      actions: [
        {
          label: 'Cobrir',
          intent: { type: 'navigate', to: '/orcamentos' },
          hint: 'Abre os Orçamentos: tocas na categoria e escolhes de onde vem o dinheiro.',
        },
      ],
    }
  }
  return {
    ...base,
    id: first ? 'feedback.firstExpense' : 'feedback.expense',
    tone: 'positive',
    text: [
      first ? 'Esta é a tua primeira despesa. ' : 'Registado. ',
      `${name} ficou com `,
      { money: available },
      ' disponíveis.',
    ],
    emoji: '👍',
  }
}

/** Texto simples (para leitores de ecrã, testes e registos sem formatação). */
export function plainText(text: EviText, formatMoney: (value: number) => string): string {
  return text.map((part) => (typeof part === 'string' ? part : formatMoney(part.money))).join('')
}
