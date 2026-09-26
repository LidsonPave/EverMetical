// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { LocalDate, Month } from '../dates'
import type { Centavos } from '../money'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import type { Transaction, TransactionType, Transfer } from '../models/transaction'
import {
  calculateAccountBalances,
  calculateBudgetMonth,
  calculateMonthlyIncome,
  checkBudgetInvariant,
  type BudgetSnapshot,
} from './calculateBudget'

/** Meticais → centavos. */
const mt = (value: number): Centavos => Math.round(value * 100)
const stamp = '2026-09-26T10:00:00.000Z'
let sequence = 0

function transaction(
  type: TransactionType,
  amount: number,
  accountId: string,
  categoryId: string | null,
  date: LocalDate,
  source?: Transaction['source'],
): Transaction {
  sequence += 1
  return {
    id: `t${sequence}`,
    type,
    amount: mt(amount),
    accountId,
    categoryId,
    date,
    source,
    createdAt: stamp,
    updatedAt: stamp,
  }
}

function assignment(categoryId: string, month: Month, amount: number): MonthlyAssignment {
  sequence += 1
  return {
    id: `a${sequence}`,
    categoryId,
    month,
    amount: mt(amount),
    createdAt: stamp,
    updatedAt: stamp,
  }
}

function transfer(from: string, to: string, amount: number, date: LocalDate): Transfer {
  sequence += 1
  return {
    id: `tr${sequence}`,
    sourceAccountId: from,
    destinationAccountId: to,
    amount: mt(amount),
    date,
    createdAt: stamp,
  }
}

function snapshot(
  today: LocalDate,
  transactions: Transaction[],
  assignments: MonthlyAssignment[],
  transfers: Transfer[] = [],
): BudgetSnapshot {
  return { today, transactions, assignments, transfers }
}

function category(budget: ReturnType<typeof calculateBudgetMonth>, categoryId: string) {
  return budget.categories.find((summary) => summary.categoryId === categoryId)
}

/** Exemplo da D22 §5 (Setembro). */
const setembroTransactions = [
  transaction('opening_balance', 2000, 'carteira', null, '2026-09-01'),
  transaction('opening_balance', 3000, 'mpesa', null, '2026-09-01'),
  transaction('expense', -2700, 'carteira', 'alimentacao', '2026-09-20'),
  transaction('expense', -800, 'mpesa', 'transporte', '2026-09-22'),
]
const setembroAssignments = [
  assignment('alimentacao', '2026-09', 2500),
  assignment('transporte', '2026-09', 1000),
  assignment('energia', '2026-09', 500),
  assignment('fundo', '2026-09', 1000),
]
/** Cobertura: 200 do Fundo de emergência para a Alimentação (RO-05). */
const setembroCoberto = [
  assignment('alimentacao', '2026-09', 2700),
  assignment('transporte', '2026-09', 1000),
  assignment('energia', '2026-09', 500),
  assignment('fundo', '2026-09', 800),
]

describe('orçamento — exemplo da D22 (Setembro)', () => {
  it('saldos iniciais entram no Por distribuir (RO-01, RO-10)', () => {
    const budget = calculateBudgetMonth(
      snapshot('2026-09-01', setembroTransactions.slice(0, 2), []),
      '2026-09',
    )
    expect(budget.readyToAssign).toBe(mt(5000))
  })

  it('distribuir todo o dinheiro leva o Por distribuir a zero (RO-04)', () => {
    const budget = calculateBudgetMonth(
      snapshot('2026-09-01', setembroTransactions.slice(0, 2), setembroAssignments),
      '2026-09',
    )
    expect(budget.readyToAssign).toBe(0)
  })

  it('um gasto acima do disponível deixa a categoria negativa, sem mexer no Por distribuir (RO-03)', () => {
    const data = snapshot('2026-09-26', setembroTransactions, setembroAssignments)
    const budget = calculateBudgetMonth(data, '2026-09')

    expect(category(budget, 'alimentacao')).toMatchObject({ available: mt(-200) })
    expect(category(budget, 'transporte')).toMatchObject({ available: mt(200) })
    expect(budget.readyToAssign).toBe(0)
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })

  it('cobrir com outra categoria deixa a categoria a zero e mantém o total (RO-05)', () => {
    const data = snapshot('2026-09-26', setembroTransactions, setembroCoberto)
    const budget = calculateBudgetMonth(data, '2026-09')

    expect(category(budget, 'alimentacao')).toMatchObject({ available: 0 })
    expect(category(budget, 'fundo')).toMatchObject({ available: mt(800) })
    expect(budget.readyToAssign).toBe(0)
    expect(checkBudgetInvariant(data)).toMatchObject({ accounts: mt(1500), holds: true })
  })
})

