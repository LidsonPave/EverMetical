import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import {
  createChallenge,
  depositToCell,
  type CreateChallengeInput,
} from '../../domain/services/savingsService'
import { ChallengeHistoryScreen } from './ChallengeHistoryScreen'
import { ChallengeScreen } from './ChallengeScreen'
import { SavingsScreen } from './SavingsScreen'

let counter = 0

async function prepare(
  openingBalance = 500000,
): Promise<{ context: ServiceContext; walletId: string }> {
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
  const [wallet] = await context.database.accounts.toArray()
  if (!wallet) throw new Error('sem conta')
  return { context, walletId: wallet.id }
}

function show(context: ServiceContext, path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/mais/poupanca" element={<SavingsScreen context={context} />} />
        <Route path="/mais/poupanca/:id" element={<ChallengeScreen context={context} />} />
        <Route
          path="/mais/poupanca/:id/historico"
          element={<ChallengeHistoryScreen context={context} />}
        />
      </Routes>
    </MemoryRouter>,
  )
}

async function setup(openingBalance?: number): Promise<ServiceContext> {
  const { context } = await prepare(openingBalance)
  show(context, '/mais/poupanca')
  await screen.findByText(/Ainda não tens desafios activos/)
  return context
}

const MT = '\u00a0MT'
const progressive55: CreateChallengeInput = {
  name: 'Moto',
  targetAmount: 5500,
  mode: 'progressive',
  startDate: '2026-12-18',
}

