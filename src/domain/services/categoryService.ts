import type { EverMeticalDatabase } from '../../data/db/database'
import { calculateBudgetMonth } from '../budget/calculateBudget'
import { isMonth, monthOf, type Month } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { Category, CategoryGroup, CategoryType } from '../models/category'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { requireName, requirePositiveAmount } from './validation'

/** "Alimentação" e "alimentacao" são o mesmo nome. */
function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0
}

async function requireUniqueName(
  database: EverMeticalDatabase,
  name: string,
  type: CategoryType,
  ignoreId?: string,
): Promise<void> {
  const others = await database.categories.where('type').equals(type).toArray()
  const clash = others.find(
    (other) => other.id !== ignoreId && other.status === 'active' && sameName(other.name, name),
  )
  if (clash) {
    throw new ValidationError(`Já tens uma categoria chamada "${clash.name}".`)
  }
}

export interface CreateCategoryGroupInput {
  name: string
  icon: string
}

export async function createCategoryGroup(
  input: CreateCategoryGroupInput,
  context: ServiceContext = defaultContext,
): Promise<CategoryGroup> {
  const name = requireName(input.name, 'O nome do grupo')
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', database.categoryGroups, async () => {
      const group: CategoryGroup = {
        id: context.createId(),
        name,
        icon: input.icon,
        sortOrder: await database.categoryGroups.count(),
        isSystem: false,
        status: 'active',
        createdAt: stamp,
        updatedAt: stamp,
      }
      await database.categoryGroups.add(group)
      return group
    }),
  )
}

export interface CreateCategoryInput {
  /** Obrigatório em categorias de gasto; `null` em origens de receita (D22 §7). */
  groupId: string | null
  name: string
  icon: string
  type: CategoryType
}

export async function createCategory(
  input: CreateCategoryInput,
  context: ServiceContext = defaultContext,
): Promise<Category> {
  const name = requireName(input.name, 'O nome da categoria')
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.categoryGroups, database.categories], async () => {
      if (input.type === 'expense') {
        const group =
          input.groupId === null ? undefined : await database.categoryGroups.get(input.groupId)
        if (!group || group.status !== 'active') {
          throw new ValidationError('Escolhe um grupo para a categoria.')
        }
      } else if (input.groupId !== null) {
        throw new ValidationError('As origens de receita não pertencem a um grupo.')
      }
      await requireUniqueName(database, name, input.type)

      const category: Category = {
        id: context.createId(),
        groupId: input.groupId,
        name,
        type: input.type,
        icon: input.icon,
        status: 'active',
        isSystem: false,
        sortOrder: await database.categories.count(),
        createdAt: stamp,
        updatedAt: stamp,
      }
      await database.categories.add(category)
      return category
    }),
  )
}

async function requireActiveCategory(database: EverMeticalDatabase, id: string): Promise<Category> {
  const category = await database.categories.get(id)
  if (!category || category.status !== 'active') {
    throw new ValidationError('Esta categoria já não existe.')
  }
  return category
}

/** Muda o nome de uma categoria. O histórico passa a mostrar o nome novo. */
export async function renameCategory(
  id: string,
  newName: string,
  context: ServiceContext = defaultContext,
): Promise<Category> {
  const name = requireName(newName, 'O nome da categoria')
  const { database } = context
  return guardStorage(() =>
    database.transaction('rw', database.categories, async () => {
      const category = await requireActiveCategory(database, id)
      await requireUniqueName(database, name, category.type, category.id)
      const renamed: Category = { ...category, name, updatedAt: timestampOf(context) }
      await database.categories.put(renamed)
      return renamed
    }),
  )
}

/** Ícone visual: não interfere com nenhuma regra de orçamento ou lançamento. */
export async function setCategoryIcon(
  id: string,
  icon: string,
  context: ServiceContext = defaultContext,
): Promise<Category> {
  const { database } = context
  return guardStorage(() =>
    database.transaction('rw', database.categories, async () => {
      const category = await requireActiveCategory(database, id)
      const updated = { ...category, icon, updatedAt: timestampOf(context) }
      await database.categories.put(updated)
      return updated
    }),
  )
}

/**
 * Arquiva uma categoria de gasto: deixa de aparecer nos Orçamentos e no registo, e o histórico
 * mantém-se. Só é possível sem dinheiro disponível nem distribuições em meses futuros, para que
 * nenhum metical fique escondido.
 */
export async function archiveCategory(
  id: string,
  context: ServiceContext = defaultContext,
): Promise<Category> {
  const { database } = context
  const today = todayOf(context)
  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.categories, database.transactions, database.monthlyAssignments],
      async () => {
        const category = await requireActiveCategory(database, id)
        const assignments = await database.monthlyAssignments.toArray()
        const budget = calculateBudgetMonth(
          {
            today,
            transactions: await database.transactions.toArray(),
            transfers: [],
            assignments,
          },
          monthOf(today),
        )
        const available =
          budget.categories.find((summary) => summary.categoryId === id)?.available ?? 0
        const future = assignments.some(
          (item) => item.categoryId === id && item.month > monthOf(today) && item.amount !== 0,
        )
        if (available !== 0 || future) {
          throw new ValidationError(
            'Esta categoria ainda tem dinheiro. Tira-o ou cobre o valor em falta antes de arquivar.',
          )
        }
        const archived: Category = {
          ...category,
          status: 'archived',
          updatedAt: timestampOf(context),
        }
        await database.categories.put(archived)
        return archived
      },
    ),
  )
}

