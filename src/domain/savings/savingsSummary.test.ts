import { describe, expect, it } from 'vitest'
import type { SavingsDeposit } from '../models/savings'
import { summarizeChallenge } from './savingsSummary'

const challenge = {
  targetAmount: 30000,
  cells: [
    { id: 'a', amount: 10000, color: 0 },
    { id: 'b', amount: 20000, color: 1 },
  ],
}

function deposit(cellId: string, amount: number, status: SavingsDeposit['status']): SavingsDeposit {
  return {
    id: `d-${cellId}-${status}`,
    challengeId: 'x',
    cellId,
    amount,
    sourceAccountId: 'conta',
    transferId: 't',
    date: '2026-12-18',
    status,
    ...(status === 'active' ? { activeCellId: cellId } : {}),
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  }
}

describe('resumo do desafio', () => {
  it('sem depósitos: tudo pendente', () => {
    const summary = summarizeChallenge(challenge, [])
    expect(summary).toMatchObject({
      saved: 0,
      remaining: 30000,
      percent: 0,
      paidCount: 0,
      pendingCount: 2,
      completed: false,
    })
  })

  it('um depósito activo conta; um estornado não', () => {
    const summary = summarizeChallenge(challenge, [
      deposit('a', 10000, 'active'),
      deposit('b', 20000, 'reversed'),
    ])
    expect(summary.saved).toBe(10000)
    expect(summary.percent).toBe(33)
    expect(summary.paidCount).toBe(1)
    expect(summary.cells.map((state) => state.paid)).toEqual([true, false])
  })

  it('concluído só quando o poupado chega à meta', () => {
    const summary = summarizeChallenge(challenge, [
      deposit('a', 10000, 'active'),
      deposit('b', 20000, 'active'),
    ])
    expect(summary).toMatchObject({ completed: true, percent: 100, remaining: 0 })
  })

  it('99% nunca arredonda para 100%', () => {
    const summary = summarizeChallenge(
      { targetAmount: 100000, cells: [{ id: 'a', amount: 99999, color: 0 }] },
      [deposit('a', 99999, 'active')],
    )
    expect(summary.percent).toBe(99)
    expect(summary.completed).toBe(false)
  })

  it('modo B: soma dos quadrados abaixo da meta fica por distribuir e não conclui', () => {
    const summary = summarizeChallenge(
      { targetAmount: 30000, cells: [{ id: 'a', amount: 10000, color: 0 }] },
      [deposit('a', 10000, 'active')],
    )
    expect(summary.unallocated).toBe(20000)
    expect(summary.completed).toBe(false)
  })
})
