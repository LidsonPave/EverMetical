import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { ChallengeScreen } from './ChallengeScreen'
import { SavingsScreen } from './SavingsScreen'

let counter = 0
async function setup(openingBalance = 500000): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-poupanca-${counter}`),
    now: () => new Date('2026-12-18T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance }],
      categories: [{ groupName: 'Necessidades', name: 'Alimentação' }],
      assignments: [],
    },
    context,
  )
  render(
    <MemoryRouter initialEntries={['/mais/poupanca']}>
      <Routes>
        <Route path="/mais/poupanca" element={<SavingsScreen context={context} />} />
        <Route path="/mais/poupanca/:id" element={<ChallengeScreen context={context} />} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByText(/Ainda não tens desafios activos/)
  return context
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

/** Cria "Moto": meta de 55 MT, modo progressivo (10 quadrados: 1, 2, 3… 10 MT). */
async function createMoto() {
  click('Novo desafio')
  type('Nome do desafio', 'Moto')
  type('Meta', '55')
  expect(screen.getByText(/10 quadrados, de 1\sMT até 10\sMT/)).toBeInTheDocument()
  click('Criar desafio')
  await screen.findByRole('heading', { name: 'Moto' })
}

describe('Desafios de Poupança', () => {
  it('criar um desafio mostra a grelha com todos os quadrados pendentes', async () => {
    const context = await setup()
    await createMoto()

    expect(screen.getAllByRole('button', { name: /, pendente$/ })).toHaveLength(10)
    expect(screen.getByRole('button', { name: /^Quadrado 10, 10\sMT, pendente$/ })).toBeVisible()
    expect(screen.getByRole('progressbar', { name: 'Progresso do desafio' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    )
    expect(await context.database.savingsChallenges.count()).toBe(1)
    expect(await context.database.transfers.count()).toBe(0)
  })

  it('depositar num quadrado passa o dinheiro para a poupança e pinta o quadrado', async () => {
    const context = await setup()
    await createMoto()

    fireEvent.click(screen.getByRole('button', { name: /^Quadrado 3, 3\sMT, pendente$/ }))
    expect(screen.getByText(/depois do depósito ficam 4\s997\sMT/)).toBeInTheDocument()
    click(/^Depositar 3\sMT$/)

    expect(
      await screen.findByRole('button', { name: /^Quadrado 3, 3\sMT, pago$/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progresso do desafio' })).toHaveAttribute(
      'aria-valuenow',
      '5',
    )
    const transfers = await context.database.transfers.toArray()
    expect(transfers).toHaveLength(1)
    expect(transfers[0]).toMatchObject({ amount: 300, source: { module: 'savings' } })
    expect(await context.database.savingsDeposits.count()).toBe(1)
  })

  it('sem saldo suficiente o botão de depositar fica desactivado', async () => {
    await setup(200)
    await createMoto()

    fireEvent.click(screen.getByRole('button', { name: /^Quadrado 3, 3\sMT, pendente$/ }))
    expect(screen.getByText(/faltam 1\sMT para este quadrado/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Depositar 3\sMT$/ })).toBeDisabled()
  })

  it('estornar devolve o dinheiro, mantém o histórico e liberta o quadrado', async () => {
    const context = await setup()
    await createMoto()
    fireEvent.click(screen.getByRole('button', { name: /^Quadrado 3, 3\sMT, pendente$/ }))
    click(/^Depositar 3\sMT$/)
    fireEvent.click(await screen.findByRole('button', { name: /^Quadrado 3, 3\sMT, pago$/ }))

    click('Estornar este depósito')
    click('Sim, estornar')

    expect(
      await screen.findByRole('button', { name: /^Quadrado 3, 3\sMT, pendente$/ }),
    ).toBeInTheDocument()
    expect(await context.database.transfers.count()).toBe(2)
    const [deposit] = await context.database.savingsDeposits.toArray()
    expect(deposit?.status).toBe('reversed')
    expect(screen.getByText(/estornado/)).toBeInTheDocument()
  })

  it('um desafio com depósitos não se apaga, só se arquiva', async () => {
    await setup()
    await createMoto()
    fireEvent.click(screen.getByRole('button', { name: /^Quadrado 1, 1\sMT, pendente$/ }))
    click(/^Depositar 1\sMT$/)
    await screen.findByRole('button', { name: /^Quadrado 1, 1\sMT, pago$/ })

    click('Gerir')
    expect(screen.queryByRole('button', { name: /Apagar/ })).not.toBeInTheDocument()
    click('Arquivar desafio')
    expect(await screen.findByText(/Desafio arquivado\. Desarquiva-o/)).toBeInTheDocument()
  })
})
