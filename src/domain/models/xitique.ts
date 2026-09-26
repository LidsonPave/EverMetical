import type { LocalDate } from '../dates'
import type { Centavos } from '../money'

export type XitiqueFrequency = 'weekly' | 'biweekly' | 'monthly'

/** `active` = a decorrer; `archived` = escondido (o histórico fica). "Terminado" é calculado. */
export type XitiqueStatus = 'active' | 'archived'

/**
 * Grupo de Xitique (D24). As voltas são calculadas a partir da data da primeira volta e da
 * frequência; as quotas pagas e o recebimento são movimentos com
 * `source = { module: 'xitique', refId: id, round }` (D22 §8).
 */
export interface XitiqueGroup {
  id: string
  name: string
  /** Quota por volta, em centavos. */
  contributionAmount: Centavos
  frequency: XitiqueFrequency
  /** Número de pessoas = número de voltas. */
  memberCount: number
  /** Data da primeira volta. */
  startDate: LocalDate
  /** A minha vez (1 = primeira volta); `null` = ainda não sei. */
  myTurn: number | null
  /** Categoria "Xitique: <nome>" no grupo de sistema Compromissos (D24-d). */
  categoryId: string
  status: XitiqueStatus
  note?: string
  createdAt: string
  updatedAt: string
}
