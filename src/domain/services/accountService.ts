import { calculateAccountBalances } from '../budget/calculateBudget'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { Account, AccountType } from '../models/account'
import type { Transaction } from '../models/transaction'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { requireAmount, requireName } from './validation'

export interface CreateAccountInput {
  name: string
  type: AccountType
  /** Quanto dinheiro existe agora nesta conta. Vira um movimento `opening_balance` (RO-10). */
  openingBalance: Centavos
}

/** Cria uma conta e, se houver saldo, o movimento de saldo inicial — numa única transacção. */
export async function createAccount(
  input: CreateAccountInput,
  context: ServiceContext = defaultContext,
): Promise<Account> {
  const name = requireName(input.name, 'O nome da conta')
  const openingBalance = requireAmount(input.openingBalance)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.accounts, database.transactions], async () => {
      const account: Account = {
        id: context.createId(),
        name,
        type: input.type,
        status: 'active',
        sortOrder: await database.accounts.count(),
        createdAt: stamp,
        updatedAt: stamp,
      }
      await database.accounts.add(account)
      if (openingBalance !== 0) {
        await database.transactions.add({
          id: context.createId(),
          type: 'opening_balance',
          amount: openingBalance,
          accountId: account.id,
          categoryId: null,
          date: todayOf(context),
          createdAt: stamp,
          updatedAt: stamp,
        })
      }
      return account
    }),
  )
}

export interface AdjustBalanceInput {
  accountId: string
  /** Quanto existe realmente na conta agora (centavos; pode ser 0). */
  actualBalance: Centavos
}

/**
 * Corrige o saldo de uma conta (RO-11): cria um movimento `adjustment` com a diferença entre o
 * saldo real e o calculado. Fica visível no histórico e aumenta ou diminui o Por distribuir; não
 * conta como receita nem despesa.
 */
export async function adjustAccountBalance(
  input: AdjustBalanceInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  const actual = requireAmount(input.actualBalance)
  const { database } = context
  const stamp = timestampOf(context)
  const today = todayOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.accounts, database.transactions, database.transfers],
      async () => {
        const account = await database.accounts.get(input.accountId)
        if (!account || account.status !== 'active') {
          throw new ValidationError('Escolhe uma conta.')
        }
        const balances = calculateAccountBalances({
          today,
          transactions: await database.transactions.where('accountId').equals(account.id).toArray(),
          transfers: await database.transfers.toArray(),
          assignments: [],
        })
        const difference = actual - (balances.get(account.id) ?? 0)
        if (difference === 0) {
          throw new ValidationError('O saldo já está certo.')
        }
        const adjustment: Transaction = {
          id: context.createId(),
          type: 'adjustment',
          amount: difference,
          accountId: account.id,
          categoryId: null,
          date: today,
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.transactions.add(adjustment)
        return adjustment
      },
    ),
  )
}
