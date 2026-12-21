// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Category } from '../models/category'
import type { Transaction } from '../models/transaction'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import type { Ledger } from '../services/ledgerService'
import { isVisible, plainText } from './guideEngine'
import { DEFAULT_EVI_STATE } from './types'
import { envelopeLimitTip } from './budgetInsight'

const stamp = '2026-10-20T09:00:00.000Z'
const category = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  groupId: 'g',
  name,
  type: 'expense',
  icon: '',
  status: 'active',
  isSystem: false,
  sortOrder: 0,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
})
const transaction = (
  id: string,
  amount: number,
  categoryId: string,
  date = '2026-10-20',
): Transaction => ({
  id,
  accountId: 'cash',
  categoryId,
  type: 'expense',
  amount: -amount,
  date,
  createdAt: stamp,
  updatedAt: stamp,
})
const assignment = (id: string, amount: number): MonthlyAssignment => ({
  id: `a-${id}`,
  categoryId: id,
  month: '2026-10',
  amount,
  createdAt: stamp,
  updatedAt: stamp,
})
function ledger(
  categories: Category[],
  transactions: Transaction[],
  assignments: MonthlyAssignment[],
): Ledger {
  return {
    snapshot: { today: '2026-10-20', transfers: [], transactions, assignments },
    accounts: [],
    groups: [],
    categories,
    debts: [],
    xitiqueGroups: [],
  }
}

describe('Evi: aviso útil sem mensagens repetidas', () => {
  it('não incomoda antes dos 80% nem inventa uma recomendação sem despesas', () => {
    const categories = [category('food', 'Alimentação')]
    expect(envelopeLimitTip(ledger(categories, [], [assignment('food', 100000)]))).toBeNull()
    expect(
      envelopeLimitTip(
        ledger(categories, [transaction('t1', 79000, 'food')], [assignment('food', 100000)]),
      ),
    ).toBeNull()
  })

  it('usa o saldo real e conduz a um único ecrã de acção', () => {
    const tip = envelopeLimitTip(
      ledger(
        [category('food', 'Alimentação'), category('bus', 'Transporte')],
        [transaction('t1', 83000, 'food'), transaction('t2', 9000, 'bus')],
        [assignment('food', 100000), assignment('bus', 100000)],
      ),
    )
    expect(tip?.id).toBe('tip.envelopeLimit')
    expect(tip?.actions).toHaveLength(1)
    expect(tip?.actions[0]?.intent).toEqual({ type: 'navigate', to: '/orcamentos' })
    expect(tip && plainText(tip.text, (cents) => `${cents / 100} MT`)).toContain('Restam 170 MT')
    expect(tip?.changeKey).toBe('2026-10:food:attention')
  })

  it('a dica fechada só reaparece se passar ao patamar dos 95%', () => {
    const categories = [category('food', 'Alimentação')]
    const assignments = [assignment('food', 100000)]
    const tip = envelopeLimitTip(
      ledger(categories, [transaction('t1', 85000, 'food')], assignments),
    )
    expect(tip).not.toBeNull()
    if (!tip) return
    const dismissed = {
      ...DEFAULT_EVI_STATE,
      dismissed: { [tip.id]: tip.changeKey ?? '' },
    }
    expect(isVisible(tip, dismissed)).toBe(false)
    const stillAttention = envelopeLimitTip(
      ledger(categories, [transaction('t1', 90000, 'food')], assignments),
    )
    expect(stillAttention && isVisible(stillAttention, dismissed)).toBe(false)
    const urgent = envelopeLimitTip(
      ledger(categories, [transaction('t1', 96000, 'food')], assignments),
    )
    expect(urgent?.changeKey).toBe('2026-10:food:urgent')
    expect(urgent && isVisible(urgent, dismissed)).toBe(true)
    expect(urgent && isVisible(urgent, { ...DEFAULT_EVI_STATE, tips: false })).toBe(false)
  })

  it('ignora metas de poupança, despesas futuras e categorias negativas', () => {
    const categories = [
      category('save', 'Telefone', {
        targetType: 'by_date',
        targetAmount: 200000,
        targetMonth: '2026-12',
      }),
    ]
    expect(
      envelopeLimitTip(
        ledger(categories, [transaction('t1', 95000, 'save')], [assignment('save', 100000)]),
      ),
    ).toBeNull()
    const food = [category('food', 'Alimentação')]
    expect(
      envelopeLimitTip(
        ledger(
          food,
          [transaction('t2', 90000, 'food', '2026-11-01')],
          [assignment('food', 100000)],
        ),
      ),
    ).toBeNull()
    expect(
      envelopeLimitTip(
        ledger(food, [transaction('t3', 110000, 'food')], [assignment('food', 100000)]),
      ),
    ).toBeNull()
  })

  it('só apresenta a categoria mais próxima do limite', () => {
    const tip = envelopeLimitTip(
      ledger(
        [category('food', 'Alimentação'), category('bus', 'Transporte')],
        [transaction('t1', 85000, 'food'), transaction('t2', 97000, 'bus')],
        [assignment('food', 100000), assignment('bus', 100000)],
      ),
    )
    expect(tip?.title).toEqual(['Transporte está perto do limite'])
    expect(tip?.changeKey).toBe('2026-10:bus:urgent')
  })
})
