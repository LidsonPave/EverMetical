import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { HomeScreen } from '../dashboard/HomeScreen'
import { OnboardingFlow } from './OnboardingFlow'

let counter = 0
function testContext(): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-ui-onboarding-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function goToCategories() {
  click('Começar')
  click('Saltar')
  type(/Carteira/, '2 000')
  type('M-Pesa', '3000')
  click('Continuar')
}

describe('primeiro acesso — ecrãs (D47)', () => {
  it('percorre o fluxo e grava tudo ao concluir', async () => {
    const context = testContext()
    const onComplete = vi.fn()
    render(<OnboardingFlow onComplete={onComplete} context={context} />)

    click('Começar')
    type('O teu nome', 'Lidson')
    click('Continuar')
    type(/Carteira/, '2 000')
    type('M-Pesa', '3000')
    expect(screen.getByText('5 000 MT')).toBeInTheDocument()
    click('Continuar')

    expect(screen.getByRole('button', { name: 'Escolhe pelo menos uma categoria' })).toBeDisabled()
    click('Alimentação')
    click('Transporte')
    expect(screen.getByRole('button', { name: 'Alimentação' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    click('Continuar')

    type('Alimentação', '1 800')
    type('Transporte', '700')
    expect(screen.getByText('2 500 MT')).toBeInTheDocument()
    click('Concluir')

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(await context.database.accounts.count()).toBe(2)
    expect(await context.database.categories.count()).toBe(2)
    expect(await context.database.settings.get('app')).toMatchObject({
      onboardingCompleted: true,
      displayName: 'Lidson',
    })
  })

  it('as categorias começam desmarcadas e podem ser desmarcadas', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} />)
    goToCategories()

    const alimentacao = screen.getByRole('button', { name: 'Alimentação' })
    expect(alimentacao).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(alimentacao)
    expect(alimentacao).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(alimentacao)
    expect(alimentacao).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Nenhuma categoria escolhida')).toBeInTheDocument()
  })

  it('"Ajuda-me a escolher" marca sugestões que continuam editáveis', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} />)
    goToCategories()

    click(/Ajuda-me a escolher/)
    expect(screen.getByText('1 de 3')).toBeInTheDocument()
    click('Salário')
    click('De momento, não tenho entradas regulares')
    expect(screen.getByRole('button', { name: 'Salário' })).toHaveAttribute('aria-pressed', 'false')
    click('Continuar')

    click('Comida e mercado')
    click('Sair, passear, comer fora')
    click('Continuar')

    click('Para uma emergência')
    click('Ver sugestões')

    expect(
      screen.getByRole('heading', {
        name: 'Estas são as categorias que parecem fazer sentido para ti',
      }),
    ).toBeInTheDocument()
    for (const name of ['Alimentação', 'Comer fora', 'Passeios', 'Fundo de emergência']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
    }
    expect(screen.getByRole('button', { name: 'Transporte' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    click('Passeios')
    expect(screen.getByRole('button', { name: 'Passeios' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('saltar as perguntas não sugere nada', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} />)
    goToCategories()

    click(/Ajuda-me a escolher/)
    click('Saltar pergunta')
    click('Comida e mercado')
    click('Saltar pergunta')
    click('Saltar pergunta')

    expect(screen.getByText('Nenhuma categoria escolhida')).toBeInTheDocument()
  })

  it('não avança com um valor que não é número', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} />)
    click('Começar')
    click('Saltar')
    type(/Carteira/, 'abc')

    expect(screen.getByRole('alert')).toHaveTextContent('Escreve só números')
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })
})

describe('Início depois do primeiro acesso (RF23)', () => {
  it('mostra o Por distribuir e o próximo passo', async () => {
    const context = testContext()
    await completeOnboarding(
      {
        accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
        categories: [{ groupName: 'Necessidades', name: 'Alimentação' }],
        assignments: [{ categoryName: 'Alimentação', amount: 300000 }],
      },
      context,
    )

    render(
      <MemoryRouter>
        <HomeScreen context={context} />
      </MemoryRouter>,
    )

    expect(await screen.findByText('2 000 MT')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /^Ainda tens 2\s000\sMT por distribuir\.$/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Distribuir dinheiro' })).toHaveAttribute(
      'href',
      '/orcamentos',
    )
    expect(screen.getByText('Próximo passo: dar uma missão a este dinheiro.')).toBeInTheDocument()
    expect(
      screen.getByText('Abre os Orçamentos: tocas numa categoria e dás-lhe dinheiro.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Primeiros passos: 2 de 4')).toBeInTheDocument()
  })
})
