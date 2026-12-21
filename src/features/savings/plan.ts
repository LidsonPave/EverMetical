import { ValidationError } from '../../domain/errors'
import { formatMoney, parseMoneyInput, type Centavos } from '../../domain/money'
import type { ChallengeMode } from '../../domain/models/savings'
import { fixedAmounts, progressiveAmounts } from '../../domain/savings/generateCells'
import type { ChallengePlan } from '../../domain/services/savingsService'
import { newRow, parseRows, type CellRow } from './rows'

export interface PlanDraft {
  targetText: string
  mode: ChallengeMode
  fixedText: string
  rows: CellRow[]
}

export function emptyPlanDraft(): PlanDraft {
  return { targetText: '', mode: 'progressive', fixedText: '', rows: [newRow()] }
}

export const MODE_LABELS: Record<ChallengeMode, { chip: string; help: string }> = {
  progressive: {
    chip: 'Progressivo',
    help: 'Quadrados de 1 MT, 2 MT, 3 MT… até chegar à meta.',
  },
  custom: { chip: 'À escolha', help: 'Tu defines o valor de cada quadrado.' },
  fixed: { chip: 'Valor fixo', help: 'Todos os quadrados com o mesmo valor.' },
}

export type PlanResult =
  | { ok: true; plan: ChallengePlan; amounts: Centavos[] }
  | { ok: false; message: string | null }

/** Transforma o que está escrito num plano, com os quadrados que daria. Não grava nada. */
export function readPlan(draft: PlanDraft): PlanResult {
  const target = draft.targetText.trim() === '' ? null : parseMoneyInput(draft.targetText)
  if (target === null || target <= 0) return { ok: false, message: null }
  try {
    if (draft.mode === 'progressive') {
      return {
        ok: true,
        plan: { targetAmount: target, mode: 'progressive' },
        amounts: progressiveAmounts(target),
      }
    }
    if (draft.mode === 'fixed') {
      const fixed = draft.fixedText.trim() === '' ? null : parseMoneyInput(draft.fixedText)
      if (fixed === null || fixed <= 0) return { ok: false, message: null }
      return {
        ok: true,
        plan: { targetAmount: target, mode: 'fixed', fixedAmount: fixed },
        amounts: fixedAmounts(target, fixed),
      }
    }
    const values = parseRows(draft.rows)
    if (values === null) return { ok: false, message: null }
    const total = values.reduce((sum, value) => sum + value, 0)
    if (total > target) {
      return {
        ok: false,
        message: `Os quadrados somam ${formatMoney(total)}, mais do que a meta.`,
      }
    }
    return {
      ok: true,
      plan: { targetAmount: target, mode: 'custom', customAmounts: values },
      amounts: values,
    }
  } catch (caught) {
    if (caught instanceof ValidationError) return { ok: false, message: caught.message }
    throw caught
  }
}

export function describePlan(draft: PlanDraft, amounts: readonly Centavos[]): string {
  const first = amounts[0] ?? 0
  const last = amounts.at(-1) ?? 0
  if (draft.mode === 'progressive') {
    return `${amounts.length} quadrados, de ${formatMoney(first)} até ${formatMoney(last)}.`
  }
  if (draft.mode === 'fixed') {
    return last === first
      ? `${amounts.length} quadrados de ${formatMoney(first)}.`
      : `${amounts.length} quadrados: ${amounts.length - 1} de ${formatMoney(first)} e o último de ${formatMoney(last)}.`
  }
  return `${amounts.length} ${amounts.length === 1 ? 'quadrado' : 'quadrados'}.`
}
