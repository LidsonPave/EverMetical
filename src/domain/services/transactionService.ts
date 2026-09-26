import type { LocalDate } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { CategoryType } from '../models/category'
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

/** Regista uma despesa: sai da conta e da categoria de gasto (RO-02). */
export function recordExpense(
  input: RecordTransactionInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  return record('expense', input, context)
}

/** Regista uma receita: entra na conta e no Por distribuir, com a origem indicada (RO-01, DN5). */
export function recordIncome(
  input: RecordTransactionInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  return record('income', input, context)
}

async function record(
  type: CategoryType,
  input: RecordTransactionInput,
  context: ServiceContext,
): Promise<Transaction> {
  const amount = requirePositiveAmount(input.amount)
  const date = requireDate(input.date)
  const note = input.note?.trim()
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
        const category = await database.categories.get(input.categoryId)
        if (!category || category.status !== 'active' || category.type !== type) {
          throw new ValidationError(
            type === 'expense'
              ? 'Escolhe uma categoria de gasto.'
              : 'Escolhe a origem do dinheiro.',
          )
        }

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
