import type { EverMeticalDatabase } from '../../data/db/database'
import { calculateBudgetMonth } from '../budget/calculateBudget'
import { isLocalDate, monthOf, type LocalDate } from '../dates'
import { summarizeDebt } from '../debts/debtSummary'
import { ValidationError } from '../errors'
import { formatMoney, type Centavos } from '../money'
import type { Category, CategoryGroup } from '../models/category'
import type { Debt } from '../models/debt'
import type { Transaction } from '../models/transaction'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { requireDate, requireName, requirePositiveAmount } from './validation'

/** Grupo de sistema das dívidas (D22 §10) e categoria partilhada dos empréstimos (D23-c). */
export const DEBT_GROUP_NAME = 'Dívidas'
export const LENT_CATEGORY_NAME = 'Dinheiro emprestado'

/** Longe no futuro: para somar também pagamentos agendados ao validar valores. */
const END_OF_TIME: LocalDate = '9999-12-31'

export type CreateDebtInput =
  | {
      direction: 'payable'
      personName: string
      amount: Centavos
      dueDate?: LocalDate
      /** Recebi o dinheiro (D23 "a"); sem isto é fiado/crédito e nada entra na conta ("b"). */
      received?: { accountId: string; date: LocalDate }
      note?: string
    }
  | {
      direction: 'receivable'
      personName: string
      amount: Centavos
      dueDate?: LocalDate
      /** De que conta saiu o dinheiro emprestado, e quando. */
      accountId: string
      date: LocalDate
      note?: string
    }

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0
}

async function ensureDebtGroup(
  database: EverMeticalDatabase,
  context: ServiceContext,
  stamp: string,
): Promise<CategoryGroup> {
  const groups = await database.categoryGroups.toArray()
  const existing = groups.find(
    (group) => group.status === 'active' && sameName(group.name, DEBT_GROUP_NAME),
  )
  if (existing) return existing
  const group: CategoryGroup = {
    id: context.createId(),
    name: DEBT_GROUP_NAME,
    icon: 'hand-coins',
    sortOrder: groups.length,
    isSystem: true,
    status: 'active',
    createdAt: stamp,
    updatedAt: stamp,
  }
  await database.categoryGroups.add(group)
  return group
}

async function newCategory(
  database: EverMeticalDatabase,
  context: ServiceContext,
  stamp: string,
  groupId: string,
  name: string,
  extra: Partial<Category> = {},
): Promise<Category> {
  const category: Category = {
    id: context.createId(),
    groupId,
    name,
    type: 'expense',
    icon: '',
    status: 'active',
    isSystem: true,
    sortOrder: await database.categories.count(),
    createdAt: stamp,
    updatedAt: stamp,
    ...extra,
  }
  await database.categories.add(category)
  return category
}

/** "Dívida: Tio João", ou "Dívida: Tio João (2)" se já existir uma categoria com esse nome. */
async function uniqueCategoryName(database: EverMeticalDatabase, base: string): Promise<string> {
  const names = (await database.categories.where('type').equals('expense').toArray())
    .filter((category) => category.status === 'active')
    .map((category) => category.name)
  let name = base
  for (let index = 2; names.some((existing) => sameName(existing, name)); index += 1) {
    name = `${base} (${index})`
  }
  return name
}

async function requireActiveAccount(database: EverMeticalDatabase, accountId: string) {
  const account = await database.accounts.get(accountId)
  if (!account || account.status !== 'active') {
    throw new ValidationError('Escolhe uma conta.')
  }
  return account
}

function debtTransaction(
  context: ServiceContext,
  stamp: string,
  debtId: string,
  fields: Pick<Transaction, 'type' | 'amount' | 'accountId' | 'categoryId' | 'date'> & {
    note?: string
  },
): Transaction {
  return {
    id: context.createId(),
    ...fields,
    source: { module: 'debt', refId: debtId },
    createdAt: stamp,
    updatedAt: stamp,
  }
}

/**
 * Regista uma dívida (D23), numa só transacção.
 * - Devo: cria a categoria "Dívida: <pessoa>" no grupo Dívidas, com meta até à data se houver
 *   data (D23-b). Se recebi o dinheiro, entra na conta e no Por distribuir como `debt_in`
 *   (não é receita — D23-a). Se foi fiado, nada entra.
 * - Devem-me: o dinheiro sai da conta e da categoria "Dinheiro emprestado" (D23-c).
 */