/** Meta de uma categoria (D22 §6, DN6): por mês, ou juntar um valor até um mês. */
export type CategoryTargetInput =
  | { type: 'monthly'; amount: Centavos }
  | { type: 'by_date'; amount: Centavos; month: Month }

/** Define, muda ou remove (`null`) a meta de uma categoria de gasto. */
export async function setCategoryTarget(
  id: string,
  target: CategoryTargetInput | null,
  context: ServiceContext = defaultContext,
): Promise<Category> {
  const { database } = context
  const currentMonth = monthOf(todayOf(context))
  if (target) {
    requirePositiveAmount(target.amount)
    if (target.type === 'by_date' && (!isMonth(target.month) || target.month < currentMonth)) {
      throw new ValidationError('Escolhe este mês ou um mês a seguir.')
    }
  }
  return guardStorage(() =>
    database.transaction('rw', database.categories, async () => {
      const category = await requireActiveCategory(database, id)
      if (category.type !== 'expense') {
        throw new ValidationError('Só as categorias de gasto têm metas.')
      }
      const updated: Category = { ...category, updatedAt: timestampOf(context) }
      delete updated.targetType
      delete updated.targetAmount
      delete updated.targetMonth
      delete updated.goalRealizedAt
      if (target) {
        updated.targetType = target.type
        updated.targetAmount = target.amount
        if (target.type === 'by_date') updated.targetMonth = target.month
      }
      await database.categories.put(updated)
      return updated
    }),
  )
}

export interface CreateGroupWithCategoryInput {
  groupName: string
  categoryName: string
  icon?: string
}

/**
 * Cria um grupo novo já com a primeira categoria (ex.: "Poupança" → "Viagem"), numa só
 * transacção — nunca fica um grupo vazio.
 */
export async function createGroupWithCategory(
  input: CreateGroupWithCategoryInput,
  context: ServiceContext = defaultContext,
): Promise<{ group: CategoryGroup; category: Category }> {
  const groupName = requireName(input.groupName, 'O nome do grupo')
  const categoryName = requireName(input.categoryName, 'O nome da categoria')
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.categoryGroups, database.categories], async () => {
      const groups = await database.categoryGroups.toArray()
      const clash = groups.find(
        (other) => other.status === 'active' && sameName(other.name, groupName),
      )
      if (clash) {
        throw new ValidationError(
          `Já tens um grupo chamado "${clash.name}". Usa "Nova categoria em ${clash.name}".`,
        )
      }
      await requireUniqueName(database, categoryName, 'expense')
      const group: CategoryGroup = {
        id: context.createId(),
        name: groupName,
        icon: '',
        sortOrder: groups.length,
        isSystem: false,
        status: 'active',
        createdAt: stamp,
        updatedAt: stamp,
      }
      const category: Category = {
        id: context.createId(),
        groupId: group.id,
        name: categoryName,
        type: 'expense',
        icon: input.icon ?? '',
        status: 'active',
        isSystem: false,
        sortOrder: await database.categories.count(),
        createdAt: stamp,
        updatedAt: stamp,
      }
      await database.categoryGroups.add(group)
      await database.categories.add(category)
      return { group, category }
    }),
  )
}

/**
 * Confirma a realização de um objectivo de poupança, preservando o histórico.
 * Apenas metas de poupança efectivamente atingidas podem ser realizadas.
 * Não cria qualquer movimento financeiro nem retira dinheiro do envelope.
 */
export async function setGoalRealized(
  id: string,
  realized: boolean,
  context: ServiceContext = defaultContext,
): Promise<Category> {
  const { database } = context
  return guardStorage(() =>
    database.transaction(
      'rw',
      [database.categories, database.transactions, database.monthlyAssignments],
      async () => {
        const category = await requireActiveCategory(database, id)
        if (
          category.type !== 'expense' ||
          category.targetType !== 'by_date' ||
          !category.targetAmount
        ) {
          throw new ValidationError('Só podes concluir objectivos de poupança.')
        }
        if (realized && !category.goalRealizedAt) {
          const budget = calculateBudgetMonth(
            {
              today: todayOf(context),
              transactions: await database.transactions.toArray(),
              transfers: [],
              assignments: await database.monthlyAssignments.toArray(),
            },
            monthOf(todayOf(context)),
          )
          const saved =
            budget.categories.find((summary) => summary.categoryId === id)?.available ?? 0
          if (saved < category.targetAmount) {
            throw new ValidationError('Primeiro junta o valor definido na meta.')
          }
        }
        const updated: Category = { ...category, updatedAt: timestampOf(context) }
        if (realized) updated.goalRealizedAt ??= timestampOf(context)
        else delete updated.goalRealizedAt
        await database.categories.put(updated)
        return updated
      },
    ),
  )
}
