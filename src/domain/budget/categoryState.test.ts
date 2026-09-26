// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Centavos } from '../money'
import type { CategoryMonthSummary } from './calculateBudget'
import {
  type CategoryTarget,
  calculateCategoryState,
  categoryActions,
  monthlyTargetAmount,
  targetProgress,
} from './categoryState'

/** Meticais → centavos. */
const mt = (value: number): Centavos => Math.round(value * 100)

function summary(values: Partial<CategoryMonthSummary>): CategoryMonthSummary {
  return { categoryId: 'c', carryover: 0, assigned: 0, activity: 0, available: 0, ...values }
}

const semMeta: CategoryTarget = {}
const energia: CategoryTarget = { targetType: 'monthly', targetAmount: mt(500) }
const estudos: CategoryTarget = {
  targetType: 'by_date',
  targetAmount: mt(6000),
  targetMonth: '2027-01',
}

describe('metas (D22 §6, DN6)', () => {
  it('por mês: pede o valor da meta todos os meses', () => {
    expect(monthlyTargetAmount(energia, summary({}), '2026-09')).toBe(mt(500))
    expect(monthlyTargetAmount(energia, summary({ carryover: mt(200) }), '2026-10')).toBe(mt(500))
  })

  it('até uma data: divide o que falta pelos meses que faltam, incluindo o actual', () => {
    expect(monthlyTargetAmount(estudos, summary({}), '2026-09')).toBe(mt(1200))
  })

  it('até uma data: conta com o que já transitou', () => {
    expect(monthlyTargetAmount(estudos, summary({ carryover: mt(3000) }), '2026-11')).toBe(mt(1000))
  })

  it('até uma data: arredonda ao metical para cima, sem passar do que falta (D52)', () => {
    const meta: CategoryTarget = {
      targetType: 'by_date',
      targetAmount: mt(500),
      targetMonth: '2026-11',
    }
    expect(monthlyTargetAmount(meta, summary({}), '2026-09')).toBe(mt(167))
    expect(monthlyTargetAmount(meta, summary({ carryover: mt(334) }), '2026-11')).toBe(mt(166))
    expect(
      monthlyTargetAmount({ ...meta, targetAmount: 50 }, summary({}), '2026-09'),
    ).toBe(50)
  })

  it('depois do mês da meta, pede tudo o que falta', () => {
    expect(monthlyTargetAmount(estudos, summary({ carryover: mt(5000) }), '2027-02')).toBe(mt(1000))
  })

  it('uma meta já atingida não pede nada', () => {
    expect(monthlyTargetAmount(estudos, summary({ carryover: mt(6000) }), '2026-12')).toBe(0)
  })

  it('sem meta, ou com meta incompleta, não há valor', () => {
    expect(monthlyTargetAmount(semMeta, summary({}), '2026-09')).toBeNull()
    expect(monthlyTargetAmount({ targetType: 'monthly' }, summary({}), '2026-09')).toBeNull()
    expect(
      monthlyTargetAmount({ targetType: 'by_date', targetAmount: mt(100) }, summary({}), '2026-09'),
    ).toBeNull()
  })
})

describe('estado da categoria (D22 §6)', () => {
  it('gastaste mais: disponível negativo, com o valor a mais', () => {
    const state = calculateCategoryState(
      semMeta,
      summary({ assigned: mt(2500), activity: mt(-2700), available: mt(-200) }),
      '2026-09',
    )
    expect(state).toEqual({ status: 'overspent', needed: 0, overspent: mt(200) })
  })

  it('o gasto a mais tem prioridade sobre a meta por cumprir', () => {
    const state = calculateCategoryState(
      energia,
      summary({ assigned: mt(300), activity: mt(-400), available: mt(-100) }),
      '2026-09',
    )
    expect(state).toEqual({ status: 'overspent', needed: mt(200), overspent: mt(100) })
  })

  it('falta para a meta: distribuído abaixo do que a meta pede', () => {
    const state = calculateCategoryState(
      energia,
      summary({ assigned: mt(300), available: mt(300) }),
      '2026-09',
    )
    expect(state).toEqual({ status: 'underfunded', needed: mt(200), overspent: 0 })
  })

  it('falta para a meta até uma data', () => {
    const state = calculateCategoryState(
      estudos,
      summary({ assigned: mt(1000), available: mt(1000) }),
      '2026-09',
    )
    expect(state).toEqual({ status: 'underfunded', needed: mt(200), overspent: 0 })
  })

  it('em dia: meta cumprida', () => {
    const state = calculateCategoryState(
      energia,
      summary({ assigned: mt(500), available: mt(500) }),
      '2026-09',
    )
    expect(state).toEqual({ status: 'funded', needed: 0, overspent: 0 })
  })

  it('em dia: meta cumprida e o dinheiro gasto como planeado', () => {
    const state = calculateCategoryState(
      energia,
      summary({ assigned: mt(500), activity: mt(-500), available: 0 }),
      '2026-09',
    )
    expect(state.status).toBe('funded')
  })

  it('em dia: sem meta, com dinheiro disponível', () => {
    const state = calculateCategoryState(semMeta, summary({ available: mt(200) }), '2026-09')
    expect(state.status).toBe('funded')
  })

  it('vazia: sem meta e sem dinheiro disponível', () => {
    const state = calculateCategoryState(semMeta, summary({}), '2026-09')
    expect(state).toEqual({ status: 'empty', needed: 0, overspent: 0 })
  })
})

describe('acções possíveis em cada categoria (D48)', () => {
  it('mostra só o que faz sentido no estado actual', () => {
    expect(categoryActions(-20000)).toEqual(['cover', 'give'])
    expect(categoryActions(0)).toEqual(['give'])
    expect(categoryActions(50000)).toEqual(['give', 'take'])
  })
})

describe('progresso da meta (barra)', () => {
  const summary = (available: number, assigned: number): CategoryMonthSummary => ({
    categoryId: 'c',
    carryover: 0,
    assigned,
    activity: 0,
    available,
  })

  it('meta até uma data conta o que já está junto na categoria', () => {
    const target: CategoryTarget = {
      targetType: 'by_date',
      targetAmount: 500000,
      targetMonth: '2026-12',
    }
    expect(targetProgress(target, summary(200000, 50000))).toEqual({
      saved: 200000,
      goal: 500000,
      ratio: 0.4,
      complete: false,
    })
    expect(targetProgress(target, summary(600000, 0))).toMatchObject({ ratio: 1, complete: true })
    expect(targetProgress(target, summary(-100, 0))).toMatchObject({ saved: 0, ratio: 0 })
  })

  it('meta mensal conta o distribuído este mês', () => {
    const target: CategoryTarget = { targetType: 'monthly', targetAmount: 60000 }
    expect(targetProgress(target, summary(10000, 30000))).toMatchObject({
      saved: 30000,
      ratio: 0.5,
    })
  })

  it('sem meta não há barra', () => {
    expect(targetProgress({}, summary(100, 100))).toBeNull()
  })
})
