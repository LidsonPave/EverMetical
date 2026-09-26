import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { recordExpense } from '../../domain/services/transactionService'
import { HomeScreen } from './HomeScreen'

describe('Início com avisos e últimos movimentos (D49, RF14)', () => {
  it('mostra o que precisa de atenção, o total e os últimos movimentos', async () => {
    let id = 0
    const context: ServiceContext = {
      database: createDatabase('evermetical-ui-inicio-1'),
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
        assignments: [{ categoryName: 'Alimentação', amount: 180000 }],
      },
      context,
    )
    const [carteira] = await context.database.accounts.toArray()
    const [alimentacao] = await context.database.categories.toArray()
    await recordExpense(
      {
        accountId: carteira?.id ?? '',
        categoryId: alimentacao?.id ?? '',
        amount: 200000,
        date: '2026-09-26',
        note: 'Mercado',
      },
      context,
    )

    render(
      <MemoryRouter>
        <HomeScreen context={context} />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Precisa de atenção')).toBeInTheDocument()
    expect(screen.getByText('Alimentação: gastaste 200 MT a mais.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cobrir' })).toHaveAttribute('href', '/orcamentos')
    const total = screen.getByRole('region', { name: 'Total nas contas' })
    expect(within(total).getByText('3 000 MT')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Últimos movimentos' })).toBeInTheDocument()
    expect(screen.getByText('−2 000 MT')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todos' })).toHaveAttribute('href', '/movimentos')
  })
})
