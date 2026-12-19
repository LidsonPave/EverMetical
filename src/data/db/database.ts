import Dexie, { type Table } from 'dexie'
import type { Account } from '../../domain/models/account'
import type { Category, CategoryGroup } from '../../domain/models/category'
import type { Debt } from '../../domain/models/debt'
import type { SavingsChallenge, SavingsDeposit } from '../../domain/models/savings'
import type { MonthlyAssignment } from '../../domain/models/monthlyAssignment'
import type { AppSettings } from '../../domain/models/settings'
import type { Transaction, Transfer } from '../../domain/models/transaction'
import type { SmsRule } from '../../domain/models/smsRule'
import type { XitiqueGroup } from '../../domain/models/xitique'

export type EverMeticalDatabase = Dexie & {
  settings: Table<AppSettings, AppSettings['id']>
  accounts: Table<Account, string>
  categoryGroups: Table<CategoryGroup, string>
  categories: Table<Category, string>
  transactions: Table<Transaction, string>
  transfers: Table<Transfer, string>
  monthlyAssignments: Table<MonthlyAssignment, string>
  debts: Table<Debt, string>
  xitiqueGroups: Table<XitiqueGroup, string>
  smsRules: Table<SmsRule, string>
  savingsChallenges: Table<SavingsChallenge, string>
  savingsDeposits: Table<SavingsDeposit, string>
}

export const DATABASE_NAME = 'evermetical'

/**
 * Schema versionado (docs/DATABASE.md — Migrations).
 * Regra: nunca alterar uma versão já publicada; cada mudança é uma versão nova e nunca apaga dados.
 *
 * Versão 1 — configurações da aplicação.
 * Versão 2 — modelo de orçamento da D22: contas, grupos, categorias, movimentos, transferências
 *            e distribuições mensais. Só acrescenta tabelas; não há dados a converter.
 * Versão 3 — Dívidas (D23). Só acrescenta a tabela `debts`.
 * Versão 4 — Xitique (D24). Só acrescenta a tabela `xitiqueGroups`.
 * Versão 8 — Desafios de Poupança: tabelas `savingsChallenges` e `savingsDeposits`. O índice único
 *            `&activeCellId` impede dois depósitos activos no mesmo quadrado. Só acrescenta tabelas.
 * Versão 7 — Aprendizagem local do Colar SMS (D61): tabela `smsRules`, uma por
 *            [kind+keyType+key]. Só acrescenta uma tabela.
 * Versão 6 — Colar SMS (D59): índice `imported.refHash` em movimentos e transferências, para
 *            detectar o mesmo SMS colado duas vezes. Só acrescenta índices.
 * Versão 5 — Tema escuro (D25). Sem tabelas novas: o tema "light" guardado por defeito antes da
 *            D25 passa a "system" (Automático), o novo valor por defeito.
 */
export function createDatabase(name: string = DATABASE_NAME): EverMeticalDatabase {
  const database = new Dexie(name) as EverMeticalDatabase
  database.version(1).stores({
    settings: 'id',
  })
  database.version(2).stores({
    accounts: 'id, status, sortOrder',
    categoryGroups: 'id, sortOrder',
    categories: 'id, groupId, type, sortOrder',
    transactions: 'id, date, accountId, categoryId, [categoryId+date], [accountId+date]',
    transfers: 'id, date, sourceAccountId, destinationAccountId',
    monthlyAssignments: 'id, month, &[categoryId+month]',
  })
  database.version(3).stores({
    debts: 'id, direction, status',
  })
  database.version(4).stores({
    xitiqueGroups: 'id, status',
  })
  database
    .version(5)
    .stores({})
    .upgrade((transaction) =>
      transaction
        .table<{ theme?: string }>('settings')
        .toCollection()
        .modify((settings) => {
          if (settings.theme === 'light') settings.theme = 'system'
        }),
    )
  database.version(6).stores({
    transactions:
      'id, date, accountId, categoryId, [categoryId+date], [accountId+date], imported.refHash',
    transfers: 'id, date, sourceAccountId, destinationAccountId, imported.refHash',
  })
  database.version(7).stores({
    smsRules: 'id, &[kind+keyType+key]',
  })
  database.version(8).stores({
    savingsChallenges: 'id, status',
    savingsDeposits: 'id, challengeId, transferId, &activeCellId',
  })
  return database
}

export const db = createDatabase()
