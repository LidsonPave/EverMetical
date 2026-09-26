import type { EverMeticalDatabase } from '../../data/db/database'
import type { LocalDate } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { Category, CategoryType } from '../models/category'
import type { Transaction } from '../models/transaction'
import { defaultContext, guardStorage, timestampOf, type ServiceContext } from './context'
import { requireDate, requirePositiveAmount } from './validation'

export interface RecordTransactionInput {
  accountId: string
  categoryId: string
  /** Valor positivo, em centavos. O sinal é aplicado pelo serviço. */
  amount: Centavos
  /** Pode ser futura: só conta quando a data chegar (DN3). */
  date: LocalDate
  note?: string
}

/**
 * Receita: a origem é uma já existente (`categoryId`) ou uma nova (`originName`), criada só
 * agora, quando o utilizador a escolhe (D47 §4).
 */
export type RecordIncomeInput = Omit<RecordTransactionInput, 'categoryId'> &
  ({ categoryId: string; originName?: never } | { originName: string; categoryId?: never })

/** Ícone Lucide das origens de receita criadas pelo utilizador. */
export const INCOME_ORIGIN_ICON = 'banknote-arrow-up'

/** Regista uma despesa: sai da conta e da categoria de gasto (RO-02). */
export function recordExpense(
  input: RecordTransactionInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  return record('expense', input, context)
}

/** Regista uma receita: entra na conta e no Por distribuir, com a origem indicada (RO-01, DN5). */
export function recordIncome(
  input: RecordIncomeInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  return record('income', input, context)
}

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0
}

/** Devolve a origem com esse nome ou cria-a (sem duplicar "Salário" e "salário"). */
async function findOrCreateOrigin(
  name: string,
  context: ServiceContext,
  stamp: string,
): Promise<Category> {
  const { database } = context
  const origins = await database.categories.where('type').equals('income').toArray()
  const existing = origins.find((origin) => sameName(origin.name, name))
  if (existing) {
    if (existing.status === 'active') return existing
    const reactivated: Category = { ...existing, status: 'active', updatedAt: stamp }
    await database.categories.put(reactivated)
    return reactivated
  }
  const origin: Category = {
    id: context.createId(),
    groupId: null,
    name,
    type: 'income',
    icon: INCOME_ORIGIN_ICON,
    status: 'active',
    isSystem: false,
    sortOrder: await database.categories.count(),
    createdAt: stamp,
    updatedAt: stamp,
  }
  await database.categories.add(origin)
  return origin
}

async function requireCategory(
  database: EverMeticalDatabase,
  categoryId: string,
  type: CategoryType,
): Promise<Category> {
  const category = await database.categories.get(categoryId)
  if (!category || category.status !== 'active' || category.type !== type) {
    throw new ValidationError(
      type === 'expense' ? 'Escolhe uma categoria de gasto.' : 'Escolhe de onde veio o dinheiro.',
    )
  }
  return category
}

async function record(
  type: CategoryType,
  input: RecordTransactionInput | RecordIncomeInput,
  context: ServiceContext,
): Promise<Transaction> {
  const amount = requirePositiveAmount(input.amount)
  const date = requireDate(input.date)
  const note = input.note?.trim()
  const originName =
    type === 'income' && 'originName' in input && input.originName !== undefined
      ? input.originName.trim()
      : null
  if (originName === '') {
    throw new ValidationError('Escreve de onde veio o dinheiro.')
  }
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.accounts, database.categories, database.transactions],
      async () => {
        const account = await database.accounts.get(input.accountId)
        if (!account || account.status !== 'active') {
          throw new ValidationError('Escolhe uma conta.')
        }
        const category =
          originName === null
            ? await requireCategory(database, input.categoryId ?? '', type)
            : await findOrCreateOrigin(originName, context, stamp)

        const transaction: Transaction = {
          id: context.createId(),
          type,
          amount: type === 'expense' ? -amount : amount,
          accountId: account.id,
          categoryId: category.id,
          date,
          ...(note ? { note } : {}),
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.transactions.add(transaction)
        return transaction
      },
    ),
  )
}
