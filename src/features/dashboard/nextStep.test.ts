import { describe, expect, it } from 'vitest'
import type { HomeData } from './homeData'
import { nextStepForHome } from './nextStep'

const base: HomeData = {
  total: 500000,
  readyToAssign: 500000,
  hasExpense: false,
  activeAccountCount: 1,
  activeEnvelopeCount: 2,
  incomeThisMonth: 0,
  spentThisMonth: 0,
  alerts: [],
  recent: [],
}

describe('Próximo passo no Início (sem tutoriais intermináveis)', () => {
  it('propõe reservar quando há dinheiro por distribuir', () => {
    expect(nextStepForHome(base)?.to).toBe('/distribuir')
  })
  it('ajuda a encontrar contas quando ainda não há dinheiro', () => {
    expect(nextStepForHome({ ...base, total: 0, readyToAssign: 0 })?.to).toBe('/contas')
  })
  it('propõe registar despesa quando todo o dinheiro já tem destino', () => {
    expect(nextStepForHome({ ...base, readyToAssign: 0 })?.to).toBe('/adicionar')
  })
  it('propõe criar envelope se ainda não existe nenhum', () => {
    expect(nextStepForHome({ ...base, activeEnvelopeCount: 0 })?.action).toBe('Criar envelope')
  })
  it('propõe criar conta se estiver sem contas', () => {
    expect(nextStepForHome({ ...base, activeAccountCount: 0 })?.to).toBe('/contas')
  })
  it('desaparece para quem já usa a aplicação', () => {
    expect(nextStepForHome({ ...base, hasExpense: true })).toBeNull()
  })
})