/** Abre directamente um desafio criado pelo serviço, com alguns quadrados já pagos. */
async function openChallenge(
  plan: CreateChallengeInput,
  options: { paid?: number[]; balance?: number } = {},
) {
  const { context, walletId } = await prepare(options.balance)
  const challenge = await createChallenge(plan, context)
  for (const index of options.paid ?? []) {
    const cell = challenge.cells[index]
    if (cell) {
      await depositToCell(challenge.id, cell.id, { sourceAccountId: walletId }, context)
    }
  }
  show(context, `/mais/poupanca/${challenge.id}`)
  await screen.findByRole('heading', { name: plan.name })
  return { context, challenge, walletId }
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

const cellButton = (number: number, amount: string, state: 'pendente' | 'pago') =>
  screen.getByRole('button', { name: `Quadrado ${number}, ${amount}${MT}, ${state}` })

const SEARCH = 'Procurar quadrado por número ou valor'

describe('criar um desafio', () => {
  it('mostra a grelha com todos os quadrados pendentes', async () => {
    const context = await setup()
    click('Novo desafio')
    type('Nome do desafio', 'Moto')
    type('Meta', '55')
    expect(screen.getByText(/10 quadrados, de 1\sMT até 10\sMT/)).toBeInTheDocument()
    click('Criar desafio')
    await screen.findByRole('heading', { name: 'Moto' })

    expect(screen.getAllByRole('button', { name: /, pendente$/ })).toHaveLength(10)
    expect(screen.getByRole('progressbar', { name: 'Progresso do desafio' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    )
    expect(await context.database.savingsChallenges.count()).toBe(1)
    expect(await context.database.transfers.count()).toBe(0)
  })
})

describe('depositar na janela inferior', () => {
  it('seleccionar um quadrado abre logo a confirmação, com saldo e o que fica depois', async () => {
    await openChallenge(progressive55)

    fireEvent.click(cellButton(3, '3', 'pendente'))

    const sheet = screen.getByRole('dialog', { name: `Quadrado 3 · 3${MT}` })
    expect(within(sheet).getByText('Saldo disponível')).toBeInTheDocument()
    expect(within(sheet).getByText(`4\u00a0997${MT}`)).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: `Depositar 3${MT}` })).toBeEnabled()
    expect(within(sheet).getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
    // A grelha continua no mesmo sítio, por baixo.
    expect(screen.getAllByRole('button', { name: /, pendente$/ })).toHaveLength(10)
  })

  it('confirmar passa o dinheiro, fecha a janela e dá feedback', async () => {
    const { context } = await openChallenge(progressive55)
    fireEvent.click(cellButton(3, '3', 'pendente'))

    click(`Depositar 3${MT}`)

    expect(await screen.findByRole('button', { name: `Quadrado 3, 3${MT}, pago` })).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText(`Quadrado 3 pago · 3${MT}`)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progresso do desafio' })).toHaveAttribute(
      'aria-valuenow',
      '5',
    )
    const transfers = await context.database.transfers.toArray()
    expect(transfers).toHaveLength(1)
    expect(transfers[0]).toMatchObject({ amount: 300, source: { module: 'savings' } })
  })

  it('cancelar, fechar com X ou com Esc não mexe nos saldos', async () => {
    const { context } = await openChallenge(progressive55)

    fireEvent.click(cellButton(3, '3', 'pendente'))
    click('Cancelar')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(cellButton(4, '4', 'pendente'))
    click('Fechar')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(cellButton(5, '5', 'pendente'))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(await context.database.transfers.count()).toBe(0)
    expect(await context.database.savingsDeposits.count()).toBe(0)
  })

  it('sem saldo suficiente o botão de depositar fica desactivado', async () => {
    await openChallenge(progressive55, { balance: 200 })

    fireEvent.click(cellButton(3, '3', 'pendente'))

    const sheet = screen.getByRole('dialog')
    expect(within(sheet).getByText('Falta para este quadrado')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: `Depositar 3${MT}` })).toBeDisabled()
  })

  it('vários depósitos seguidos, sem sair do desafio', async () => {
    const { context } = await openChallenge(progressive55)

    for (const [number, amount] of [
      [1, '1'],
      [2, '2'],
      [3, '3'],
    ] as const) {
      fireEvent.click(cellButton(number, amount, 'pendente'))
      click(`Depositar ${amount}${MT}`)
      await screen.findByRole('button', { name: `Quadrado ${number}, ${amount}${MT}, pago` })
    }

    expect(await context.database.savingsDeposits.count()).toBe(3)
    expect(screen.getByText(/3 pagos · 7 pendentes/)).toBeInTheDocument()
  })

  it('tocar num quadrado pago mostra o depósito e permite estornar', async () => {
    const { context } = await openChallenge(progressive55, { paid: [2] })

    fireEvent.click(cellButton(3, '3', 'pago'))
    expect(screen.getByRole('dialog', { name: `Quadrado 3 · 3${MT}` })).toBeInTheDocument()
    click('Estornar este depósito')
    click('Sim, estornar')

    expect(
      await screen.findByRole('button', { name: `Quadrado 3, 3${MT}, pendente` }),
    ).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await context.database.transfers.count()).toBe(2)
    const [deposit] = await context.database.savingsDeposits.toArray()
    expect(deposit?.status).toBe('reversed')
    expect(screen.getByText(/Carteira · estornado/)).toBeInTheDocument()
  })
})

