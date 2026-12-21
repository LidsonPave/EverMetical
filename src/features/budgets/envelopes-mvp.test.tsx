import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { completeOnboarding } from '../../domain/services/onboardingService'
import type { ServiceContext } from '../../domain/services/context'
import { BudgetsScreen } from './BudgetsScreen'

let seq = 0
async function createContext(): Promise<ServiceContext> {
  seq += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-envelopes-v211-${seq}`),
    now: () => new Date('2026-10-18T10:00:00'),
    createId: () => `id-${++id}`,
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
      categories: [{ groupName: 'Necessidades', name: 'Alimentação' }],
      assignments: [],
    },
    context,
  )
  return context
}

describe('EverMetical 2.1.1: envelopes e metas visíveis', () => {
  it('mostra Novo envelope e cria um envelope com saldo inicial zero', async () => {
    const context = await createContext()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Novo envelope' }))
    fireEvent.change(screen.getByPlaceholderText('Ex.: Alimentação'), {
      target: { value: 'Transporte' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Criar envelope' }))
    expect(await screen.findByRole('button', { name: /^Transporte/ })).toHaveTextContent(
      'Ainda sem dinheiro reservado',
    )
  })

  it('permite criar uma meta ligada a um envelope, sem duplicar dinheiro', async () => {
    const context = await createContext()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Metas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nova meta' }))
    fireEvent.change(screen.getByPlaceholderText('Ex.: Comprar computador'), {
      target: { value: 'Computador' },
    })
    fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '30000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar meta' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Computador/ })).toBeInTheDocument(),
    )
    expect(
      (await context.database.categories.toArray()).find((c) => c.name === 'Computador')
        ?.targetAmount,
    ).toBe(3000000)
    expect((await context.database.monthlyAssignments.toArray()).length).toBe(0)
  })
})
