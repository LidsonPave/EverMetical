import { calculateAccountBalances, calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { calculateCategoryState } from '../../domain/budget/categoryState'
import { monthOf } from '../../domain/dates'
import { summarizeDebt } from '../../domain/debts/debtSummary'
import { buildHistory, type HistoryEntry } from '../../domain/history/history'
import { summarizeXitique } from '../../domain/xitique/xitiqueSummary'
import type { Centavos } from '../../domain/money'
import type { Ledger } from '../../domain/services/ledgerService'

/** Os números que o Início precisa (D49: situação actual → próxima acção → complemento). */
export interface HomeSummary {
  readyToAssign: Centavos
  hasExpense: boolean
  activeAccountCount: number
  activeEnvelopeCount: number
  incomeThisMonth: Centavos
  spentThisMonth: Centavos
}

export type HomeAlert =
  | { kind: 'overspent'; categoryName: string; amount: Centavos }
  | { kind: 'negativeAccount'; accountName: string; amount: Centavos }
  | { kind: 'goals'; count: number; amount: Centavos }
  /** Dívida a vencer em até 3 dias ou já atrasada (D23 §3). */
  | {
      kind: 'debt'
      direction: 'payable' | 'receivable'
      personName: string
      amount: Centavos
      daysToDue: number
    }
  /** Quota(s) do Xitique atrasada(s) ou a vencer em até 3 dias (D24). */
  | { kind: 'xitique'; groupName: string; count: number; amount: Centavos; daysToDue: number }
  /** A minha vez de receber no Xitique chegou ou está a 3 dias (D24). */
  | { kind: 'xitiqueTurn'; groupName: string; amount: Centavos; daysAway: number }

export interface HomeData extends HomeSummary {
  /** Quanto há em todas as contas activas. */
  total: Centavos
  /** O que precisa de atenção (RF14), do mais urgente para o menos. */
  alerts: HomeAlert[]
  /** Últimos movimentos que já contam (sem os agendados). */
  recent: HistoryEntry[]
}

/** Máximo de avisos e de movimentos no Início, para não virar um painel cheio. */
export const HOME_LIMIT = 3

export function buildHomeData(ledger: Ledger): HomeData {
  const { snapshot } = ledger
  const month = monthOf(snapshot.today)
  const budget = calculateBudgetMonth(snapshot, month)
  const balances = calculateAccountBalances(snapshot)
  const activeAccounts = ledger.accounts.filter((account) => account.status === 'active')
  const categories = ledger.categories.filter(
    (category) => category.type === 'expense' && category.status === 'active',
  )

  const overspent: HomeAlert[] = []
  let goalCount = 0
  let goalAmount: Centavos = 0
  for (const category of categories) {
    // Categorias sem movimentos este mês não aparecem no cálculo; contam como 0.
    const summary = budget.categories.find((item) => item.categoryId === category.id) ?? {
      categoryId: category.id,
      carryover: 0,
      assigned: 0,
      activity: 0,
      available: 0,
    }
    const state = calculateCategoryState(category, summary, month)
    if (state.status === 'overspent') {
      overspent.push({ kind: 'overspent', categoryName: category.name, amount: state.overspent })
    } else if (state.status === 'underfunded') {
      goalCount += 1
      goalAmount += state.needed
    }
  }

  const negativeAccounts: HomeAlert[] = activeAccounts
    .map((account) => ({ account, balance: balances.get(account.id) ?? 0 }))
    .filter(({ balance }) => balance < 0)
    .map(({ account, balance }) => ({
      kind: 'negativeAccount' as const,
      accountName: account.name,
      amount: -balance,
    }))

  const debts: HomeAlert[] = ledger.debts
    .filter((debt) => debt.status === 'open' && debt.dueDate)
    .map((debt) => summarizeDebt(debt, snapshot.transactions, snapshot.today))
    .filter(
      (summary) => summary.remaining > 0 && summary.daysToDue !== null && summary.daysToDue <= 3,
    )
    .sort((a, b) => (a.daysToDue ?? 0) - (b.daysToDue ?? 0))
    .map((summary) => ({
      kind: 'debt' as const,
      direction: summary.debt.direction,
      personName: summary.debt.personName,
      amount: summary.remaining,
      daysToDue: summary.daysToDue ?? 0,
    }))

  const xitique: HomeAlert[] = []
  for (const group of ledger.xitiqueGroups) {
    if (group.status !== 'active') continue
    const summary = summarizeXitique(group, snapshot.transactions, snapshot.today)
    const due = summary.rounds.filter(
      (round) => round.status === 'overdue' || round.status === 'dueSoon',
    )
    const first = due[0]
    if (first) {
      xitique.push({
        kind: 'xitique',
        groupName: group.name,
        count: due.length,
        amount: group.contributionAmount * due.length,
        daysToDue: first.daysAway,
      })
    }
    const turn = summary.myRound
    if (turn && summary.received === 0 && turn.daysAway <= 3) {
      xitique.push({
        kind: 'xitiqueTurn',
        groupName: group.name,
        amount: summary.payout,
        daysAway: turn.daysAway,
      })
    }
  }

  const alerts: HomeAlert[] = [
    ...overspent,
    ...negativeAccounts,
    ...debts,
    ...xitique,
    ...(goalCount > 0 ? [{ kind: 'goals' as const, count: goalCount, amount: goalAmount }] : []),
  ].slice(0, HOME_LIMIT)

  const history = buildHistory({
    today: snapshot.today,
    transactions: snapshot.transactions,
    transfers: snapshot.transfers,
    accounts: ledger.accounts,
    categories: ledger.categories,
    debts: ledger.debts,
  })

  return {
    readyToAssign: budget.readyToAssign,
    activeAccountCount: activeAccounts.length,
    activeEnvelopeCount: categories.filter((category) => !category.isSystem).length,
    hasExpense: snapshot.transactions.some((transaction) => transaction.type === 'expense'),
    // Apenas receitas/despesas normais: saldos iniciais, dívidas, xitique e transferências excluídos.
    incomeThisMonth: snapshot.transactions
      .filter(
        (t) =>
          t.type === 'income' && monthOf(t.date) === month && t.date <= snapshot.today && !t.source,
      )
      .reduce((sum, t) => sum + t.amount, 0),
    spentThisMonth: -snapshot.transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          monthOf(t.date) === month &&
          t.date <= snapshot.today &&
          !t.source,
      )
      .reduce((sum, t) => sum + t.amount, 0),
    total: activeAccounts.reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0),
    alerts,
    recent: history.days
      .flatMap((day) => day.entries)
      .filter((entry) => entry.kind !== 'opening_balance' && entry.kind !== 'adjustment')
      .slice(0, HOME_LIMIT),
  }
}
