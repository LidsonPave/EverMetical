// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Transaction } from '../models/transaction'
import type { XitiqueGroup } from '../models/xitique'
import { payoutAmount, roundDate, summarizeXitique } from './xitiqueSummary'

const stamp = '2026-09-01T10:00:00.000Z'

const group = (extra: Partial<XitiqueGroup> = {}): XitiqueGroup => ({
  id: 'x1',
  name: 'Colegas',
  contributionAmount: 100000,
  frequency: 'weekly',
  memberCount: 4,
  startDate: '2026-09-15',
  myTurn: 3,
  categoryId: 'c',
  status: 'active',
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
})

const quota = (round: number, date: string): Transaction => ({
  id: `q${round}`,
  type: 'expense',
  amount: -100000,
  accountId: 'a',
  categoryId: 'c',
  date,
  source: { module: 'xitique', refId: 'x1', round },
  createdAt: stamp,
  updatedAt: stamp,
})

describe('voltas do Xitique (D24)', () => {
  it('calcula as datas por frequência', () => {
    expect(roundDate('2026-09-15', 'weekly', 3)).toBe('2026-09-29')
    expect(roundDate('2026-09-15', 'biweekly', 2)).toBe('2026-09-29')
    expect(roundDate('2026-01-31', 'monthly', 2)).toBe('2026-02-28')
    expect(payoutAmount({ contributionAmount: 100000, memberCount: 10 })).toBe(1000000)
  })

  it('marca pagas, atrasadas, a vencer e a minha vez', () => {
    const summary = summarizeXitique(group(), [quota(1, '2026-09-15')], '2026-09-26')

    expect(summary.rounds.map((round) => [round.date, round.status])).toEqual([
      ['2026-09-15', 'paid'],
      ['2026-09-22', 'overdue'],
      ['2026-09-29', 'dueSoon'],
      ['2026-10-06', 'upcoming'],
    ])
    expect(summary.myRound?.date).toBe('2026-09-29')
    expect(summary).toMatchObject({
      payout: 400000,
      totalPaid: 100000,
      overdueCount: 1,
      received: 0,
      finished: false,
    })
    expect(summary.nextDue?.number).toBe(2)
  })

  it('termina quando todas as quotas estão pagas e já recebi', () => {
    const payout: Transaction = {
      ...quota(3, '2026-09-29'),
      id: 'p',
      type: 'xitique_payout',
      amount: 400000,
      categoryId: null,
    }
    const all = [1, 2, 3, 4].map((round) => quota(round, '2026-10-06'))
    expect(summarizeXitique(group(), all, '2026-10-07').finished).toBe(false)
    const done = summarizeXitique(group(), [...all, payout], '2026-10-07')
    expect(done).toMatchObject({ finished: true, received: 400000, nextDue: null })
  })
})
