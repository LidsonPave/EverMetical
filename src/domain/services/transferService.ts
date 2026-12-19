import type { LocalDate } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { ImportedFrom, Transfer, TransferSource } from '../models/transaction'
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
  /** Só quando vem de um SMS confirmado (D59). */
  imported?: ImportedFrom
  /** Só os Desafios de Poupança a usam; essas transferências só se gerem nesse módulo. */
  source?: TransferSource
}

/** Mensagem de quem tenta mexer, fora do módulo, numa transferência de um desafio. */
export const MANAGED_TRANSFER_MESSAGE =
  'Esta transferência pertence a um Desafio de Poupança. Gere-a no próprio desafio.'

/**
 * Transfere dinheiro entre duas contas (RF07). Não é receita nem despesa e não mexe no
 * Por distribuir nem nas categorias: só muda onde o dinheiro está.
 */
export function recordTransfer(
  input: RecordTransferInput,
  context: ServiceContext = defaultContext,
): Promise<Transfer> {
  return saveTransfer(input, context)
}

/** Corrige uma transferência (RF09). */
export function updateTransfer(
  id: string,
  input: RecordTransferInput,
  context: ServiceContext = defaultContext,
): Promise<Transfer> {
  return saveTransfer(input, context, id)
}

/** Apaga uma transferência (RF10). A confirmação é feita pela interface. */
export async function deleteTransfer(
  id: string,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const { database } = context
  await guardStorage(() =>
    database.transaction('rw', database.transfers, async () => {
      const existing = await database.transfers.get(id)
      if (!existing) {
        throw new ValidationError('Este movimento já não existe.')
      }
      if (existing.source) throw new ValidationError(MANAGED_TRANSFER_MESSAGE)
      await database.transfers.delete(id)
    }),
  )
}

async function saveTransfer(
  input: RecordTransferInput,
  context: ServiceContext,
  existingId?: string,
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
      const existing =
        existingId === undefined ? undefined : await database.transfers.get(existingId)
      if (existingId !== undefined && !existing) {
        throw new ValidationError('Este movimento já não existe.')
      }
      if (existing?.source) throw new ValidationError(MANAGED_TRANSFER_MESSAGE)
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
        id: existing?.id ?? context.createId(),
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        amount,
        date,
        ...(note ? { note } : {}),
        ...(existing?.imported
          ? { imported: existing.imported }
          : input.imported
            ? { imported: input.imported }
            : {}),
        ...(input.source ? { source: input.source } : {}),
        createdAt: existing?.createdAt ?? stamp,
      }
      await database.transfers.put(transfer)
      return transfer
    }),
  )
}
