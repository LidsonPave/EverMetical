import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { recordExpense, recordIncome } from '../../domain/services/transactionService'
import { AddTransactionScreen, EditTransactionScreen } from './AddTransactionScreen'
import { TransactionsScreen } from './TransactionsScreen'

let counter = 0
async function setup(accounts: 'uma' | 'duas' = 'duas'): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-movimentos-${counter}`),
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
        ...(accounts === 'duas'
          ? [{ name: 'M-Pesa', type: 'mpesa' as const, openingBalance: 300000 }]
          : []),
      ],
      categories: [
        { groupName: 'Necessidades', name: 'Alimentação' },
        { groupName: 'Necessidades', name: 'Transporte' },
      ],
      assignments: [{ categoryName: 'Alimentação', amount: 180000 }],
    },
    context,
  )
  return context
}

function renderAt(context: ServiceContext, path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>Início</h1> },
      { path: '/movimentos', element: <TransactionsScreen context={context} /> },
      { path: '/adicionar', element: <AddTransactionScreen context={context} /> },
      { path: '/editar/:id', element: <EditTransactionScreen context={context} /> },
    ],
    { initialEntries: ['/', path], initialIndex: 1 },
  )
  render(<RouterProvider router={router} />)
}

async function countExpenses(context: ServiceContext): Promise<number> {
  const all = await context.database.transactions.toArray()
  return all.filter((transaction) => transaction.type === 'expense').length
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('registar despesa (UX_FLOWS)', () => {
  it('regista a despesa e mostra-a na lista de movimentos', async () => {
    const context = await setup()
    renderAt(context, '/adicionar')

    expect(await screen.findByRole('heading', { name: 'Novo movimento' })).toBeInTheDocument()
    expect(screen.getByLabelText('Valor')).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Registar despesa' })).toBeDisabled()
    expect(screen.getByText('Falta: o valor, a categoria, a conta.')).toBeInTheDocument()

    type('Valor', '350')
    click('Alimentação')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Depois desta despesa ficam 1 450 MT em Alimentação.',
    )
    click(/^Carteira/)
    click('Data e nota')
    type('Nota (opcional)', 'Mercado')
    click('Registar despesa')

    expect(await screen.findByRole('heading', { name: 'Histórico' })).toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Esta é a tua primeira despesa\. Alimentação ficou com 1\s450\sMT disponíveis\./,
    )
    expect(await screen.findByText('Alimentação')).toBeInTheDocument()
    expect(screen.getByText('−350 MT')).toBeInTheDocument()
    expect(screen.getByText('−350 MT')).toHaveClass('text-rose-400')
    expect(
      screen.getByText('−350 MT').closest('li')?.querySelector('[data-direction]'),
    ).toHaveAttribute('data-direction', 'out')
    expect(screen.getByText('Carteira · Mercado')).toBeInTheDocument()

    expect(await countExpenses(context)).toBe(1)
  })

  it('avisa quando a despesa passa o disponível da categoria, sem impedir', async () => {
    const context = await setup()
    renderAt(context, '/adicionar')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    click('Alimentação')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tens 1 800 MT disponíveis em Alimentação.',
    )
    type('Valor', '2 000')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Alimentação fica com −200 MT. Podes cobrir com dinheiro de outra categoria em Orçamentos.',
    )
    click(/^M-Pesa/)
    expect(screen.getByRole('button', { name: 'Registar despesa' })).toBeEnabled()
  })

  it('não aceita um valor que não é número', async () => {
    const context = await setup()
    renderAt(context, '/adicionar')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    type('Valor', 'abc')
    expect(screen.getByRole('alert')).toHaveTextContent('Escreve um valor maior do que zero')
  })

  it('uma data futura fica nos agendados e ainda não conta (DN3)', async () => {
    const context = await setup()
    renderAt(context, '/adicionar')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    type('Valor', '100')
    click('Transporte')
    click(/^Carteira/)
    click('Data e nota')
    type('Data', '2026-10-05')
    expect(screen.getByText(/Data futura/)).toBeInTheDocument()
    click('Registar despesa')

    expect(await screen.findByText('Agendados — ainda não contam')).toBeInTheDocument()
    expect(screen.getByText('5 de Outubro · Carteira')).toBeInTheDocument()
  })

  it('"Fechar" volta ao ecrã anterior sem gravar', async () => {
    const context = await setup()
    renderAt(context, '/adicionar')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    click('Fechar')

    expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument()
    expect(await countExpenses(context)).toBe(0)
  })
})

describe('registar receita (D47 §4)', () => {
  it('a origem sugerida só é criada ao registar; a receita entra no Por distribuir', async () => {
    const context = await setup('uma')
    renderAt(context, '/adicionar?tipo=receita')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    expect(screen.getByRole('button', { name: 'Receita' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^Carteira/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText(/entra no Por distribuir/)).toBeInTheDocument()
    expect(await context.database.categories.where('type').equals('income').count()).toBe(0)

    type('Valor', '1 500')
    click('Biscates')
    click('Registar receita')

    expect(await screen.findByRole('status')).toHaveTextContent(
      /O dinheiro entrou\. Tens 4\s700\sMT por distribuir/,
    )
    expect(await screen.findByText('Biscates')).toBeInTheDocument()
    expect(screen.getByText('+1 500 MT')).toBeInTheDocument()
    const origins = await context.database.categories.where('type').equals('income').toArray()
    expect(origins.map((origin) => origin.name)).toEqual(['Biscates'])
  })

  it('"Outra" pede o nome da origem', async () => {
    const context = await setup('uma')
    renderAt(context, '/adicionar?tipo=receita')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    type('Valor', '300')
    click('Outra')
    expect(screen.getByText('Falta: a origem.')).toBeInTheDocument()
    type('Nome da origem', 'Venda de roupa')
    click('Registar receita')

    expect(await screen.findByText('Venda de roupa')).toBeInTheDocument()
  })
})

describe('transferir entre contas (RF07)', () => {
  it('muda o dinheiro de conta e aparece nos movimentos', async () => {
    const context = await setup()
    renderAt(context, '/adicionar?tipo=transferencia')
    await screen.findByRole('heading', { name: 'Novo movimento' })

    expect(screen.getByRole('button', { name: 'Transferência' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    type('Valor', '1 000')
    fireEvent.click(
      within(screen.getByRole('group', { name: 'De que conta sai?' })).getByRole('button', {
        name: /^M-Pesa/,
      }),
    )
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Para que conta vai?' })).getByRole('button', {
        name: /^Carteira/,
      }),
    )
    click('Transferir')

    expect(await screen.findByRole('status')).toHaveTextContent(
      /Passaram 1\s000\sMT de M-Pesa para Carteira\. O orçamento fica igual\./,
    )
    expect(await screen.findByText('M-Pesa → Carteira')).toBeInTheDocument()
    expect(await context.database.transfers.count()).toBe(1)
  })
})

describe('corrigir e apagar movimentos (RF09, RF10)', () => {
  async function withExpense() {
    const context = await setup()
    const accounts = await context.database.accounts.toArray()
    const categories = await context.database.categories.toArray()
    await recordExpense(
      {
        accountId: accounts[0]?.id ?? '',
        categoryId: categories.find((category) => category.name === 'Alimentação')?.id ?? '',
        amount: 35000,
        date: '2026-09-26',
      },
      context,
    )
    return context
  }

  it('tocar num movimento abre-o já preenchido e guarda a correcção', async () => {
    const context = await withExpense()
    renderAt(context, '/movimentos')
    fireEvent.click(await screen.findByRole('link', { name: /^Alimentação/ }))

    expect(await screen.findByRole('heading', { name: 'Corrigir movimento' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Tipo' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Valor')).toHaveValue('350')
    expect(screen.getByRole('button', { name: 'Alimentação' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    type('Valor', '400')
    click('Guardar correcção')

    expect(await screen.findByText(/Movimento corrigido/)).toBeInTheDocument()
    expect(await screen.findByText('−400 MT')).toBeInTheDocument()
    expect(await countExpenses(context)).toBe(1)
  })

  it('apagar pede confirmação e só depois apaga', async () => {
    const context = await withExpense()
    renderAt(context, '/movimentos')
    fireEvent.click(await screen.findByRole('link', { name: /^Alimentação/ }))
    await screen.findByRole('heading', { name: 'Corrigir movimento' })

    click('Apagar movimento')
    expect(screen.getByRole('alertdialog', { name: 'Apagar movimento' })).toBeInTheDocument()
    click('Não apagar')
    expect(await countExpenses(context)).toBe(1)

    click('Apagar movimento')
    click('Sim, apagar')

    expect(await screen.findByText(/Movimento apagado/)).toBeInTheDocument()
    expect(screen.queryByText('Alimentação')).not.toBeInTheDocument()
    expect(await countExpenses(context)).toBe(0)
  })

  it('o saldo inicial não abre para corrigir', async () => {
    const context = await setup()
    renderAt(context, '/movimentos')

    expect(await screen.findAllByText('Saldo inicial')).not.toHaveLength(0)
    expect(screen.queryByRole('link', { name: /^Saldo inicial/ })).not.toBeInTheDocument()
  })
})

describe('procurar e filtrar movimentos (RF08)', () => {
  it('procura pela nota e filtra por tipo e conta', async () => {
    const context = await setup()
    const accounts = await context.database.accounts.toArray()
    const carteira = accounts.find((account) => account.name === 'Carteira')
    const mpesa = accounts.find((account) => account.name === 'M-Pesa')
    const alimentacao = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Alimentação',
    )
    await recordExpense(
      {
        accountId: carteira?.id ?? '',
        categoryId: alimentacao?.id ?? '',
        amount: 35000,
        date: '2026-09-26',
        note: 'Mercado Xipamanine',
      },
      context,
    )
    await recordIncome(
      { accountId: mpesa?.id ?? '', originName: 'Biscates', amount: 150000, date: '2026-09-26' },
      context,
    )
    renderAt(context, '/movimentos')
    expect(await screen.findByText('Biscates')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Procurar movimentos'), {
      target: { value: 'xipamanine' },
    })
    expect(screen.getByText('1 movimento')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Alimentação/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Biscates/ })).not.toBeInTheDocument()

    click('Limpar filtros')
    click('Filtros')
    click('Receitas')
    expect(screen.getByRole('link', { name: /^Biscates/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Alimentação/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument()

    click('Todos')
    fireEvent.change(screen.getByLabelText('Conta'), { target: { value: carteira?.id ?? '' } })
    expect(screen.getByRole('link', { name: /^Alimentação/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Biscates/ })).not.toBeInTheDocument()
  })
})
