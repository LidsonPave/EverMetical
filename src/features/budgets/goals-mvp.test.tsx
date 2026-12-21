import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { setCategoryTarget } from '../../domain/services/categoryService'
import type { ServiceContext } from '../../domain/services/context'
import { BudgetsScreen } from './BudgetsScreen'
import { suggestEnvelopeIcon, getEnvelopeIcon } from './envelopeIcons'

let counter = 0
async function makeContext(): Promise<ServiceContext> {
  const context: ServiceContext = {
    database: createDatabase(`evermetical-goals-ui-v23-${++counter}`),
    now: () => new Date('2026-10-18T10:00:00'),
    createId: (() => {
      let n = 0
      return () => `id-${++n}`
    })(),
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
      categories: [{ groupName: 'Economias', name: 'Telefone' }],
      assignments: [],
    },
    context,
  )
  const category = (await context.database.categories.toArray()).find(
    (item) => item.name === 'Telefone',
  )!
  await setCategoryTarget(
    category.id,
    { type: 'by_date', amount: 2000000, month: '2027-01' },
    context,
  )
  return context
}

describe('EverMetical v2.3: metas claras e ícones', () => {
  it('mostra um círculo com percentagem real sem modificar dinheiro', async () => {
    const context = await makeContext()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Metas' }))
    const progressbar = await screen.findByRole('progressbar', {
      name: 'Progresso da meta Telefone',
    })
    expect(progressbar).toHaveAttribute('aria-valuenow', '0')
    // A barra está visível por baixo do círculo (não é apenas para leitores de ecrã).
    expect(progressbar).toHaveClass('h-2')
    expect(progressbar).not.toHaveClass('sr-only')
    expect(progressbar.firstElementChild).toHaveStyle({ width: '0%' })
    expect(screen.getByRole('button', { name: /^Telefone, 0%/ })).toHaveTextContent(
      /Faltam\s+20\s+000\s+MT/,
    )
    expect(await context.database.monthlyAssignments.toArray()).toHaveLength(0)
  })

  it('permite criar meta com ícone escolhido, incluindo um nome invulgar', async () => {
    const context = await makeContext()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Metas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nova meta' }))
    fireEvent.change(screen.getByPlaceholderText('Ex.: Comprar computador'), {
      target: { value: 'Projecto muito especial' },
    })
    fireEvent.click(screen.getByText('Ícone', { exact: false, selector: 'summary .grow' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ícone Câmara' }))
    fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '2000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar meta' }))
    await waitFor(async () => {
      const category = (await context.database.categories.toArray()).find(
        (c) => c.name === 'Projecto muito especial',
      )
      expect(category?.icon).toBe('camera')
      expect(category?.targetAmount).toBe(200000)
    })
    expect(
      await screen.findByRole('button', { name: /^Projecto muito especial, 0%/ }),
    ).toBeInTheDocument()
  })

  it('sugere Telefone e usa um ícone genérico para nomes desconhecidos', () => {
    expect(suggestEnvelopeIcon('Comprar telefone')).toBe('smartphone')
    expect(suggestEnvelopeIcon('Algo inventado', true)).toBe('target')
    expect(getEnvelopeIcon('chave-desconhecida', 'Algo inventado', false)).toBeTruthy()
  })
})
