import type { EverMeticalDatabase } from '../../data/db/database'
import { calculateBudgetMonth } from '../budget/calculateBudget'
import { monthOf, type LocalDate } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { Category, CategoryGroup } from '../models/category'
import type { Transaction } from '../models/transaction'
import type { XitiqueFrequency, XitiqueGroup } from '../models/xitique'
import { ROUNDS_PER_MONTH } from '../xitique/xitiqueSummary'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { requireDate, requireName, requirePositiveAmount } from './validation'

/** Grupo de sistema das quotas do Xitique (D22 §8, §10). */
export const XITIQUE_GROUP_NAME = 'Compromissos'

const MAX_MEMBERS = 60

export interface CreateXitiqueInput {
  name: string
  contributionAmount: Centavos
  frequency: XitiqueFrequency
  memberCount: number
  startDate: LocalDate
  /** A minha vez (1 = primeira volta); `null` = ainda não sei. */
  myTurn: number | null
}

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0
}

function requireTurn(turn: number | null, memberCount: number): number | null {
  if (turn === null) return null
  if (!Number.isInteger(turn) || turn < 1 || turn > memberCount) {
    throw new ValidationError(`A tua vez tem de ser entre a 1.ª e a ${memberCount}.ª volta.`)
  }
  return turn
}

async function ensureCommitmentsGroup(
  database: EverMeticalDatabase,
  context: ServiceContext,
  stamp: string,
): Promise<CategoryGroup> {
  const groups = await database.categoryGroups.toArray()
  const existing = groups.find(
    (group) => group.status === 'active' && sameName(group.name, XITIQUE_GROUP_NAME),
  )
  if (existing) return existing
  const group: CategoryGroup = {
    id: context.createId(),
    name: XITIQUE_GROUP_NAME,
    icon: 'users',
    sortOrder: groups.length,
    isSystem: true,
    status: 'active',
    createdAt: stamp,
    updatedAt: stamp,
  }
  await database.categoryGroups.add(group)
  return group
}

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

/**
 * Cria um grupo de Xitique (D24): a categoria "Xitique: <nome>" no grupo Compromissos, com meta
 * mensal = quota × voltas por mês (D24-d). Criar o grupo não mexe em dinheiro.
 */
export async function createXitique(
  input: CreateXitiqueInput,
  context: ServiceContext = defaultContext,
): Promise<XitiqueGroup> {
  const name = requireName(input.name, 'O nome do grupo')
  const contributionAmount = requirePositiveAmount(input.contributionAmount)
  const startDate = requireDate(input.startDate)
  if (
    !Number.isInteger(input.memberCount) ||
    input.memberCount < 2 ||
    input.memberCount > MAX_MEMBERS
  ) {
    throw new ValidationError(`O grupo tem de ter entre 2 e ${MAX_MEMBERS} pessoas.`)
  }
  const myTurn = requireTurn(input.myTurn, input.memberCount)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.categoryGroups, database.categories, database.xitiqueGroups],
      async () => {
        const commitments = await ensureCommitmentsGroup(database, context, stamp)
        const category: Category = {
          id: context.createId(),
          groupId: commitments.id,
          name: await uniqueCategoryName(database, `Xitique: ${name}`),
          type: 'expense',
          icon: '',
          status: 'active',
          isSystem: true,
          sortOrder: await database.categories.count(),
          targetType: 'monthly',
          targetAmount: contributionAmount * ROUNDS_PER_MONTH[input.frequency],
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.categories.add(category)
        const group: XitiqueGroup = {
          id: context.createId(),
          name,
          contributionAmount,
          frequency: input.frequency,
          memberCount: input.memberCount,
          startDate,
          myTurn,
          categoryId: category.id,
          status: 'active',
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.xitiqueGroups.add(group)
        return group
      },
    ),
  )
}

async function requireActiveGroup(
  database: EverMeticalDatabase,
  id: string,
): Promise<XitiqueGroup> {
  const group = await database.xitiqueGroups.get(id)
  if (!group || group.status !== 'active') {
    throw new ValidationError('Este grupo de Xitique já não existe.')
  }
  return group
}

async function linkedTransactions(database: EverMeticalDatabase, groupId: string) {
  return (await database.transactions.toArray()).filter(
    (transaction) =>
      transaction.source?.module === 'xitique' && transaction.source.refId === groupId,
  )
}

async function requireActiveAccount(database: EverMeticalDatabase, accountId: string) {
  const account = await database.accounts.get(accountId)
  if (!account || account.status !== 'active') {
    throw new ValidationError('Escolhe uma conta.')
  }
}

export interface PayContributionInput {
  round: number
  accountId: string
  date: LocalDate
}

