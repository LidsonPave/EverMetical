import { addDays, addMonthsToDate, daysBetween, isFutureDate, type LocalDate } from '../dates'
import type { Centavos } from '../money'
import type { Transaction } from '../models/transaction'
import type { XitiqueFrequency, XitiqueGroup } from '../models/xitique'

/** Voltas por mês usadas na meta mensal da categoria (D24-d). */
export const ROUNDS_PER_MONTH: Record<XitiqueFrequency, number> = {
  weekly: 4,
  biweekly: 2,
  monthly: 1,
}

/** Data de uma volta (1 = primeira). */
export function roundDate(
  startDate: LocalDate,
  frequency: XitiqueFrequency,
  round: number,
): LocalDate {
  const step = round - 1
  if (frequency === 'monthly') return addMonthsToDate(startDate, step)
  return addDays(startDate, step * (frequency === 'weekly' ? 7 : 14))
}

/** Quanto recebo na minha vez (D24-a): quota × número de pessoas. */
export function payoutAmount(
  group: Pick<XitiqueGroup, 'contributionAmount' | 'memberCount'>,
): Centavos {
  return group.contributionAmount * group.memberCount
}

export type RoundStatus = 'paid' | 'overdue' | 'dueSoon' | 'upcoming'

export interface XitiqueRound {
  number: number
  date: LocalDate
  /** Dias até à volta (negativo = já passou). */
  daysAway: number
  status: RoundStatus
  isMyTurn: boolean
}

export interface XitiqueSummary {
  group: XitiqueGroup
  rounds: XitiqueRound[]
  payout: Centavos
  /** Quanto já recebi (0 enquanto não recebi). */
  received: Centavos
  totalPaid: Centavos
  /** Quotas por pagar cuja data já passou. */
  overdueCount: number
  /** A próxima volta por pagar (ou `null` se estão todas pagas). */
  nextDue: XitiqueRound | null
  /** A minha volta, se já sei qual é. */
  myRound: XitiqueRound | null
  /** Todas as quotas pagas e, se sei a minha vez, já recebi (D24-f). */
  finished: boolean
}

/** Dias de antecedência para "vence em breve". */
const SOON_DAYS = 3

/**
 * Resumo de um grupo de Xitique (D24), calculado das voltas e dos movimentos ligados:
 * quotas = despesas com `source.round`; recebimento = `xitique_payout`.
 */
export function summarizeXitique(
  group: XitiqueGroup,
  transactions: readonly Transaction[],
  today: LocalDate,
): XitiqueSummary {
  const linked = transactions.filter(
    (transaction) =>
      transaction.source?.module === 'xitique' && transaction.source.refId === group.id,
  )
  const paidRounds = new Set(
    linked
      .filter((transaction) => transaction.type === 'expense')
      .map((transaction) => transaction.source?.round),
  )
  const totalPaid = linked
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0)
  const received = linked
    .filter(
      (transaction) =>
        transaction.type === 'xitique_payout' && !isFutureDate(transaction.date, today),
    )
    .reduce((total, transaction) => total + transaction.amount, 0)
  const hasPayout = linked.some((transaction) => transaction.type === 'xitique_payout')

  const rounds: XitiqueRound[] = Array.from({ length: group.memberCount }, (_, index) => {
    const number = index + 1
    const date = roundDate(group.startDate, group.frequency, number)
    const daysAway = daysBetween(today, date)
    const status: RoundStatus = paidRounds.has(number)
      ? 'paid'
      : daysAway < 0
        ? 'overdue'
        : daysAway <= SOON_DAYS
          ? 'dueSoon'
          : 'upcoming'
    return { number, date, daysAway, status, isMyTurn: group.myTurn === number }
  })

  const myRound = rounds.find((round) => round.isMyTurn) ?? null
  return {
    group,
    rounds,
    payout: payoutAmount(group),
    received,
    totalPaid,
    overdueCount: rounds.filter((round) => round.status === 'overdue').length,
    nextDue: rounds.find((round) => round.status !== 'paid') ?? null,
    myRound,
    finished: rounds.every((round) => round.status === 'paid') && (myRound === null || hasPayout),
  }
}
