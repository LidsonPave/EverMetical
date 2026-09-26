import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { XitiqueScreen } from './XitiqueScreen'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-xitique-${counter}`),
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
      <XitiqueScreen context={context} />
    </MemoryRouter>,
  )
  await screen.findByText(/Ainda não tens grupos/)
  return context
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

/** Cria "Colegas": 1 000 MT por mês, 3 pessoas, a começar hoje. */
function createGroup(turn: string) {
  click('Novo grupo de Xitique')
  type('Nome do grupo', 'Colegas')
  type('Quanto pagas em cada volta?', '1 000')
  type(/^Quantas pessoas/, '3')
  type('Qual é a tua vez de receber?', turn)
}

describe('Xitique (RF16, D24)', () => {
  it('criar um grupo e pagar a quota da 1.ª volta', async () => {
    const context = await setup()
    createGroup('2')
    expect(screen.getByText(/Recebes/)).toHaveTextContent(
      'Recebes 3 000 MT na 2.ª volta — 26 de Outubro.',
    )
    click('Criar grupo')

    const card = await screen.findByRole('button', { name: /^Colegas/ })
    expect(card).toHaveTextContent('pagaste 0 de 3')
    expect(card).toHaveTextContent('Recebes 3 000 MT na 2.ª volta')
    expect(card).toHaveTextContent('Próxima quota: Hoje')

    fireEvent.click(card)
    const [first] = screen.getAllByRole('button', { name: 'Paguei' })
    if (!first) throw new Error('Sem botão Paguei')
    fireEvent.click(first)
    click('Confirmar')

    expect(await screen.findByRole('button', { name: /pagaste 1 de 3/ })).toBeInTheDocument()
    const expenses = (await context.database.transactions.toArray()).filter(
      (item) => item.type === 'expense',
    )
    expect(expenses).toHaveLength(1)
    expect(expenses[0]).toMatchObject({ amount: -100000, source: { module: 'xitique', round: 1 } })
  })

  it('recebi na minha vez: entra como recebimento do Xitique', async () => {
    const context = await setup()
    createGroup('1')
    click('Criar grupo')

    fireEvent.click(await screen.findByRole('button', { name: /^Colegas/ }))
    click(/^Recebi os 3\s000\sMT da minha vez$/)
    expect(screen.getByLabelText('Quanto recebeste?')).toHaveValue('3000')
    click('Confirmar')

    expect(
      await screen.findByRole('button', { name: /Já recebeste 3\s000\sMT\./ }),
    ).toBeInTheDocument()
    const payouts = (await context.database.transactions.toArray()).filter(
      (item) => item.type === 'xitique_payout',
    )
    expect(payouts).toHaveLength(1)
    expect(payouts[0]?.amount).toBe(300000)
  })

  it('apagar um grupo criado por engano', async () => {
    const context = await setup()
    createGroup('')
    click('Criar grupo')

    const card = await screen.findByRole('button', { name: /^Colegas/ })
    expect(card).toHaveTextContent('Ainda não sabes a tua vez.')
    fireEvent.click(card)
    click('Apagar (criei por engano)')
    click('Sim, apagar')

    expect(await screen.findByText(/Ainda não tens grupos/)).toBeInTheDocument()
    expect(await context.database.xitiqueGroups.count()).toBe(0)
  })
})
