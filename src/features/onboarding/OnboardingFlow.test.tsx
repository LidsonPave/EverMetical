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
  click('Configuração detalhada')
  click('Saltar')
  type(/Carteira/, '2 000')
  type('M-Pesa', '3000')
  click('Continuar')
}

describe('primeiro acesso — ecrãs (D47)', () => {
  it('permite concluir sem escolher nenhuma categoria (D68)', async () => {
    const context = testContext()
    const onComplete = vi.fn()
    render(<OnboardingFlow onComplete={onComplete} context={context} />)

    goToCategories()
    click('Concluir sem categorias')

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(await context.database.accounts.count()).toBe(2)
    expect(await context.database.categories.count()).toBe(0)
    expect(await context.database.settings.get('app')).toMatchObject({ onboardingCompleted: true })
  })

  it('depois da apresentação inicial começa logo na configuração, sem repetir as boas-vindas', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} skipWelcome />)
    expect(screen.queryByText(/mais organizado/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument()
  })

  it('depois da apresentação, a configuração detalhada continua acessível e volta à preparação rápida', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} skipWelcome />)
    click('Configuração detalhada')
    expect(screen.queryByText(/Vamos começar pelo básico/)).not.toBeInTheDocument()
    click('Voltar')
    expect(screen.getByText(/Vamos começar pelo básico/)).toBeInTheDocument()
  })

  it('as boas-vindas não mostram valores inventados', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} />)
    expect(screen.queryByText(/12\s750/)).not.toBeInTheDocument()
    expect(screen.queryByText(/12%/)).not.toBeInTheDocument()
    expect(screen.getByText(/mais organizado/)).toBeInTheDocument()
  })

  it('percorre o fluxo e grava tudo ao concluir', async () => {
    const context = testContext()
    const onComplete = vi.fn()
    render(<OnboardingFlow onComplete={onComplete} context={context} />)

    click('Configuração detalhada')
    type('O teu nome', 'Lidson')
    click('Continuar')
    type(/Carteira/, '2 000')
    type('M-Pesa', '3000')
    expect(screen.getByText('5 000 MT')).toBeInTheDocument()
    click('Continuar')

    expect(screen.getByRole('button', { name: 'Concluir sem categorias' })).toBeEnabled()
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
    click('Configuração detalhada')
    click('Saltar')
    type(/Carteira/, 'abc')

    expect(screen.getByRole('alert')).toHaveTextContent('Escreve só números')
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })
})

describe('primeiro acesso com a Evi (EVI §9, DE1)', () => {
  it('"Quero ajuda": a Evi pergunta, mostra o resumo e só grava ao confirmar', async () => {
    const context = testContext()
    const onComplete = vi.fn()
    render(<OnboardingFlow onComplete={onComplete} context={context} />)
    goToCategories()
    click('Alimentação')
    click('Transporte')
    click('Continuar')

    click('Quero ajuda')
    expect(screen.getByText(/Quanto precisas para Alimentação/)).toBeInTheDocument()
    type('Valor para Alimentação', '1 500')
    click('Reservar')
    expect(screen.getByRole('region', { name: 'Distribuição' })).toHaveTextContent(
      /Falta distribuir\s*3\s500\sMT/,
    )
    click('Nada agora')

    const summary = screen.getByRole('region', { name: 'Resumo' })
    expect(summary).toHaveTextContent(/Alimentação\s*1\s500\sMT/)
    expect(summary).toHaveTextContent(/Fica 3\s500\sMT por distribuir/)
    expect(onComplete).not.toHaveBeenCalled()
    expect(await context.database.accounts.count()).toBe(0)

    click('Confirmar e concluir')
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    const assignments = await context.database.monthlyAssignments.toArray()
    expect(assignments.map((item) => item.amount)).toEqual([150000])
  })

  it('"Prefiro fazer sozinho" deixa só os campos', () => {
    render(<OnboardingFlow onComplete={vi.fn()} context={testContext()} />)
    goToCategories()
    click('Alimentação')
    click('Continuar')
    click('Prefiro fazer sozinho')
    expect(screen.queryByRole('button', { name: 'Quero ajuda' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Alimentação')).toBeInTheDocument()
  })
})

describe('Início simplificado depois do primeiro acesso', () => {
  it('mostra o total e permite registar sem obrigar a distribuir o dinheiro', async () => {
    const context = testContext()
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
        <HomeScreen context={context} />
      </MemoryRouter>,
    )
    expect(await screen.findByText('5 000 MT')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nova despesa' })).toHaveAttribute('href', '/adicionar')
    expect(screen.getByText('Ainda não tens movimentos.')).toBeInTheDocument()
  })
})

describe('primeiro acesso rápido do MVP', () => {
  it('cria uma carteira e as categorias essenciais sem distribuir dinheiro', async () => {
    const context = testContext()
    const onComplete = vi.fn()
    render(<OnboardingFlow onComplete={onComplete} context={context} />)
    click('Começar')
    type('Como te chamas? (opcional)', 'Ana')
    click('M-Pesa')
    type('Quanto tens agora? (opcional)', '1250')
    click(/Entrar no EverMetical/)
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(await context.database.accounts.count()).toBe(1)
    expect((await context.database.accounts.toArray())[0]).toMatchObject({ type: 'mpesa' })
    expect(await context.database.categories.count()).toBeGreaterThanOrEqual(5)
    expect(await context.database.monthlyAssignments.count()).toBe(0)
    expect(await context.database.settings.get('app')).toMatchObject({
      onboardingCompleted: true,
      displayName: 'Ana',
    })
  })
})
