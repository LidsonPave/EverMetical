import type { LocalDate } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { Transfer } from '../models/transaction'
import { defaultContext, guardStorage, timestampOf, type ServiceContext } from './context'
import { requireDate, requirePositiveAmount } from './validation'

export interface RecordTransferInput {
  sourceAccountId: string
  destinationAccountId: string
  /** Valor positivo, em centavos. */
  amount: Centavos
  /** Pode ser futura: só conta quando a data chegar (DN3). */
  date: LocalDate
  note?: string
}

/**
 * Transfere dinheiro entre duas contas (RF07). Não é receita nem despesa e não mexe no
 * Por distribuir nem nas categorias: só muda onde o dinheiro está.
 */
export async function recordTransfer(
  input: RecordTransferInput,
  context: ServiceContext = defaultContext,
): Promise<Transfer> {
  const amount = requirePositiveAmount(input.amount)
  const date = requireDate(input.date)
  const note = input.note?.trim()
  if (input.sourceAccountId === input.destinationAccountId) {
    throw new ValidationError('Escolhe duas contas diferentes.')
  }
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.accounts, database.transfers], async () => {
      const source = await database.accounts.get(input.sourceAccountId)
      const destination = await database.accounts.get(input.destinationAccountId)
      if (
        !source ||
        source.status !== 'active' ||
        !destination ||
        destination.status !== 'active'
      ) {
        throw new ValidationError('Escolhe a conta de onde sai e a conta para onde vai.')
      }
      const transfer: Transfer = {
        id: context.createId(),
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        amount,
        date,
        ...(note ? { note } : {}),
        createdAt: stamp,
      }
      await database.transfers.add(transfer)
      return transfer
    }),
  )
}