export async function createDebt(
  input: CreateDebtInput,
  context: ServiceContext = defaultContext,
): Promise<Debt> {
  const personName = requireName(input.personName, 'O nome da pessoa')
  const amount = requirePositiveAmount(input.amount)
  if (input.dueDate !== undefined && !isLocalDate(input.dueDate)) {
    throw new ValidationError('A data combinada não é válida.')
  }
  const date =
    input.direction === 'receivable'
      ? requireDate(input.date)
      : input.received
        ? requireDate(input.received.date)
        : null
  const note = input.note?.trim()
  const { database } = context
  const stamp = timestampOf(context)
  const currentMonth = monthOf(todayOf(context))

  return guardStorage(() =>
    database.transaction(
      'rw',
      [
        database.accounts,
        database.categoryGroups,
        database.categories,
        database.transactions,
        database.debts,
      ],
      async () => {
        const group = await ensureDebtGroup(database, context, stamp)
        const debtId = context.createId()

        let category: Category
        if (input.direction === 'payable') {
          if (input.received) await requireActiveAccount(database, input.received.accountId)
          const dueMonth = input.dueDate ? monthOf(input.dueDate) : null
          category = await newCategory(
            database,
            context,
            stamp,
            group.id,
            await uniqueCategoryName(database, `Dívida: ${personName}`),
            dueMonth && dueMonth >= currentMonth
              ? { targetType: 'by_date', targetAmount: amount, targetMonth: dueMonth }
              : {},
          )
        } else {
          await requireActiveAccount(database, input.accountId)
          const lent = (await database.categories.where('type').equals('expense').toArray()).find(
            (item) =>
              item.status === 'active' &&
              item.groupId === group.id &&
              sameName(item.name, LENT_CATEGORY_NAME),
          )
          category =
            lent ?? (await newCategory(database, context, stamp, group.id, LENT_CATEGORY_NAME))
        }

        const debt: Debt = {
          id: debtId,
          direction: input.direction,
          personName,
          originalAmount: amount,
          ...(input.dueDate ? { dueDate: input.dueDate } : {}),
          categoryId: category.id,
          status: 'open',
          ...(note ? { note } : {}),
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.debts.add(debt)

        if (input.direction === 'payable' && input.received && date) {
          await database.transactions.add(
            debtTransaction(context, stamp, debtId, {
              type: 'debt_in',
              amount,
              accountId: input.received.accountId,
              categoryId: null,
              date,
            }),
          )
        }
        if (input.direction === 'receivable' && date) {
          await database.transactions.add(
            debtTransaction(context, stamp, debtId, {
              type: 'expense',
              amount: -amount,
              accountId: input.accountId,
              categoryId: category.id,
              date,
              note: `Emprestado a ${personName}`,
            }),
          )
        }
        return debt
      },
    ),
  )
}

export interface SettleDebtInput {
  accountId: string
  amount: Centavos
  date: LocalDate
  note?: string
}

async function requireOpenDebt(database: EverMeticalDatabase, id: string): Promise<Debt> {
  const debt = await database.debts.get(id)
  if (!debt || debt.status !== 'open') {
    throw new ValidationError('Esta dívida já não está em aberto.')
  }
  return debt
}

async function debtTransactions(database: EverMeticalDatabase, debtId: string) {
  return (await database.transactions.toArray()).filter(
    (transaction) => transaction.source?.module === 'debt' && transaction.source.refId === debtId,
  )
}

/**
 * Pagar (devo) ou receber de volta (devem-me) parte ou tudo (D23-e).
 * Pagar = despesa na categoria da dívida; receber = `debt_in` (entra no Por distribuir, não é
 * receita). Quando não falta nada, a dívida fica `settled`.
 */
export async function settleDebt(
  debtId: string,
  input: SettleDebtInput,
  context: ServiceContext = defaultContext,
): Promise<Debt> {
  const amount = requirePositiveAmount(input.amount)
  const date = requireDate(input.date)
  const note = input.note?.trim()
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.accounts, database.categories, database.transactions, database.debts],
      async () => {
        const debt = await requireOpenDebt(database, debtId)
        await requireActiveAccount(database, input.accountId)
        const { remaining } = summarizeDebt(
          debt,
          await debtTransactions(database, debt.id),
          END_OF_TIME,
        )
        if (amount > remaining) {
          throw new ValidationError(`Só faltam ${formatMoney(remaining)}.`)
        }
        if (debt.direction === 'payable') {
          const category = await database.categories.get(debt.categoryId)
          if (!category || category.status !== 'active') {
            throw new ValidationError('A categoria desta dívida já não existe.')
          }
        }
        await database.transactions.add(
          debtTransaction(
            context,
            stamp,
            debt.id,
            debt.direction === 'payable'
              ? {
                  type: 'expense',
                  amount: -amount,
                  accountId: input.accountId,
                  categoryId: debt.categoryId,
                  date,
                  ...(note ? { note } : {}),
                }
              : {
                  type: 'debt_in',
                  amount,
                  accountId: input.accountId,
                  categoryId: null,
                  date,
                  ...(note ? { note } : {}),
                },
          ),
        )
        const updated: Debt = {
          ...debt,
          status: amount === remaining ? 'settled' : 'open',
          updatedAt: stamp,
        }
        await database.debts.put(updated)
        return updated
      },
    ),
  )
}

