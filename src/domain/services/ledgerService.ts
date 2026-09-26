import type { BudgetSnapshot } from '../budget/calculateBudget'
import type { Account } from '../models/account'
import type { Category, CategoryGroup } from '../models/category'
import type { Debt } from '../models/debt'
import type { XitiqueGroup } from '../models/xitique'
import { defaultContext, guardStorage, todayOf, type ServiceContext } from './context'

/** Tudo o que os ecrãs de movimentos precisam, lido de uma só vez (leitura consistente). */
export interface Ledger {
  snapshot: BudgetSnapshot
  /** Contas por ordem, incluindo arquivadas (para os nomes no histórico). */
  accounts: Account[]
  groups: CategoryGroup[]
  categories: Category[]
  debts: Debt[]
  xitiqueGroups: XitiqueGroup[]
}

export async function loadLedger(context: ServiceContext = defaultContext): Promise<Ledger> {
  const { database } = context
  return guardStorage(() =>
    database.transaction(
      'r',
      [
        database.accounts,
        database.categoryGroups,
        database.categories,
        database.transactions,
        database.transfers,
        database.monthlyAssignments,
        database.debts,
        database.xitiqueGroups,
      ],
      async () => ({
        snapshot: {
          today: todayOf(context),
          transactions: await database.transactions.toArray(),
          transfers: await database.transfers.toArray(),
          assignments: await database.monthlyAssignments.toArray(),
        },
        accounts: await database.accounts.orderBy('sortOrder').toArray(),
        groups: await database.categoryGroups.orderBy('sortOrder').toArray(),
        categories: await database.categories.orderBy('sortOrder').toArray(),
        debts: await database.debts.toArray(),
        xitiqueGroups: await database.xitiqueGroups.toArray(),
      }),
    ),
  )
}
