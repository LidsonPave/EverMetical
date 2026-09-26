import { calculateAccountBalances, calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { calculateCategoryState } from '../../domain/budget/categoryState'
import { monthOf } from '../../domain/dates'
import { buildHistory, type HistoryEntry } from '../../domain/history/history'
import type { Centavos } from '../../domain/money'
import type { Ledger } from '../../domain/services/ledgerService'

/** Os números que o Início precisa (D49: situação actual → próxima acção → complemento). */
export interface HomeSummary {
  readyToAssign: Centavos
  hasExpense: boolean
}

export type HomeAlert =
  | { kind: 'overspent'; categoryName: string; amount: Centavos }
  | { kind: 'negativeAccount'; accountName: string; amount: Centavos }
  | { kind: 'goals'; count: number; amount: Centavos }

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

  const alerts: HomeAlert[] = [
    ...overspent,
    ...negativeAccounts,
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
    hasExpense: snapshot.transactions.some((transaction) => transaction.type === 'expense'),
    total: activeAccounts.reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0),
    alerts,
    recent: history.days.flatMap((day) => day.entries).slice(0, HOME_LIMIT),
  }
}
