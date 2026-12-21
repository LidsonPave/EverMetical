import { monthsBetween, type Month } from '../dates'
import type { Centavos } from '../money'
import type { Category } from '../models/category'
import type { CategoryMonthSummary } from './calculateBudget'

/** Estado de uma categoria num mês (D22 §6). A interface mostra-o sempre com cor, texto e ícone (D43). */
export type CategoryStatus = 'overspent' | 'underfunded' | 'funded' | 'empty'

export type CategoryTarget = Pick<
  Category,
  'targetType' | 'targetAmount' | 'targetMonth' | 'goalRealizedAt'
>

export interface CategoryState {
  status: CategoryStatus
  /** Quanto falta distribuir este mês para cumprir a meta (0 sem meta ou com a meta cumprida). */
  needed: Centavos
  /** Quanto se gastou a mais (0 se a categoria não estiver negativa). */
  overspent: Centavos
}

/**
 * Quanto a meta pede para este mês, antes de descontar o que já foi distribuído (D22 §6, DN6).
 * - `monthly`: o valor da meta, todos os meses.
 * - `by_date`: o que falta até à meta a partir do transitado (disponível no início do mês),
 *   dividido pelos meses que faltam, incluindo o actual, e arredondado ao metical para cima (D52).
 *   Depois do mês da meta, pede tudo o que falta.
 * Devolve `null` quando a categoria não tem uma meta completa.
 */
export function monthlyTargetAmount(
  target: CategoryTarget,
  summary: CategoryMonthSummary,
  month: Month,
): Centavos | null {
  const { targetType, targetAmount, targetMonth } = target
  if (target.goalRealizedAt) return null // objectivo já concluído: não pedir mais dinheiro
  if (targetAmount === undefined) {
    return null
  }
  if (targetType === 'monthly') {
    return targetAmount
  }
  if (targetType === 'by_date' && targetMonth !== undefined) {
    const remaining = Math.max(targetAmount - summary.carryover, 0)
    const monthsLeft = Math.max(monthsBetween(month, targetMonth) + 1, 1)
    // Arredonda ao metical para cima (D52): "167 MT" em vez de "166,67 MT". Nunca pede mais
    // do que falta; no último mês pede o valor exacto.
    return Math.min(Math.ceil(remaining / monthsLeft / 100) * 100, remaining)
  }
  return null
}

/**
 * Estado da categoria, por ordem de prioridade:
 * 1. `overspent` — disponível negativo ("Gastaste mais 200 MT");
 * 2. `underfunded` — a meta pede mais do que o distribuído no mês ("Faltam 300 MT para a meta");
 * 3. `empty` — sem meta e sem dinheiro disponível;
 * 4. `funded` — meta cumprida, ou dinheiro disponível sem meta ("Disponível").
 */
export function calculateCategoryState(
  target: CategoryTarget,
  summary: CategoryMonthSummary,
  month: Month,
): CategoryState {
  const goal = monthlyTargetAmount(target, summary, month)
  const needed = goal === null ? 0 : Math.max(goal - summary.assigned, 0)

  if (summary.available < 0) {
    return { status: 'overspent', needed, overspent: -summary.available }
  }
  if (needed > 0) {
    return { status: 'underfunded', needed, overspent: 0 }
  }
  if (summary.available === 0 && goal === null) {
    return { status: 'empty', needed: 0, overspent: 0 }
  }
  return { status: 'funded', needed: 0, overspent: 0 }
}

/** Acções de uma categoria no ecrã de Orçamentos. */
export type CategoryAction = 'cover' | 'give' | 'take'

/**
 * Só as acções possíveis no estado actual (D48):
 * - negativa → Cobrir + Dar;
 * - a 0 → Dar;
 * - com dinheiro → Dar + Tirar.
 */
export function categoryActions(available: Centavos): CategoryAction[] {
  if (available < 0) return ['cover', 'give']
  if (available === 0) return ['give']
  return ['give', 'take']
}

export interface TargetProgress {
  /** Quanto já está junto: disponível (meta até uma data) ou distribuído no mês (meta mensal). */
  saved: Centavos
  goal: Centavos
  /** De 0 a 1, para a barra de progresso. */
  ratio: number
  complete: boolean
}

/**
 * Progresso de uma meta, para a barra (D22 §6):
 * - até uma data: o disponível acumulado face ao valor total da meta;
 * - mensal: o distribuído este mês face ao valor mensal.
 * `null` sem meta completa.
 */
export function targetProgress(
  target: CategoryTarget,
  summary: CategoryMonthSummary,
): TargetProgress | null {
  const { targetType, targetAmount } = target
  if (targetAmount === undefined || targetAmount <= 0 || targetType === undefined) {
    return null
  }
  const saved = Math.max(targetType === 'by_date' ? summary.available : summary.assigned, 0)
  return {
    saved,
    goal: targetAmount,
    ratio: Math.min(saved / targetAmount, 1),
    complete: saved >= targetAmount,
  }
}
