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
import { GuidedDistributionScreen } from './GuidedDistributionScreen'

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

    const card = await screen.findByRole('region', { name: 'O próximo passo' })
    expect(
      within(card).getByRole('heading', { name: 'Reserva dinheiro num envelope' }),
    ).toBeInTheDocument()
    expect(
      within(card).getByText('Escolhe um envelope e indica quanto vais reservar.'),
    ).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: /Distribuir dinheiro/ })).toHaveAttribute(
      'href',
      '/distribuir',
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

describe('distribuição guiada nos Orçamentos (DE1)', () => {
  function renderGuided(context: ServiceContext) {
    const router = createMemoryRouter(
      [
        { path: '/orcamentos', element: <h1>Orçamentos</h1> },
        { path: '/distribuir', element: <GuidedDistributionScreen context={context} /> },
      ],
      { initialEntries: ['/orcamentos', '/distribuir'], initialIndex: 1 },
    )
    render(<RouterProvider router={router} />)
  }

  async function assignedByName(context: ServiceContext): Promise<Record<string, number>> {
    const categories = await context.database.categories.toArray()
    const assignments = await context.database.monthlyAssignments.toArray()
    const result: Record<string, number> = {}
    for (const item of assignments) {
      const name = categories.find((category) => category.id === item.categoryId)?.name ?? '?'
      result[name] = item.amount
    }
    return result
  }

  it('permite distribuir rapidamente e impede reservar dinheiro a mais', async () => {
    const context = await setup()
    renderGuided(context)
    const input = await screen.findByRole('textbox', { name: 'Valor a reservar' })
    fireEvent.change(input, { target: { value: '2400' } })
    expect(screen.getByText(/Só tens 2\s300\sMT por distribuir/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reservar dinheiro' })).toBeDisabled()
    fireEvent.change(input, { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reservar dinheiro' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Distribuíste 500\sMT/)
    expect(await assignedByName(context)).toEqual({ Alimentação: 320000 })
  })

  it('pergunta uma de cada vez, não deixa passar do que existe e só grava no fim', async () => {
    const context = await setup()
    renderGuided(context)
    fireEvent.click(await screen.findByRole('button', { name: 'Quero ajuda para distribuir' }))

    expect(await screen.findByText(/Vamos por partes\. Tens/)).toBeInTheDocument()
    expect(screen.getByText(/Precisas de juntar mais\?/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Valor para Alimentação'), { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(screen.getByRole('region', { name: 'Distribuição' })).toHaveTextContent(
      /Falta distribuir\s*1\s800\sMT/,
    )
    expect(screen.getByText(/Quanto precisas para Transporte/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Valor para Transporte'), { target: { value: '2 000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reservar' }))
    fireEvent.click(screen.getByRole('button', { name: /^Reservar 1\s800\sMT$/ }))

    const summary = screen.getByRole('region', { name: 'Resumo' })
    expect(summary).toHaveTextContent(/Alimentação\s*500\sMT/)
    expect(summary).toHaveTextContent(/Transporte\s*1\s800\sMT/)
    expect(await assignedByName(context)).toEqual({ Alimentação: 270000 })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar distribuição' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      /Pronto\. Distribuíste 2\s300\sMT: cada metical tem uma missão\./,
    )
    expect(await assignedByName(context)).toEqual({ Alimentação: 320000, Transporte: 180000 })
  })

  it('sair antes de confirmar não deixa nada gravado', async () => {
    const context = await setup()
    renderGuided(context)
    fireEvent.click(await screen.findByRole('button', { name: 'Quero ajuda para distribuir' }))
    fireEvent.change(await screen.findByLabelText('Valor para Alimentação'), {
      target: { value: '500' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Reservar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sair sem gravar' }))

    expect(await screen.findByRole('heading', { name: 'Orçamentos' })).toBeInTheDocument()
    expect(await assignedByName(context)).toEqual({ Alimentação: 270000 })
  })
})
