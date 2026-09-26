import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { recordExpense } from '../../domain/services/transactionService'
import { BudgetsScreen } from './BudgetsScreen'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-orcamentos-${counter}`),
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
      assignments: [{ categoryName: 'Alimentação', amount: 180000 }],
    },
    context,
  )
  return context
}

function readyToAssign() {
  return within(screen.getByRole('region', { name: 'Por distribuir' }))
}

describe('Orçamentos (RF13, D22)', () => {
  it('mostra o Por distribuir e cada categoria com o estado escrito', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)

    expect(await screen.findByText('Setembro de 2026')).toBeInTheDocument()
    expect(readyToAssign().getByText('3 200 MT')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Necessidades' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Alimentação/ })).toHaveTextContent('Disponível')
    expect(screen.getByRole('button', { name: /^Transporte/ })).toHaveTextContent('Sem dinheiro')
  })

  it('distribuir numa categoria baixa o Por distribuir', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.change(screen.getByLabelText('Distribuído em Transporte este mês'), {
      target: { value: '700' },
    })
    expect(screen.getByText(/Por distribuir depois/)).toHaveTextContent('2 500 MT')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await readyToAssign().findByText('2 500 MT')).toBeInTheDocument()
    const assignments = await context.database.monthlyAssignments.toArray()
    expect(assignments.map((item) => [item.month, item.amount])).toContainEqual(['2026-09', 70000])
  })

  it('pode distribuir mais do que tem: o Por distribuir fica negativo e avisa', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.change(screen.getByLabelText('Distribuído em Transporte este mês'), {
      target: { value: '4 000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await readyToAssign().findByText('−800 MT')).toBeInTheDocument()
    expect(readyToAssign().getByText(/Distribuíste mais do que tens/)).toBeInTheDocument()
  })

  it('uma categoria que passou o disponível pode ser coberta com o Por distribuir', async () => {
    const context = await setup()
    const [carteira] = await context.database.accounts.toArray()
    const alimentacao = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Alimentação',
    )
    await recordExpense(
      {
        accountId: carteira?.id ?? '',
        categoryId: alimentacao?.id ?? '',
        amount: 200000,
        date: '2026-09-26',
      },
      context,
    )
    render(<BudgetsScreen context={context} />)

    const row = await screen.findByRole('button', { name: /^Alimentação/ })
    expect(row).toHaveTextContent('Gastaste mais 200 MT')
    fireEvent.click(row)
    fireEvent.click(screen.getByRole('button', { name: /^Cobrir os 200\sMT que faltam$/ }))
    expect(screen.getByLabelText('Distribuído em Alimentação este mês')).toHaveValue('2000')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await readyToAssign().findByText('3 000 MT')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Alimentação/ })).toHaveTextContent('Sem dinheiro')
  })

  it('não aceita texto que não é número', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.change(screen.getByLabelText('Distribuído em Transporte este mês'), {
      target: { value: 'abc' },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Escreve só números')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })
})
