import { db, type EverMeticalDatabase } from '../../data/db/database'
import { toLocalDate, type LocalDate } from '../dates'
import { StorageError, ValidationError } from '../errors'

/** Dependências dos serviços: base de dados, relógio e gerador de ids (substituíveis nos testes). */
export interface ServiceContext {
  database: EverMeticalDatabase
  now: () => Date
  createId: () => string
}

export const defaultContext: ServiceContext = {
  database: db,
  now: () => new Date(),
  createId: () => crypto.randomUUID(),
}

/** O dia de hoje no dispositivo (D22 §4: o domínio recebe "hoje" como parâmetro). */
export function todayOf(context: ServiceContext): LocalDate {
  return toLocalDate(context.now())
}

export function timestampOf(context: ServiceContext): string {
  return context.now().toISOString()
}

/** Erros de validação passam como estão; qualquer outra falha vira StorageError. */
export async function guardStorage<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error
    }
    throw new StorageError('Não foi possível guardar os dados neste dispositivo.', {
      cause: error,
    })
  }
}
