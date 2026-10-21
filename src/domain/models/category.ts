import type { Month } from '../dates'
import type { Centavos } from '../money'
import type { RecordStatus } from './account'

export interface CategoryGroup {
  id: string
  name: string
  icon: string
  sortOrder: number
  isSystem: boolean
  status: RecordStatus
  createdAt: string
  updatedAt: string
}

/** `expense` = envelope (recebe distribuições); `income` = origem da receita, só para relatórios. */
export type CategoryType = 'expense' | 'income'
export type TargetType = 'monthly' | 'by_date'

export interface Category {
  id: string
  /** Obrigatório em `expense`; `null` em `income`. */
  groupId: string | null
  name: string
  type: CategoryType
  icon: string
  status: RecordStatus
  isSystem: boolean
  sortOrder: number
  targetType?: TargetType
  targetAmount?: Centavos
  /** Só para metas `by_date`. */
  targetMonth?: Month
  /** Objectivo de poupança concretizado pelo utilizador; não movimenta dinheiro. */
  goalRealizedAt?: string
  createdAt: string
  updatedAt: string
}
