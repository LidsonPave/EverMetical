import { addMonths, isFutureDate, monthOf, type LocalDate, type Month } from '../dates'
import type { Centavos } from '../money'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import type { Transaction, TransactionType, Transfer } from '../models/transaction'

/**
 * Tudo o que o cálculo do orçamento precisa (D22 §4).
 * "Hoje" é sempre um parâmetro: o domínio nunca lê o relógio.
 */
export interface BudgetSnapshot {
  today: LocalDate
  transactions: readonly Transaction[]
  transfers: readonly Transfer[]
  assignments: readonly MonthlyAssignment[]
}

export interface CategoryMonthSummary {
  categoryId: string
  /** Disponível positivo que transitou do mês anterior (o negativo nunca transita — DN1). */
  carryover: Centavos
  /** Distribuído neste mês. */
  assigned: Centavos
  /** Gasto neste mês (negativo; reembolsos positivos). */
  activity: Centavos
  available: Centavos
}

export interface UncoveredOverspending {
  categoryId: string
  /** Valor positivo que ficou por cobrir e saiu do Por distribuir (DN1-b). */
  amount: Centavos
}

export interface BudgetMonth {
  month: Month
  readyToAssign: Centavos
  categories: CategoryMonthSummary[]
  /** Gastos a mais do mês anterior que não foram cobertos (DN1-b). */
  uncoveredFromPreviousMonth: UncoveredOverspending[]
}

/** Entradas que aumentam o Por distribuir (D22 §7). */
export const INFLOW_TYPES: ReadonlySet<TransactionType> = new Set<TransactionType>([
  'income',
  'opening_balance',
  'adjustment',
  'xitique_payout',
  'debt_in',
])

/** Movimentos com data futura não contam antes da data (RO-08). */
export function countedTransactions(snapshot: BudgetSnapshot): Transaction[] {
  return snapshot.transactions.filter(
    (transaction) => !isFutureDate(transaction.date, snapshot.today),
  )
}

function key(categoryId: string, month: Month): string {
  return `${categoryId}|${month}`
}

function addTo(map: Map<string, Centavos>, mapKey: string, amount: Centavos): void {
  map.set(mapKey, (map.get(mapKey) ?? 0) + amount)
}

function monthRange(first: Month, last: Month): Month[] {
  const months: Month[] = []
  for (let current = first; current <= last; current = addMonths(current, 1)) {
    months.push(current)
  }
  return months
}

/**
 * Calcula o orçamento de um mês (D22 §4):
 * - disponível(c, m) = transitado(c, m) + distribuído(c, m) + gasto(c, m)
 * - transitado(c, m) = máx(disponível(c, m − 1), 0)
 * - Por distribuir = entradas − tudo o que foi distribuído + negativos por cobrir de meses anteriores
 */
export function calculateBudgetMonth(snapshot: BudgetSnapshot, month: Month): BudgetMonth {
  const currentMonth = monthOf(snapshot.today)
  const counted = countedTransactions(snapshot)

  let inflows: Centavos = 0
  const activity = new Map<string, Centavos>()
  const assigned = new Map<string, Centavos>()
  const categoryIds = new Set<string>()
  let first = month < currentMonth ? month : currentMonth
  let last = month > currentMonth ? month : currentMonth

  for (const transaction of counted) {
    if (INFLOW_TYPES.has(transaction.type)) {
      inflows += transaction.amount
    } else if (transaction.type === 'expense' && transaction.categoryId !== null) {
      const transactionMonth = monthOf(transaction.date)
      addTo(activity, key(transaction.categoryId, transactionMonth), transaction.amount)
      categoryIds.add(transaction.categoryId)
      if (transactionMonth < first) first = transactionMonth
    }
  }

  let totalAssigned: Centavos = 0
  for (const assignment of snapshot.assignments) {
    totalAssigned += assignment.amount
    addTo(assigned, key(assignment.categoryId, assignment.month), assignment.amount)
    categoryIds.add(assignment.categoryId)
    if (assignment.month < first) first = assignment.month
    if (assignment.month > last) last = assignment.month
  }

  const months = monthRange(first, last)
  const previousMonth = addMonths(month, -1)
  const categories: CategoryMonthSummary[] = []
  const uncoveredFromPreviousMonth: UncoveredOverspending[] = []
  let uncoveredTotal: Centavos = 0

  for (const categoryId of [...categoryIds].sort()) {
    let carryover: Centavos = 0
    for (const current of months) {
      const monthAssigned = assigned.get(key(categoryId, current)) ?? 0
      const monthActivity = activity.get(key(categoryId, current)) ?? 0
      const available = carryover + monthAssigned + monthActivity

      if (current === month) {
        categories.push({
          categoryId,
          carryover,
          assigned: monthAssigned,
          activity: monthActivity,
          available,
        })
      }

      if (available < 0) {
        // O negativo nunca transita (DN1). Se o mês já terminou, sai do Por distribuir (DN1-b).
        if (current < currentMonth) {
          uncoveredTotal += available
          if (current === previousMonth) {
            uncoveredFromPreviousMonth.push({ categoryId, amount: -available })
          }
        }
        carryover = 0
      } else {
        carryover = available
      }
    }
  }

  return {
    month,
    readyToAssign: inflows - totalAssigned + uncoveredTotal,
    categories,
    uncoveredFromPreviousMonth,
  }
}

/** Saldo de cada conta: movimentos e transferências com data até hoje (D26). */
export function calculateAccountBalances(snapshot: BudgetSnapshot): Map<string, Centavos> {
  const balances = new Map<string, Centavos>()
  for (const transaction of countedTransactions(snapshot)) {
    addTo(balances, transaction.accountId, transaction.amount)
  }
  for (const transfer of snapshot.transfers) {
    if (isFutureDate(transfer.date, snapshot.today)) continue
    addTo(balances, transfer.sourceAccountId, -transfer.amount)
    addTo(balances, transfer.destinationAccountId, transfer.amount)
  }
  return balances
}

/** Receitas de um mês: só o tipo `income` (saldos iniciais, ajustes e Xitique não contam — RO-10, RO-11, RO-16). */
export function calculateMonthlyIncome(snapshot: BudgetSnapshot, month: Month): Centavos {
  return countedTransactions(snapshot)
    .filter((transaction) => transaction.type === 'income' && monthOf(transaction.date) === month)
    .reduce((total, transaction) => total + transaction.amount, 0)
}

export interface InvariantCheck {
  accounts: Centavos
  readyToAssign: Centavos
  availableThisMonth: Centavos
  assignedInFutureMonths: Centavos
  holds: boolean
}

/**
 * Invariante financeiro obrigatório (D22 §4, RO-14):
 * Σ contas = Por distribuir + Σ disponível no mês actual + Σ distribuído em meses futuros
 */
export function checkBudgetInvariant(snapshot: BudgetSnapshot): InvariantCheck {
  const currentMonth = monthOf(snapshot.today)
  const budget = calculateBudgetMonth(snapshot, currentMonth)
  const accounts = [...calculateAccountBalances(snapshot).values()].reduce((a, b) => a + b, 0)
  const availableThisMonth = budget.categories.reduce((total, c) => total + c.available, 0)
  const assignedInFutureMonths = snapshot.assignments
    .filter((assignment) => assignment.month > currentMonth)
    .reduce((total, assignment) => total + assignment.amount, 0)

  return {
    accounts,
    readyToAssign: budget.readyToAssign,
    availableThisMonth,
    assignedInFutureMonths,
    holds: accounts === budget.readyToAssign + availableThisMonth + assignedInFutureMonths,
  }
}