/** "Paguei" a quota de uma volta (D22 §8): despesa na categoria do grupo, ligada à volta. */
export async function payContribution(
  groupId: string,
  input: PayContributionInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  const date = requireDate(input.date)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.accounts, database.categories, database.transactions, database.xitiqueGroups],
      async () => {
        const group = await requireActiveGroup(database, groupId)
        if (!Number.isInteger(input.round) || input.round < 1 || input.round > group.memberCount) {
          throw new ValidationError('Esta volta não existe.')
        }
        await requireActiveAccount(database, input.accountId)
        const linked = await linkedTransactions(database, group.id)
        if (
          linked.some(
            (transaction) =>
              transaction.type === 'expense' && transaction.source?.round === input.round,
          )
        ) {
          throw new ValidationError(`A quota da ${input.round}.ª volta já está paga.`)
        }
        const transaction: Transaction = {
          id: context.createId(),
          type: 'expense',
          amount: -group.contributionAmount,
          accountId: input.accountId,
          categoryId: group.categoryId,
          date,
          note: `Quota da ${input.round}.ª volta`,
          source: { module: 'xitique', refId: group.id, round: input.round },
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.transactions.add(transaction)
        return transaction
      },
    ),
  )
}

export interface ReceivePayoutInput {
  accountId: string
  /** Por defeito quota × pessoas; pode ser corrigido se no grupo for diferente (D24-a). */
  amount: Centavos
  date: LocalDate
}

/**
 * "Recebi" na minha vez (DN10): `xitique_payout` — entra na conta e no Por distribuir e não é
 * receita nos indicadores.
 */
export async function receivePayout(
  groupId: string,
  input: ReceivePayoutInput,
  context: ServiceContext = defaultContext,
): Promise<Transaction> {
  const amount = requirePositiveAmount(input.amount)
  const date = requireDate(input.date)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.accounts, database.transactions, database.xitiqueGroups],
      async () => {
        const group = await requireActiveGroup(database, groupId)
        if (group.myTurn === null) {
          throw new ValidationError('Primeiro diz qual é a tua vez.')
        }
        await requireActiveAccount(database, input.accountId)
        const linked = await linkedTransactions(database, group.id)
        if (linked.some((transaction) => transaction.type === 'xitique_payout')) {
          throw new ValidationError('Já registaste que recebeste neste grupo.')
        }
        const transaction: Transaction = {
          id: context.createId(),
          type: 'xitique_payout',
          amount,
          accountId: input.accountId,
          categoryId: null,
          date,
          note: `Xitique: ${group.name}`,
          source: { module: 'xitique', refId: group.id, round: group.myTurn },
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.transactions.add(transaction)
        return transaction
      },
    ),
  )
}

/** Diz (ou muda) qual é a minha vez, enquanto ainda não recebi. */
export async function setMyTurn(
  groupId: string,
  turn: number | null,
  context: ServiceContext = defaultContext,
): Promise<XitiqueGroup> {
  const { database } = context
  return guardStorage(() =>
    database.transaction('rw', [database.transactions, database.xitiqueGroups], async () => {
      const group = await requireActiveGroup(database, groupId)
      const myTurn = requireTurn(turn, group.memberCount)
      const linked = await linkedTransactions(database, group.id)
      if (linked.some((transaction) => transaction.type === 'xitique_payout')) {
        throw new ValidationError('Já recebeste neste grupo: a tua vez não pode mudar.')
      }
      const updated: XitiqueGroup = { ...group, myTurn, updatedAt: timestampOf(context) }
      await database.xitiqueGroups.put(updated)
      return updated
    }),
  )
}

/**
 * Apaga um grupo criado por engano: só sem quotas nem recebimento e sem dinheiro distribuído
 * na categoria. Com movimentos, arquiva-se (D24-f).
 */
export async function deleteXitique(
  groupId: string,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const { database } = context
  await guardStorage(() =>
    database.transaction(
      'rw',
      [
        database.categories,
        database.transactions,
        database.monthlyAssignments,
        database.xitiqueGroups,
      ],
      async () => {
        const group = await database.xitiqueGroups.get(groupId)
        if (!group) throw new ValidationError('Este grupo de Xitique já não existe.')
        if ((await linkedTransactions(database, group.id)).length > 0) {
          throw new ValidationError(
            'Este grupo já tem quotas registadas. Em vez de apagar, arquiva-o: o histórico fica.',
          )
        }
        const assigned = await database.monthlyAssignments
          .filter((item) => item.categoryId === group.categoryId && item.amount !== 0)
          .count()
        if (assigned > 0) {
          throw new ValidationError(
            'A categoria deste grupo tem dinheiro distribuído. Tira-o primeiro nos Orçamentos.',
          )
        }
        await database.categories.delete(group.categoryId)
        await database.xitiqueGroups.delete(group.id)
      },
    ),
  )
}

/** Arquiva um grupo (D24-f); a categoria também, quando está a 0 MT. */
export async function archiveXitique(
  groupId: string,
  context: ServiceContext = defaultContext,
): Promise<XitiqueGroup> {
  const { database } = context
  const stamp = timestampOf(context)
  const today = todayOf(context)
  return guardStorage(() =>
    database.transaction(
      'rw',
      [
        database.categories,
        database.transactions,
        database.monthlyAssignments,
        database.xitiqueGroups,
      ],
      async () => {
        const group = await requireActiveGroup(database, groupId)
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
          budget.categories.find((item) => item.categoryId === group.categoryId)?.available ?? 0
        const category = await database.categories.get(group.categoryId)
        if (category && category.status === 'active' && available === 0) {
          await database.categories.put({ ...category, status: 'archived', updatedAt: stamp })
        }
        const archived: XitiqueGroup = { ...group, status: 'archived', updatedAt: stamp }
        await database.xitiqueGroups.put(archived)
        return archived
      },
    ),
  )
}
