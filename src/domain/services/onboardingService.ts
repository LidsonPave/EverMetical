import { monthOf } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { Account, AccountType } from '../models/account'
import type { Category, CategoryGroup } from '../models/category'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import { createDefaultSettings, APP_SETTINGS_ID, type AppSettings } from '../models/settings'
import type { Transaction } from '../models/transaction'
import { SUGGESTED_GROUPS } from '../onboarding/catalog'
import type { OnboardingAnswers } from '../onboarding/suggestions'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { requireAmount, requireName } from './validation'

export interface OnboardingAccountInput {
  name: string
  type: AccountType
  /** Quanto dinheiro existe agora nesta conta (centavos, ≥ 0). */
  openingBalance: Centavos
}

export interface OnboardingCategoryInput {
  /** Um dos grupos sugeridos (D22 §10). */
  groupName: string
  name: string
}

export interface OnboardingAssignmentInput {
  categoryName: string
  amount: Centavos
}

export interface CompleteOnboardingInput {
  displayName?: string
  accounts: readonly OnboardingAccountInput[]
  categories: readonly OnboardingCategoryInput[]
  /** Primeira distribuição, no mês actual. Valores a zero são ignorados. */
  assignments: readonly OnboardingAssignmentInput[]
  answers?: OnboardingAnswers
}

export interface OnboardingResult {
  accounts: Account[]
  groups: CategoryGroup[]
  categories: Category[]
}

function validate(input: CompleteOnboardingInput) {
  if (input.accounts.length === 0) {
    throw new ValidationError('Indica pelo menos uma conta.')
  }
  const accounts = input.accounts.map((account) => {
    const openingBalance = requireAmount(account.openingBalance)
    if (openingBalance < 0) {
      throw new ValidationError('O valor não pode ser negativo.')
    }
    return { ...account, name: requireName(account.name, 'O nome da conta'), openingBalance }
  })

  if (input.categories.length === 0) {
    throw new ValidationError('Escolhe pelo menos uma categoria.')
  }
  const groupNames = SUGGESTED_GROUPS.map((group) => group.name)
  const seen = new Set<string>()
  const categories = input.categories.map((category) => {
    const name = requireName(category.name, 'O nome da categoria')
    if (!groupNames.includes(category.groupName)) {
      throw new ValidationError('Escolhe um grupo para a categoria.')
    }
    if (seen.has(name.toLocaleLowerCase('pt'))) {
      throw new ValidationError(`A categoria "${name}" aparece mais do que uma vez.`)
    }
    seen.add(name.toLocaleLowerCase('pt'))
    return { groupName: category.groupName, name }
  })

  const assignments = input.assignments
    .map((assignment) => ({ ...assignment, amount: requireAmount(assignment.amount) }))
    .filter((assignment) => assignment.amount !== 0)
  for (const assignment of assignments) {
    if (assignment.amount < 0) {
      throw new ValidationError('O valor não pode ser negativo.')
    }
    if (!categories.some((category) => category.name === assignment.categoryName)) {
      throw new ValidationError('Só podes distribuir para as categorias escolhidas.')
    }
  }

  const displayName = input.displayName?.trim()
  return { accounts, categories, assignments, displayName: displayName || undefined }
}

/**
 * Conclui o primeiro acesso numa única transacção (D47 §7): contas e saldos iniciais,
 * os quatro grupos sugeridos, as categorias escolhidas, a primeira distribuição,
 * as respostas de "Ajuda-me a escolher" e `onboardingCompleted`.
 * Se algo falhar, nada fica gravado.
 */
export async function completeOnboarding(
  input: CompleteOnboardingInput,
  context: ServiceContext = defaultContext,
): Promise<OnboardingResult> {
  const valid = validate(input)
  const { database } = context
  const stamp = timestampOf(context)
  const today = todayOf(context)
  const month = monthOf(today)
  const tables = [
    database.settings,
    database.accounts,
    database.transactions,
    database.categoryGroups,
    database.categories,
    database.monthlyAssignments,
  ]

  return guardStorage(() =>
    database.transaction('rw', tables, async () => {
      const current = (await database.settings.get(APP_SETTINGS_ID)) ?? createDefaultSettings()
      if (current.onboardingCompleted) {
        throw new ValidationError('O primeiro acesso já foi concluído.')
      }

      const accounts: Account[] = valid.accounts.map((account, index) => ({
        id: context.createId(),
        name: account.name,
        type: account.type,
        status: 'active',
        sortOrder: index,
        createdAt: stamp,
        updatedAt: stamp,
      }))
      const openingBalances: Transaction[] = valid.accounts.flatMap((account, index) =>
        account.openingBalance === 0
          ? []
          : [
              {
                id: context.createId(),
                type: 'opening_balance',
                amount: account.openingBalance,
                accountId: accounts[index]?.id ?? '',
                categoryId: null,
                date: today,
                createdAt: stamp,
                updatedAt: stamp,
              },
            ],
      )

      const groups: CategoryGroup[] = SUGGESTED_GROUPS.map((group, index) => ({
        id: context.createId(),
        name: group.name,
        icon: group.icon,
        sortOrder: index,
        isSystem: false,
        status: 'active',
        createdAt: stamp,
        updatedAt: stamp,
      }))
      const groupIdByName = new Map(groups.map((group) => [group.name, group.id]))

      const categories: Category[] = valid.categories.map((category, index) => ({
        id: context.createId(),
        groupId: groupIdByName.get(category.groupName) ?? null,
        name: category.name,
        type: 'expense',
        icon: '',
        status: 'active',
        isSystem: false,
        sortOrder: index,
        createdAt: stamp,
        updatedAt: stamp,
      }))
      const categoryIdByName = new Map(categories.map((category) => [category.name, category.id]))

      const assignments: MonthlyAssignment[] = valid.assignments.map((assignment) => ({
        id: context.createId(),
        categoryId: categoryIdByName.get(assignment.categoryName) ?? '',
        month,
        amount: assignment.amount,
        createdAt: stamp,
        updatedAt: stamp,
      }))

      const settings: AppSettings = {
        ...current,
        onboardingCompleted: true,
        ...(valid.displayName ? { displayName: valid.displayName } : {}),
        ...(input.answers ? { onboardingAnswers: input.answers } : {}),
      }

      await database.accounts.bulkAdd(accounts)
      await database.transactions.bulkAdd(openingBalances)
      await database.categoryGroups.bulkAdd(groups)
      await database.categories.bulkAdd(categories)
      await database.monthlyAssignments.bulkAdd(assignments)
      await database.settings.put(settings)

      return { accounts, groups, categories }
    }),
  )
}