describe('procurar e filtrar quadrados', () => {
  const fixed25: CreateChallengeInput = {
    name: 'Fundo',
    targetAmount: 10000,
    mode: 'fixed',
    fixedAmount: 2500,
    startDate: '2026-12-18',
  }

  it('por valor mostra todos os quadrados com esse valor', async () => {
    await openChallenge(fixed25, { paid: [0] })

    type(SEARCH, '25')

    expect(screen.getAllByRole('button', { name: /^Quadrado \d, 25\sMT/ })).toHaveLength(4)
    expect(screen.getByText(/4 quadrados encontrados: 3 pendentes e 1 pago/)).toBeInTheDocument()

    click(/^Pendentes/)
    expect(screen.getAllByRole('button', { name: /^Quadrado \d, 25\sMT/ })).toHaveLength(3)
  })

  it('por número e com "MT" a seguir ao valor', async () => {
    await openChallenge(progressive55)

    type(SEARCH, '7')
    expect(screen.getAllByRole('button', { name: /^Quadrado \d+, / })).toHaveLength(1)
    expect(cellButton(7, '7', 'pendente')).toBeInTheDocument()

    type(SEARCH, '10 MT')
    expect(cellButton(10, '10', 'pendente')).toBeInTheDocument()
  })

  it('sem resultados explica que só se deposita nos quadrados do desafio', async () => {
    await openChallenge(progressive55)

    type(SEARCH, '999')

    expect(screen.getByText(/Nenhum quadrado encontrado/)).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Quadrado \d+, / })).toHaveLength(0)
  })

  it('filtra por pendentes e pagos e limpa a pesquisa', async () => {
    await openChallenge(progressive55, { paid: [0, 1] })

    click(/^Pagos/)
    expect(screen.getAllByRole('button', { name: /, pago$/ })).toHaveLength(2)
    expect(screen.queryAllByRole('button', { name: /, pendente$/ })).toHaveLength(0)

    click(/^Pendentes/)
    expect(screen.getAllByRole('button', { name: /, pendente$/ })).toHaveLength(8)

    click(/^Todos/)
    expect(screen.getAllByRole('button', { name: /^Quadrado \d+, / })).toHaveLength(10)

    type(SEARCH, '5')
    click('Limpar a pesquisa')
    expect(screen.getAllByRole('button', { name: /^Quadrado \d+, / })).toHaveLength(10)
  })

  it('depositar a partir de um resultado da pesquisa', async () => {
    const { context } = await openChallenge(progressive55)

    type(SEARCH, '6')
    fireEvent.click(cellButton(6, '6', 'pendente'))
    click(`Depositar 6${MT}`)

    await screen.findByRole('button', { name: `Quadrado 6, 6${MT}, pago` })
    expect(await context.database.savingsDeposits.count()).toBe(1)
  })
})

describe('histórico', () => {
  it('o painel mostra só os 3 mais recentes e o histórico completo mostra todos', async () => {
    const { challenge } = await openChallenge(progressive55, { paid: [0, 1, 2, 3, 4] })

    const panel = screen.getByRole('region', { name: 'Histórico de depósitos' })
    expect(within(panel).getAllByRole('button')).toHaveLength(3)
    fireEvent.click(within(panel).getByRole('link', { name: 'Ver todo o histórico (5)' }))

    await screen.findByRole('heading', { name: 'Histórico' })
    expect(screen.getAllByRole('button', { name: /^Quadrado \d+/ })).toHaveLength(5)
    expect(screen.getByRole('link', { name: challenge.name })).toBeInTheDocument()
  })

  it('no histórico completo também se consulta e estorna', async () => {
    const { context } = await openChallenge(progressive55, { paid: [0, 1, 2, 3] })
    fireEvent.click(screen.getByRole('link', { name: 'Ver todo o histórico (4)' }))
    await screen.findByRole('heading', { name: 'Histórico' })

    fireEvent.click(screen.getByRole('button', { name: /^Quadrado 2/ }))
    expect(screen.getByRole('dialog', { name: `Quadrado 2 · 2${MT}` })).toBeInTheDocument()
    click('Estornar este depósito')
    click('Sim, estornar')

    await screen.findByText(`Depósito de 2${MT} estornado`)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await context.database.savingsDeposits.count()).toBe(4)
    const statuses = (await context.database.savingsDeposits.toArray()).map((item) => item.status)
    expect(statuses.filter((status) => status === 'reversed')).toHaveLength(1)
  })
})

describe('gerir', () => {
  it('um desafio com depósitos não se apaga, só se arquiva', async () => {
    await openChallenge(progressive55, { paid: [0] })

    click('Gerir')
    expect(screen.queryByRole('button', { name: /Apagar/ })).not.toBeInTheDocument()
    click('Arquivar desafio')
    expect(await screen.findByText(/Desafio arquivado\. Desarquiva-o/)).toBeInTheDocument()
  })
})
