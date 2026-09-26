import { ValidationError } from '../errors'
import type { Category, CategoryGroup, CategoryType } from '../models/category'
import { defaultContext, guardStorage, timestampOf, type ServiceContext } from './context'
import { requireName } from './validation'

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
