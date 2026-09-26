import {
  calculateBudgetMonth,
  countedTransactions,
  type BudgetSnapshot,
} from '../budget/calculateBudget'
import { calculateCategoryState, monthlyTargetAmount } from '../budget/categoryState'
import { addMonths, monthOf, type Month } from '../dates'
import type { Centavos } from '../money'
import type { Category } from '../models/category'
import type { Debt } from '../models/debt'
import type { Transaction } from '../models/transaction'

/**
 * Relatórios (RF17, D57). "Entrou" são só receitas (`income`); "Saiu" é só o consumo: gastos
 * normais. Quotas e recebimentos do Xitique (DN10-b) e dívidas (pagar, emprestar, receber) ficam em
 * secções próprias, fora destes totais.
 */
export interface ReportInput {
  snapshot: BudgetSnapshot
  categories: readonly Category[]
  debts: readonly Debt[]
}

export interface AmountLine {
  /** Categoria (gasto) ou origem (receita); `null` = sem categoria. */
  categoryId: string | null
  name: string
  /** Valor positivo. */
  amount: Centavos
  /** Parte do total (0 a 1). */
  share: number
}

export interface MonthTotals {
  month: Month
  income: Centavos
  spent: Centavos
}

export interface MonthReport extends MonthTotals {
  /** Entrou − Saiu. */
  balance: Centavos
  previous: MonthTotals
  /** Onde gastaste: do maior para o menor. */
  spending: AmountLine[]
  /** De onde veio o dinheiro: do maior para o menor. */
  incomeSources: AmountLine[]
  budget: {
    assigned: Centavos
    overspent: { categoryId: string; name: string; amount: Centavos }[]
    goalsMet: number
    goalsTotal: number
  }
  xitique: { paid: Centavos; received: Centavos }
  debts: { paid: Centavos; lent: Centavos; borrowed: Centavos; returned: Centavos }
  /** Há algum movimento neste mês (para o estado vazio). */
  hasActivity: boolean
}

type Kind =
  | 'income'
  | 'spent'
  | 'xitiquePaid'
  | 'xitiqueReceived'
  | 'debtPaid'
  | 'debtLent'
  | 'debtBorrowed'
  | 'debtReturned'
  | null

/** Em que parte do relatório entra cada movimento. */
function classify(transaction: Transaction, debts: ReadonlyMap<string, Debt>): Kind {
  const { source, type } = transaction
  if (source?.module === 'xitique') {
    if (type === 'expense') return 'xitiquePaid'
    if (type === 'xitique_payout') return 'xitiqueReceived'
    return null
  }
  if (type === 'xitique_payout') return 'xitiqueReceived'
  if (source?.module === 'debt') {
    const direction = debts.get(source.refId)?.direction
    if (type === 'expense') return direction === 'receivable' ? 'debtLent' : 'debtPaid'
    if (type === 'debt_in') return direction === 'receivable' ? 'debtReturned' : 'debtBorrowed'
    return null
  }
  if (type === 'debt_in') return 'debtBorrowed'
  if (type === 'income') return 'income'
  if (type === 'expense') return 'spent'
  // Saldos iniciais e correcções de saldo não são receitas nem gastos (RO-10, RO-11).
  return null
}

