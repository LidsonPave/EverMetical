import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { AccountsScreen } from './AccountsScreen'

describe('Contas (RF04)', () => {
  it('mostra o total e o saldo de cada conta', async () => {
    let id = 0
    const context: ServiceContext = {
      database: createDatabase('evermetical-ui-contas-1'),
      now: () => new Date('2026-09-26T10:00:00'),
      createId: () => {
        id += 1
        return `id-${id}`
      },
    }
    await completeOnboarding(
      {
        accounts: [
          { name: 'Carteira', type: 'cash', openingBalance: 500000 },
          { name: 'M-Pesa', type: 'mpesa', openingBalance: 300000 },
        ],
        categories: [{ groupName: 'Necessidades', name: 'Alimentação' }],
        assignments: [],
      },
      context,
    )

    render(
      <MemoryRouter>
        <AccountsScreen context={context} />
      </MemoryRouter>,
    )

    const total = await screen.findByRole('region', { name: 'Total nas contas' })
    expect(within(total).getByText('8 000 MT')).toBeInTheDocument()
    const items = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(items).toEqual(['Carteira5 000 MT', 'M-Pesa3 000 MT'])
    expect(screen.getByRole('link', { name: 'Transferir entre contas' })).toHaveAttribute(
      'href',
      '/adicionar?tipo=transferencia',
    )
  })
})

describe('Adicionar conta (RF04)', () => {
  it('cria a conta com o saldo actual, que entra no Por distribuir', async () => {
    let id = 0
    const context: ServiceContext = {
      database: createDatabase('evermetical-ui-contas-2'),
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
        <AccountsScreen context={context} />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Carteira')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Transferir entre contas' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }))
    fireEvent.click(screen.getByRole('button', { name: 'M-Pesa' }))
    expect(screen.getByLabelText('Nome')).toHaveValue('M-Pesa')
    fireEvent.change(screen.getByLabelText('Quanto tens agora nesta conta?'), {
      target: { value: '3 000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    const total = screen.getByRole('region', { name: 'Total nas contas' })
    expect(await within(total).findByText('8 000 MT')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Transferir entre contas' })).toBeInTheDocument()
    const opening = (await context.database.transactions.toArray()).filter(
      (transaction) => transaction.type === 'opening_balance',
    )
    expect(opening.map((transaction) => transaction.amount)).toEqual([500000, 300000])
  })
})

describe('Corrigir saldo (RO-11)', () => {
  it('tocar numa conta permite corrigir o saldo com um ajuste', async () => {
    let id = 0
    const context: ServiceContext = {
      database: createDatabase('evermetical-ui-contas-3'),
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
        <AccountsScreen context={context} />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: /^Carteira/ }))
    const input = screen.getByLabelText('Quanto tens realmente em Carteira?')
    expect(input).toHaveValue('5000')
    expect(screen.getByRole('button', { name: 'Corrigir saldo' })).toBeDisabled()

    fireEvent.change(input, { target: { value: '4 800' } })
    expect(screen.getByText(/Ajuste de/)).toHaveTextContent('Ajuste de −200 MT.')
    expect(screen.getByText(/Ajuste de/)).toHaveTextContent('Este valor sai do Por distribuir.')
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir saldo' }))

    const total = screen.getByRole('region', { name: 'Total nas contas' })
    expect(await within(total).findByText('4 800 MT')).toBeInTheDocument()
    const adjustments = (await context.database.transactions.toArray()).filter(
      (transaction) => transaction.type === 'adjustment',
    )
    expect(adjustments.map((transaction) => transaction.amount)).toEqual([-20000])
  })
})

describe('Editar nomes de contas antigas', () => {
  it('permite remover "de teste" no ecrã sem afectar os movimentos', async () => {
    let nextId = 0
    const context: ServiceContext = {
      database: createDatabase('evermetical-ui-contas-rename-29'),
      now: () => new Date('2026-10-21T10:00:00'),
      createId: () => `edit-id-${++nextId}`,
    }
    await completeOnboarding(
      {
        accounts: [{ name: 'Carteira de teste', type: 'cash', openingBalance: 500000 }],
        categories: [{ groupName: 'Necessidades', name: 'Alimentação' }],
        assignments: [],
      },
      context,
    )
    const before = await context.database.transactions.toArray()
    render(
      <MemoryRouter>
        <AccountsScreen context={context} />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Carteira de teste/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Alterar nome' }))
    fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Carteira' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nome' }))
    expect(await screen.findByText('Carteira')).toBeInTheDocument()
    expect(await context.database.transactions.toArray()).toEqual(before)
  })
})