/**
 * Apaga uma dívida registada por engano (D23-f): só sem pagamentos/devoluções. Apaga também a
 * entrada ou saída inicial e, em "devo", a categoria própria (se não tiver dinheiro distribuído).
 */
export async function deleteDebt(
  debtId: string,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const { database } = context
  await guardStorage(() =>
    database.transaction(
      'rw',
      [database.categories, database.transactions, database.monthlyAssignments, database.debts],
      async () => {
        const debt = await database.debts.get(debtId)
        if (!debt) throw new ValidationError('Esta dívida já não existe.')
        const linked = await debtTransactions(database, debt.id)
        const settledType = debt.direction === 'payable' ? 'expense' : 'debt_in'
        if (linked.some((transaction) => transaction.type === settledType)) {
          throw new ValidationError(
            'Esta dívida já tem pagamentos. Em vez de apagar, arquiva-a: o histórico fica guardado.',
          )
        }
        if (debt.direction === 'payable') {
          const assigned = await database.monthlyAssignments
            .filter((item) => item.categoryId === debt.categoryId && item.amount !== 0)
            .count()
          if (assigned > 0) {
            throw new ValidationError(
              'A categoria desta dívida tem dinheiro distribuído. Tira-o primeiro nos Orçamentos.',
            )
          }
          await database.categories.delete(debt.categoryId)
        }
        await database.transactions.bulkDelete(linked.map((transaction) => transaction.id))
        await database.debts.delete(debt.id)
      },
    ),
  )
}

/**
 * Arquiva uma dívida (D23-f): deixa de aparecer na lista; os movimentos ficam no histórico.
 * Em "devo", a categoria própria também é arquivada quando está a 0 MT.
 */
export async function archiveDebt(
  debtId: string,
  context: ServiceContext = defaultContext,
): Promise<Debt> {
  const { database } = context
  const stamp = timestampOf(context)
  const today = todayOf(context)
  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.categories, database.transactions, database.monthlyAssignments, database.debts],
      async () => {
        const debt = await database.debts.get(debtId)
        if (!debt || debt.status === 'archived') {
          throw new ValidationError('Esta dívida já não existe.')
        }
        if (debt.direction === 'payable') {
          const budget = calculateBudgetMonth(
            {
              today,
              transactions: await database.transactions.toArray(),
              transfers: [],
              assignments: await database.monthlyAssignments.toArray(),
            },
            monthOf(today),
          )
          const available =
            budget.categories.find((item) => item.categoryId === debt.categoryId)?.available ?? 0
          const category = await database.categories.get(debt.categoryId)
          if (category && category.status === 'active' && available === 0) {
            await database.categories.put({ ...category, status: 'archived', updatedAt: stamp })
          }
        }
        const archived: Debt = { ...debt, status: 'archived', updatedAt: stamp }
        await database.debts.put(archived)
        return archived
      },
    ),
  )
}