function lines(
  totals: ReadonlyMap<string | null, Centavos>,
  names: ReadonlyMap<string, string>,
  fallback: string,
): AmountLine[] {
  const positive = [...totals.entries()].filter(([, amount]) => amount > 0)
  const total = positive.reduce((sum, [, amount]) => sum + amount, 0)
  return positive
    .map(([categoryId, amount]) => ({
      categoryId,
      name: (categoryId ? names.get(categoryId) : undefined) ?? fallback,
      amount,
      share: total > 0 ? amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'pt'))
}

function add(map: Map<string | null, Centavos>, key: string | null, amount: Centavos) {
  map.set(key, (map.get(key) ?? 0) + amount)
}

function totalsFor(input: ReportInput, month: Month) {
  const debts = new Map(input.debts.map((debt) => [debt.id, debt]))
  const spending = new Map<string | null, Centavos>()
  const incomeSources = new Map<string | null, Centavos>()
  const xitique = { paid: 0, received: 0 }
  const debt = { paid: 0, lent: 0, borrowed: 0, returned: 0 }
  let hasActivity = false

  for (const transaction of countedTransactions(input.snapshot)) {
    if (monthOf(transaction.date) !== month) continue
    const kind = classify(transaction, debts)
    if (kind === null) continue
    hasActivity = true
    const amount = transaction.amount
    switch (kind) {
      case 'income':
        add(incomeSources, transaction.categoryId, amount)
        break
      case 'spent':
        // Gastos são negativos; um reembolso (positivo) desconta na mesma categoria.
        add(spending, transaction.categoryId, -amount)
        break
      case 'xitiquePaid':
        xitique.paid -= amount
        break
      case 'xitiqueReceived':
        xitique.received += amount
        break
      case 'debtPaid':
        debt.paid -= amount
        break
      case 'debtLent':
        debt.lent -= amount
        break
      case 'debtBorrowed':
        debt.borrowed += amount
        break
      case 'debtReturned':
        debt.returned += amount
        break
    }
  }
  const sum = (map: Map<string | null, Centavos>) =>
    [...map.values()].filter((value) => value > 0).reduce((total, value) => total + value, 0)
  return {
    spending,
    incomeSources,
    xitique,
    debt,
    hasActivity,
    income: sum(incomeSources),
    spent: sum(spending),
  }
}

export function monthTotals(input: ReportInput, month: Month): MonthTotals {
  const { income, spent } = totalsFor(input, month)
  return { month, income, spent }
}

/** Entrou e Saiu nos `count` meses que acabam em `lastMonth` (do mais antigo para o mais recente). */
export function monthTrend(input: ReportInput, lastMonth: Month, count = 6): MonthTotals[] {
  return Array.from({ length: count }, (_, index) =>
    monthTotals(input, addMonths(lastMonth, index - count + 1)),
  )
}

export function buildMonthReport(input: ReportInput, month: Month): MonthReport {
  const totals = totalsFor(input, month)
  const names = new Map(input.categories.map((category) => [category.id, category.name]))

  const budget = calculateBudgetMonth(input.snapshot, month)
  const summaries = new Map(budget.categories.map((summary) => [summary.categoryId, summary]))
  const overspent: MonthReport['budget']['overspent'] = []
  let goalsMet = 0
  let goalsTotal = 0
  for (const category of input.categories) {
    if (category.type !== 'expense' || category.status !== 'active') continue
    const summary = summaries.get(category.id) ?? {
      categoryId: category.id,
      carryover: 0,
      assigned: 0,
      activity: 0,
      available: 0,
    }
    const state = calculateCategoryState(category, summary, month)
    if (state.status === 'overspent') {
      overspent.push({ categoryId: category.id, name: category.name, amount: state.overspent })
    }
    if (monthlyTargetAmount(category, summary, month) !== null) {
      goalsTotal += 1
      if (state.status === 'funded') goalsMet += 1
    }
  }
  overspent.sort((a, b) => b.amount - a.amount)

  return {
    month,
    income: totals.income,
    spent: totals.spent,
    balance: totals.income - totals.spent,
    previous: monthTotals(input, addMonths(month, -1)),
    spending: lines(totals.spending, names, 'Sem categoria'),
    incomeSources: lines(totals.incomeSources, names, 'Outras receitas'),
    budget: {
      assigned: budget.categories.reduce((sum, summary) => sum + summary.assigned, 0),
      overspent,
      goalsMet,
      goalsTotal,
    },
    xitique: totals.xitique,
    debts: totals.debt,
    hasActivity: totals.hasActivity,
  }
}
