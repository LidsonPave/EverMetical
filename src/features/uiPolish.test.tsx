import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../data/db/database'
import type { EviMessage } from '../domain/evi/types'
import type { ServiceContext } from '../domain/services/context'
import { completeOnboarding } from '../domain/services/onboardingService'
import { setCategoryTarget, setGoalRealized } from '../domain/services/categoryService'
import { BudgetsScreen } from './budgets/BudgetsScreen'
import { EviCard } from './evi/EviCard'
import { AddTransactionScreen } from './transactions/AddTransactionScreen'

let count = 0
async function contextWithPhone(): Promise<ServiceContext> {
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-polish-${++count}`),
    now: () => new Date('2026-10-21T10:00:00'),
    createId: (() => {
      let i = 0
      return () => `polish-${++i}`
    })(),
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 400000 }],
      categories: [{ groupName: 'Economias', name: 'Telefone' }],
      assignments: [{ categoryName: 'Telefone', amount: 400000 }],
    },
    context,
  )
  const phone = (await context.database.categories.toArray()).find(
    (item) => item.name === 'Telefone',
  )!
  await setCategoryTarget(phone.id, { type: 'by_date', amount: 400000, month: '2027-01' }, context)
  return context
}

describe('interface simples antes do lançamento (2.6.2)', () => {
  it('mostra só os grupos de metas com conteúdo; conquistas não ficam perdidas entre secções vazias', async () => {
    const context = await contextWithPhone()
    const phone = (await context.database.categories.toArray()).find(
      (item) => item.name === 'Telefone',
    )!
    await setGoalRealized(phone.id, true, context)
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Metas' }))
    const done = within(screen.getByRole('region', { name: 'Realizadas' }))
    expect(done.getByRole('button', { name: 'Telefone, objectivo realizado' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Por concluir' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Atingidas' })).not.toBeInTheDocument()
    expect(screen.queryByText('Nenhuma')).not.toBeInTheDocument()
  })

  it('Evi apresenta identidade de assistente sem alterar a mensagem e deixa fechar dicas', () => {
    const message: EviMessage = {
      id: 'ui-polish-evi',
      kind: 'tip',
      tone: 'neutral',
      text: ['Ainda tens envelopes por organizar.'],
      actions: [],
      repeat: 'always',
    }
    const dismissed: string[] = []
    render(<EviCard message={message} onDismiss={(item) => dismissed.push(item.id)} />)
    const evi = screen.getByRole('region', { name: 'Evi' })
    expect(within(evi).getByText('A tua assistente')).toBeInTheDocument()
    expect(evi.querySelector('img')).toHaveAttribute('src', '/evi-mascote.png')
    expect(within(evi).getByText('Ainda tens envelopes por organizar.')).toBeInTheDocument()
    fireEvent.click(within(evi).getByRole('button', { name: 'Fechar dica' }))
    expect(dismissed).toEqual(['ui-polish-evi'])
  })

  it('explica o SMS no registo, sem exigir um passo adicional para descobrir a função', async () => {
    const context = await contextWithPhone()
    render(
      <MemoryRouter>
        <AddTransactionScreen context={context} />
      </MemoryRouter>,
    )
    const sms = await screen.findByRole('link', { name: 'Importar SMS' })
    expect(sms).toHaveAttribute('href', '/colar-sms')
    expect(screen.getByText(/Importa-o para preencher o movimento/)).toBeInTheDocument()
  })
})
