import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { recordExpense } from '../../domain/services/transactionService'
import { BudgetsScreen } from '../budgets/BudgetsScreen'
import { HomeScreen } from '../dashboard/HomeScreen'
import { ReportsScreen } from '../reports/ReportsScreen'
import { AddTransactionScreen } from '../transactions/AddTransactionScreen'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-evi-${counter}`),
    now: () => new Date('2026-09-28T10:00:00'),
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
      assignments: [{ categoryName: 'Alimentação', amount: 270000 }],
    },
    context,
  )
  return context
}

describe('Evi no Início (DE2)', () => {
  it('diz o que acontece, o próximo passo, porquê, o que faz o botão e o progresso', async () => {
    const context = await setup()
    render(
      <MemoryRouter>
        <HomeScreen context={context} />
      </MemoryRouter>,
    )

    const card = await screen.findByRole('region', { name: 'Por distribuir' })
    expect(
      within(card).getByRole('heading', { name: /^Ainda tens 2\s300\sMT por distribuir\.$/ }),
    ).toBeInTheDocument()
    expect(
      within(card).getByText('Próximo passo: dar uma missão a este dinheiro.'),
    ).toBeInTheDocument()
    expect(within(card).getByText(/Assim sabes quanto podes gastar/)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Distribuir dinheiro' })).toHaveAttribute(
      'href',
      '/orcamentos',
    )
    expect(within(card).getByText('Primeiros passos: 2 de 4')).toBeInTheDocument()

    fireEvent.click(within(card).getByRole('button', { name: 'O que é Por distribuir?' }))
    expect(within(card).getByRole('note')).toHaveTextContent(
      'É o dinheiro que tens, mas que ainda não recebeu uma missão.',
    )
  })
})

describe('dicas da Evi', () => {
  it('Orçamentos: explica como cobrir um gasto a mais e, fechada, não volta com o mesmo valor', async () => {
    const context = await setup()
    const [carteira] = await context.database.accounts.toArray()
    const transporte = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Transporte',
    )
    await recordExpense(
      {
        accountId: carteira?.id ?? '',
        categoryId: transporte?.id ?? '',
        amount: 30000,
        date: '2026-09-27',
      },
      context,
    )
    render(<BudgetsScreen context={context} />)

    const tip = await screen.findByRole('region', { name: 'Evi' })
    expect(tip).toHaveTextContent(
      /Transporte ficou 300\sMT abaixo de zero\. Toca nela e escolhe Cobrir/,
    )
    fireEvent.click(within(tip).getByRole('button', { name: 'Fechar dica' }))

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Evi' })).not.toBeInTheDocument(),
    )
    await waitFor(async () =>
      expect((await context.database.settings.get('app'))?.evi?.dismissed).toEqual({
        'tip.overspent': `${transporte?.id ?? ''}:30000`,
      }),
    )
  })

  it('Relatórios: dica de primeira visita desaparece com "Entendi" e fica lembrada', async () => {
    const context = await setup()
    const router = createMemoryRouter(
      [{ path: '/', element: <ReportsScreen context={context} /> }],
      { initialEntries: ['/'] },
    )
    render(<RouterProvider router={router} />)

    const tip = await screen.findByRole('region', { name: 'Evi' })
    expect(tip).toHaveTextContent('Aqui vês quanto entrou, quanto saiu e onde gastaste')
    fireEvent.click(within(tip).getByRole('button', { name: 'Entendi' }))

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Evi' })).not.toBeInTheDocument(),
    )
    await waitFor(async () =>
      expect(Object.keys((await context.database.settings.get('app'))?.evi?.seen ?? {})).toEqual([
        'tip.reports',
      ]),
    )
  })
})

describe('Evi quando algo não corre bem (DE11)', () => {
  it('o mesmo erro no valor duas vezes: a Evi explica como escrever', async () => {
    const context = await setup()
    const router = createMemoryRouter(
      [{ path: '/adicionar', element: <AddTransactionScreen context={context} /> }],
      { initialEntries: ['/adicionar'] },
    )
    render(<RouterProvider router={router} />)
    const valor = await screen.findByLabelText('Valor')

    fireEvent.change(valor, { target: { value: 'abc' } })
    expect(screen.queryByText(/escreve só o número/)).not.toBeInTheDocument()
    fireEvent.change(valor, { target: { value: '50' } })
    fireEvent.change(valor, { target: { value: '50 meticais' } })
    expect(screen.getByText(/escreve só o número/)).toBeInTheDocument()
  })
})
