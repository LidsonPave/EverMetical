import type { Centavos } from '../money'
import type { Account, AccountType } from '../models/account'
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
