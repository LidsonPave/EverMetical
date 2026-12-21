// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseBackup } from '../../domain/backup/backupFormat'
import { calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { envelopeLimitTip } from '../../domain/evi/budgetInsight'
import { buildHomeData } from '../dashboard/homeData'
import type { Ledger } from '../../domain/services/ledgerService'

const raw = JSON.parse(
  readFileSync(new URL('../../../qa/EverMetical_DADOS_FICTICIOS.json', import.meta.url), 'utf8'),
) as unknown
const sample = parseBackup(raw, 7)
const { data } = sample
const today = data.transactions[0]!.date
const month = today.slice(0, 7)
const ledger: Ledger = {
  snapshot: {
    today,
    transactions: data.transactions,
    transfers: data.transfers,
    assignments: data.monthlyAssignments,
  },
  accounts: data.accounts,
  groups: data.categoryGroups,
  categories: data.categories,
  debts: data.debts,
  xitiqueGroups: data.xitiqueGroups,
}

describe('ficheiro de ensaio: Evi, envelopes e metas (sem dados reais)', () => {
  it('é um backup válido e não inclui autenticação, PIN ou dados reais', () => {
    expect(sample.app).toBe('EverMetical')
    expect(data.settings.onboardingCompleted).toBe(true)
    expect(data.settings.pinEnabled).toBe(false)
    expect(data.settings.pin).toBeUndefined()
    expect(data.accounts).toHaveLength(2)
    expect(data.categories.filter((item) => item.type === 'expense')).toHaveLength(5)
  })
  it('mantém o invariante financeiro e os totais do ensaio', () => {
    const home = buildHomeData(ledger)
    expect(home.total).toBe(950000) // 9 500 MT
    expect(home.incomeThisMonth).toBe(300000)
    expect(home.spentThisMonth).toBe(250000)
    const budget = calculateBudgetMonth(ledger.snapshot, month)
    expect(budget.readyToAssign).toBe(0)
    expect(budget.categories.find((item) => item.categoryId === 'qa-food')?.available).toBe(30000)
  })
  it('a Evi assinala Alimentação a 85% e não a meta Telefone', () => {
    const tip = envelopeLimitTip(ledger)
    expect(tip?.title).toEqual(['Alimentação está perto do limite'])
    expect(tip?.changeKey).toBe(`${month}:qa-food:attention`)
  })
  it('a meta do telefone conserva 4 000 MT sem os inventar', () => {
    const goal = data.categories.find((item) => item.id === 'qa-phone')
    expect(goal?.targetType).toBe('by_date')
    expect(goal?.targetAmount).toBe(400000)
    const budget = calculateBudgetMonth(ledger.snapshot, month)
    expect(budget.categories.find((item) => item.categoryId === 'qa-phone')?.available).toBe(400000)
  })
})
