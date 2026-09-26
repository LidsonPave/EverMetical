import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { recordExpense, recordIncome } from '../../domain/services/transactionService'
import { TransactionsScreen } from '../transactions/TransactionsScreen'
import { ReportsScreen } from './ReportsScreen'

let counter = 0
async function setup(withData = true): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-relatorios-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
      categories: [
        { groupName: 'Necessidades', name: 'Alimentação' },
        { groupName: 'Necessidades', name: 'Transporte' },
      ],
      assignments: [],
    },
    context,
  )
  if (withData) {
    const [carteira] = await context.database.accounts.toArray()
    const categories = await context.database.categories.toArray()
    const idOf = (name: string) => categories.find((category) => category.name === name)?.id ?? ''
    const accountId = carteira?.id ?? ''
    await recordIncome(
      { accountId, originName: 'Salário', amount: 1000000, date: '2026-09-20' },
      context,
    )
    const expense = (name: string, amount: number, date: string) =>
      recordExpense({ accountId, categoryId: idOf(name), amount, date }, context)
    await expense('Alimentação', 300000, '2026-09-21')
    await expense('Transporte', 100000, '2026-09-22')
    await expense('Alimentação', 200000, '2026-08-15')
  }

  const router = createMemoryRouter(
    [
      { path: '/mais/relatorios', element: <ReportsScreen context={context} /> },
      { path: '/movimentos', element: <TransactionsScreen context={context} /> },
    ],
    { initialEntries: ['/mais/relatorios'] },
  )
  render(<RouterProvider router={router} />)
  await screen.findByRole('navigation', { name: 'Mês do relatório' })
  return context
}

describe('Relatórios (RF17, D57)', () => {
  it('resumo do mês: entrou, saiu, sobrou e comparação com o mês anterior', async () => {
    await setup()
    const summary = screen.getByRole('region', { name: 'Resumo de Setembro' })
    expect(within(summary).getByText('10 000 MT')).toBeInTheDocument()
    expect(within(summary).getByText('4 000 MT')).toBeInTheDocument()
    expect(within(summary).getByText('Sobrou')).toBeInTheDocument()
    expect(within(summary).getByText('6 000 MT')).toBeInTheDocument()
    expect(
      within(summary).getByText('Gastaste mais 2 000 MT do que em Agosto.'),
    ).toBeInTheDocument()

    const spending = screen.getByRole('region', { name: 'Onde gastaste' })
    const rows = within(spending).getAllByRole('button')
    expect(rows[0]).toHaveTextContent(/^Alimentação\s*3\s000\sMT\s*75%/)
    expect(rows[1]).toHaveTextContent(/^Transporte\s*1\s000\sMT\s*25%/)
    expect(screen.queryByRole('region', { name: 'Xitique' })).not.toBeInTheDocument()
  })

  it('mudar para o mês anterior', async () => {
    await setup()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    const summary = screen.getByRole('region', { name: 'Resumo de Agosto' })
    // Saiu 2 000 MT e, sem receitas, "Gastaste mais do que entrou" 2 000 MT.
    expect(within(summary).getAllByText('2 000 MT')).toHaveLength(2)
    expect(within(summary).getByText('Gastaste mais do que entrou')).toBeInTheDocument()
    expect(within(summary).getByText('Em Julho não registaste gastos.')).toBeInTheDocument()
  })

  it('tocar numa categoria abre os movimentos dela', async () => {
    await setup()
    const spending = screen.getByRole('region', { name: 'Onde gastaste' })
    fireEvent.click(within(spending).getByRole('button', { name: /^Alimentação/ }))

    expect(await screen.findByRole('link', { name: /^Alimentação/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Transporte/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Salário/ })).not.toBeInTheDocument()
  })

  it('sem movimentos no mês, explica', async () => {
    await setup(false)
    expect(screen.getByText(/Ainda não há movimentos em Setembro/)).toBeInTheDocument()
  })
})