describe('orçamento — passagem de mês', () => {
  const salario = transaction('income', 8000, 'mpesa', 'salario', '2026-10-01')

  it('o disponível positivo transita para o mês seguinte (RO-06)', () => {
    const data = snapshot('2026-10-02', [...setembroTransactions, salario], setembroCoberto)
    const outubro = calculateBudgetMonth(data, '2026-10')

    expect(outubro.readyToAssign).toBe(mt(8000))
    expect(category(outubro, 'transporte')).toMatchObject({
      carryover: mt(200),
      available: mt(200),
    })
    expect(category(outubro, 'alimentacao')).toMatchObject({ carryover: 0, available: 0 })
    expect(outubro.uncoveredFromPreviousMonth).toEqual([])
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })

  it('o negativo não coberto não transita: a categoria começa a zero e sai do Por distribuir (DN1-b)', () => {
    const data = snapshot('2026-10-02', [...setembroTransactions, salario], setembroAssignments)
    const outubro = calculateBudgetMonth(data, '2026-10')

    expect(category(outubro, 'alimentacao')).toMatchObject({ carryover: 0, available: 0 })
    expect(outubro.readyToAssign).toBe(mt(7800))
    expect(outubro.uncoveredFromPreviousMonth).toEqual([
      { categoryId: 'alimentacao', amount: mt(200) },
    ])
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })

  it('enquanto o mês não termina, o negativo não sai do Por distribuir', () => {
    const data = snapshot('2026-09-30', setembroTransactions, setembroAssignments)
    expect(calculateBudgetMonth(data, '2026-09').readyToAssign).toBe(0)
  })

  it('distribuir para um mês futuro sai já do Por distribuir (RO-07)', () => {
    const data = snapshot('2026-09-26', setembroTransactions, [
      ...setembroCoberto,
      assignment('estudos', '2026-11', 300),
    ])

    expect(calculateBudgetMonth(data, '2026-09').readyToAssign).toBe(mt(-300))
    expect(checkBudgetInvariant(data)).toMatchObject({
      assignedInFutureMonths: mt(300),
      holds: true,
    })
  })

  it('retirar dinheiro de uma categoria (distribuído negativo) devolve-o ao Por distribuir (DN8)', () => {
    const data = snapshot(
      '2026-10-02',
      [...setembroTransactions, salario],
      [...setembroCoberto, assignment('fundo', '2026-10', -300)],
    )
    const outubro = calculateBudgetMonth(data, '2026-10')

    expect(category(outubro, 'fundo')).toMatchObject({ carryover: mt(800), available: mt(500) })
    expect(outubro.readyToAssign).toBe(mt(8300))
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })
})

describe('orçamento — movimentos futuros (DN3, RO-08)', () => {
  const renda = transaction('expense', -3000, 'mpesa', 'habitacao', '2026-10-05')

  it('não contam antes da data', () => {
    const data = snapshot('2026-09-26', [...setembroTransactions, renda], setembroCoberto)

    expect(calculateAccountBalances(data).get('mpesa')).toBe(mt(2200))
    expect(category(calculateBudgetMonth(data, '2026-10'), 'habitacao')).toBeUndefined()
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })

  it('passam a contar no mês da data quando a data chega', () => {
    const data = snapshot('2026-10-05', [...setembroTransactions, renda], setembroCoberto)

    expect(calculateAccountBalances(data).get('mpesa')).toBe(mt(-800))
    expect(category(calculateBudgetMonth(data, '2026-10'), 'habitacao')).toMatchObject({
      activity: mt(-3000),
      available: mt(-3000),
    })
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })
})

describe('orçamento — contas, ajustes e reembolsos', () => {
  it('transferências entre contas não alteram o orçamento (RO-09)', () => {
    const semTransferencia = snapshot('2026-09-26', setembroTransactions, setembroCoberto)
    const comTransferencia = snapshot('2026-09-26', setembroTransactions, setembroCoberto, [
      transfer('mpesa', 'carteira', 1000, '2026-09-25'),
    ])

    expect(calculateBudgetMonth(comTransferencia, '2026-09')).toEqual(
      calculateBudgetMonth(semTransferencia, '2026-09'),
    )
    expect(calculateAccountBalances(comTransferencia).get('carteira')).toBe(mt(300))
    expect(calculateAccountBalances(comTransferencia).get('mpesa')).toBe(mt(1200))
    expect(checkBudgetInvariant(comTransferencia).holds).toBe(true)
  })

  it('um ajuste de saldo altera o Por distribuir e não conta como receita (RO-11, RO-15)', () => {
    const data = snapshot(
      '2026-09-26',
      [...setembroTransactions, transaction('adjustment', -300, 'carteira', null, '2026-09-26')],
      setembroCoberto,
    )

    expect(calculateBudgetMonth(data, '2026-09').readyToAssign).toBe(mt(-300))
    expect(calculateMonthlyIncome(data, '2026-09')).toBe(0)
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })

  it('o saldo inicial não conta como receita (RO-10)', () => {
    const data = snapshot('2026-09-26', setembroTransactions, [])
    expect(calculateMonthlyIncome(data, '2026-09')).toBe(0)
  })

  it('um reembolso aumenta o disponível da categoria', () => {
    const data = snapshot(
      '2026-09-26',
      [
        ...setembroTransactions,
        transaction('expense', 150, 'carteira', 'alimentacao', '2026-09-26'),
      ],
      setembroCoberto,
    )

    expect(category(calculateBudgetMonth(data, '2026-09'), 'alimentacao')).toMatchObject({
      available: mt(150),
    })
    expect(checkBudgetInvariant(data).holds).toBe(true)
  })
})

