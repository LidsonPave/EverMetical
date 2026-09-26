import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { DebtsScreen } from './DebtsScreen'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-dividas-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
      categories: [{ groupName: 'Necessidades', name: 'Alimentação' }],
      assignments: [],
    },
    context,
  )
  render(
    <MemoryRouter>
      <DebtsScreen context={context} />
    </MemoryRouter>,
  )
  await screen.findByRole('group', { name: 'Tipo de dívida' })
  return context
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('Dívidas (RF15, D23)', () => {
  it('devo: registar um empréstimo recebido e pagar uma parte', async () => {
    const context = await setup()
    expect(screen.getByRole('button', { name: 'Devo' })).toHaveAttribute('aria-pressed', 'true')

    click('Registar uma dívida')
    type('A quem deves?', 'Tio João')
    type('Quanto?', '3 000')
    click('Recebi o dinheiro')
    expect(screen.getByText(/não conta como receita/)).toBeInTheDocument()
    click('Guardar')

    const card = await screen.findByRole('button', { name: /^Tio João/ })
    expect(card).toHaveTextContent('Faltam pagar 3 000 MT de 3 000 MT')
    const total = screen.getByRole('region', { name: 'Total que deves' })
    expect(within(total).getByText('3 000 MT')).toBeInTheDocument()
    const types = (await context.database.transactions.toArray()).map((item) => item.type)
    expect(types).toContain('debt_in')

    fireEvent.click(card)
    type('Quanto pagaste a Tio João?', '1 000')
    click('Registar pagamento')

    expect(await screen.findByText('Faltam pagar 2 000 MT de 3 000 MT')).toBeInTheDocument()
  })

  it('devem-me: emprestar e receber tudo de volta', async () => {
    await setup()
    click('Devem-me')

    click('Registar um empréstimo')
    type('A quem emprestaste?', 'Ana')
    type('Quanto?', '500')
    click('Guardar')

    const total = await screen.findByRole('region', { name: 'Total que te devem' })
    expect(await within(total).findByText('500 MT')).toBeInTheDocument()
    expect(within(total).getByText('Não conta como teu até te devolverem.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Ana/ }))
    click(/^Devolveu tudo/)
    click('Registar devolução')

    expect(await screen.findByRole('heading', { name: 'Recebidas' })).toBeInTheDocument()
    expect(within(total).getByText('0 MT')).toBeInTheDocument()
  })

  it('fiado registado por engano pode ser apagado', async () => {
    const context = await setup()
    click('Registar uma dívida')
    type('A quem deves?', 'Loja do bairro')
    type('Quanto?', '200')
    click('Comprei fiado / a crédito')
    click('Guardar')

    fireEvent.click(await screen.findByRole('button', { name: /^Loja do bairro/ }))
    click('Apagar (registei por engano)')
    click('Sim, apagar')

    expect(await screen.findByText(/Não tens dívidas por pagar/)).toBeInTheDocument()
    expect(await context.database.debts.count()).toBe(0)
  })
})
