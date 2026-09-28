import type { EverMeticalDatabase } from '../../data/db/database'
import {
  calculateBudgetMonth,
  type BudgetMonth,
  type BudgetSnapshot,
} from '../budget/calculateBudget'
import type { Month } from '../dates'
import { ValidationError } from '../errors'
import { formatMoney, type Centavos } from '../money'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { requireAmount, requireMonth, requirePositiveAmount } from './validation'

async function requireExpenseCategory(database: EverMeticalDatabase, categoryId: string) {
  const category = await database.categories.get(categoryId)
  if (!category || category.status !== 'active' || category.type !== 'expense') {
    throw new ValidationError('Escolhe uma categoria de gasto.')
  }
  return category
}

/** Soma `delta` ao distribuído de uma categoria num mês (cria a linha se não existir). */
async function adjustAssigned(
  context: ServiceContext,
  categoryId: string,
  month: Month,
  delta: Centavos,
): Promise<MonthlyAssignment> {
  const { database } = context
  const stamp = timestampOf(context)
  const existing = await database.monthlyAssignments
    .where('[categoryId+month]')
    .equals([categoryId, month])
    .first()

  const assignment: MonthlyAssignment = existing
    ? { ...existing, amount: existing.amount + delta, updatedAt: stamp }
    : {
        id: context.createId(),
        categoryId,
        month,
        amount: delta,
        createdAt: stamp,
        updatedAt: stamp,
      }
  await database.monthlyAssignments.put(assignment)
  return assignment
}

export interface SetAssignedInput {
  categoryId: string
  month: Month
  /** Novo valor distribuído no mês (centavos; pode ser negativo para retirar — DN8). */
  amount: Centavos
}

/** Define quanto está distribuído numa categoria num mês (RO-04). */
export async function setAssigned(
  input: SetAssignedInput,
  context: ServiceContext = defaultContext,
): Promise<MonthlyAssignment> {
  const month = requireMonth(input.month)
  const amount = requireAmount(input.amount)
  const { database } = context

  return guardStorage(() =>
    database.transaction('rw', [database.categories, database.monthlyAssignments], async () => {
      await requireExpenseCategory(database, input.categoryId)
      const current = await database.monthlyAssignments
        .where('[categoryId+month]')
        .equals([input.categoryId, month])
        .first()
      return adjustAssigned(context, input.categoryId, month, amount - (current?.amount ?? 0))
    }),
  )
}

export interface MoveMoneyInput {
  fromCategoryId: string
  toCategoryId: string
  month: Month
  /** Valor positivo a mover, em centavos. */
  amount: Centavos
}

/**
 * Move dinheiro entre categorias no mesmo mês — é também a forma de cobrir uma categoria que
 * ultrapassou o disponível (RO-05). O total distribuído não muda.
 */
export async function moveMoney(
  input: MoveMoneyInput,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const month = requireMonth(input.month)
  const amount = requirePositiveAmount(input.amount)
  if (input.fromCategoryId === input.toCategoryId) {
    throw new ValidationError('Escolhe duas categorias diferentes.')
  }
  const { database } = context

  await guardStorage(() =>
    database.transaction('rw', [database.categories, database.monthlyAssignments], async () => {
      await requireExpenseCategory(database, input.fromCategoryId)
      await requireExpenseCategory(database, input.toCategoryId)
      await adjustAssigned(context, input.fromCategoryId, month, -amount)
      await adjustAssigned(context, input.toCategoryId, month, amount)
    }),
  )
}

/** Lê tudo o que o cálculo do orçamento precisa, numa leitura consistente. */
export async function loadBudgetSnapshot(
  context: ServiceContext = defaultContext,
): Promise<BudgetSnapshot> {
  const { database } = context
  return guardStorage(() =>
    database.transaction(
      'r',
      [database.transactions, database.transfers, database.monthlyAssignments],
      async () => ({
        today: todayOf(context),
        transactions: await database.transactions.toArray(),
        transfers: await database.transfers.toArray(),
        assignments: await database.monthlyAssignments.toArray(),
      }),
    ),
  )
}

export async function getBudgetMonth(
  month: Month,
  context: ServiceContext = defaultContext,
): Promise<BudgetMonth> {
  return calculateBudgetMonth(await loadBudgetSnapshot(context), requireMonth(month))
}

export interface ChangeAssignedInput {
  categoryId: string
  month: Month
  /** Positivo: dar dinheiro à categoria (sai do Por distribuir). Negativo: tirar (volta para lá). */
  amount: Centavos
}

/** Dar ou tirar dinheiro de uma categoria no mês, a partir do Por distribuir (RO-04). */
export async function changeAssigned(
  input: ChangeAssignedInput,
  context: ServiceContext = defaultContext,
): Promise<MonthlyAssignment> {
  const month = requireMonth(input.month)
  const amount = requireAmount(input.amount)
  if (amount === 0) {
    throw new ValidationError('O valor tem de ser maior do que zero.')
  }
  const { database } = context

  return guardStorage(() =>
    database.transaction('rw', [database.categories, database.monthlyAssignments], async () => {
      await requireExpenseCategory(database, input.categoryId)
      return adjustAssigned(context, input.categoryId, month, amount)
    }),
  )
}

export interface DistributionEntry {
  categoryId: string
  /** Valor positivo a dar à categoria, em centavos. */
  amount: Centavos
}

/**
 * Grava uma distribuição inteira de uma só vez (distribuição guiada — DE1): ou tudo, ou nada.
 * Recalcula o Por distribuir dentro da transacção e recusa se o total passar do que existe (D51).
 */
export async function applyDistribution(
  input: { month: Month; entries: readonly DistributionEntry[] },
  context: ServiceContext = defaultContext,
): Promise<void> {
  const month = requireMonth(input.month)
  const entries = input.entries.filter((entry) => entry.amount !== 0)
  if (entries.length === 0) {
    throw new ValidationError('Não há nada para distribuir.')
  }
  for (const entry of entries) requirePositiveAmount(entry.amount)
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0)
  const { database } = context

  await guardStorage(() =>
    database.transaction(
      'rw',
      [database.categories, database.monthlyAssignments, database.transactions, database.transfers],
      async () => {
        const budget = calculateBudgetMonth(
          {
            today: todayOf(context),
            transactions: await database.transactions.toArray(),
            transfers: await database.transfers.toArray(),
            assignments: await database.monthlyAssignments.toArray(),
          },
          month,
        )
        if (total > budget.readyToAssign) {
          throw new ValidationError(
            `Só tens ${formatMoney(Math.max(budget.readyToAssign, 0))} por distribuir.`,
          )
        }
        for (const entry of entries) {
          await requireExpenseCategory(database, entry.categoryId)
          await adjustAssigned(context, entry.categoryId, month, entry.amount)
        }
      },
    ),
  )
}