describe('Xitique no orçamento (D22 §8, RO-16, RO-17)', () => {
  const xitique = { module: 'xitique', refId: 'grupo-familia' } as const
  const base = [
    transaction('income', 10000, 'mpesa', 'salario', '2026-09-01'),
    transaction('expense', -2000, 'mpesa', 'xitique-familia', '2026-09-05', xitique),
  ]
  const recebimento = transaction('xitique_payout', 15000, 'mpesa', null, '2026-09-25', xitique)
  const distribuido = [assignment('xitique-familia', '2026-09', 2000)]

  it('1. o recebimento aumenta a conta e o Por distribuir', () => {
    const antes = snapshot('2026-09-26', base, distribuido)
    const depois = snapshot('2026-09-26', [...base, recebimento], distribuido)

    expect(calculateAccountBalances(depois).get('mpesa')).toBe(
      (calculateAccountBalances(antes).get('mpesa') ?? 0) + mt(15000),
    )
    expect(calculateBudgetMonth(depois, '2026-09').readyToAssign).toBe(
      calculateBudgetMonth(antes, '2026-09').readyToAssign + mt(15000),
    )
  })

  it('2. o recebimento não aparece no total de receitas', () => {
    const data = snapshot('2026-09-26', [...base, recebimento], distribuido)
    expect(calculateMonthlyIncome(data, '2026-09')).toBe(mt(10000))
  })

  it('3. um recebimento com data futura não conta antes da data', () => {
    const data = snapshot('2026-09-20', [...base, recebimento], distribuido)

    expect(calculateAccountBalances(data).get('mpesa')).toBe(mt(8000))
    expect(calculateBudgetMonth(data, '2026-09').readyToAssign).toBe(mt(8000))
  })

  it('4. pagar a quota diminui o disponível da categoria do grupo', () => {
    const data = snapshot('2026-09-26', base, distribuido)
    expect(category(calculateBudgetMonth(data, '2026-09'), 'xitique-familia')).toMatchObject({
      assigned: mt(2000),
      activity: mt(-2000),
      available: 0,
    })
  })

  it('5. o invariante mantém-se depois de pagamentos e recebimentos', () => {
    expect(
      checkBudgetInvariant(snapshot('2026-09-26', [...base, recebimento], distribuido)).holds,
    ).toBe(true)
  })
})

describe('invariante financeiro (RO-14) em muitos cenários', () => {
  /** Gerador pseudo-aleatório determinístico: os mesmos cenários em todas as execuções. */
  function random(seed: number) {
    let state = seed
    return () => {
      state = (state * 48271) % 2147483647
      return state / 2147483647
    }
  }

  it('Σ contas = Por distribuir + Σ disponível no mês actual + Σ distribuído em meses futuros', () => {
    const categorias = ['alimentacao', 'transporte', 'energia', 'fundo', 'lazer']
    const contas = ['carteira', 'mpesa', 'emola']
    const meses: Month[] = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06']
    const pick = <T>(next: () => number, list: readonly T[]): T =>
      list[Math.floor(next() * list.length)] as T

    for (let seed = 1; seed <= 25; seed += 1) {
      const next = random(seed)
      const transactions: Transaction[] = []
      const assignments = new Map<string, MonthlyAssignment>()
      const transfers: Transfer[] = []

      for (const mes of meses) {
        for (let i = 0; i < 12; i += 1) {
          const dia = String(1 + Math.floor(next() * 28)).padStart(2, '0')
          const data = `${mes}-${dia}`
          const conta = pick(next, contas)
          const tipo = next()
          if (tipo < 0.2) {
            transactions.push(
              transaction('income', Math.round(next() * 5000), conta, 'salario', data),
            )
          } else if (tipo < 0.7) {
            transactions.push(
              transaction(
                'expense',
                -Math.round(next() * 1500),
                conta,
                pick(next, categorias),
                data,
              ),
            )
          } else if (tipo < 0.8) {
            transfers.push(transfer(conta, pick(next, contas), Math.round(next() * 800), data))
          } else if (tipo < 0.85) {
            transactions.push(
              transaction('adjustment', Math.round(next() * 400) - 200, conta, null, data),
            )
          } else {
            const alvo = pick(next, categorias)
            const mesAlvo = next() < 0.8 ? mes : pick(next, meses)
            const chave = `${alvo}|${mesAlvo}`
            const anterior = assignments.get(chave)?.amount ?? 0
            assignments.set(chave, {
              ...assignment(alvo, mesAlvo, 0),
              amount: anterior + mt(Math.round(next() * 2000) - 400),
            })
          }
        }
      }

      for (const hoje of ['2026-01-15', '2026-03-31', '2026-04-01', '2026-06-28'] as const) {
        const check = checkBudgetInvariant(
          snapshot(hoje, transactions, [...assignments.values()], transfers),
        )
        expect(check.holds, `semente ${seed}, hoje ${hoje}`).toBe(true)
      }
    }
  })
})
