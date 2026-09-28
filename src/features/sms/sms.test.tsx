import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { createAccount } from '../../domain/services/accountService'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { confirmSmsImport, prepareSms } from '../../domain/services/smsImportService'
import { TransactionsScreen } from '../transactions/TransactionsScreen'
import { PasteSmsScreen } from './PasteSmsScreen'

/** Textos [sintético]: parser genérico, não o formato real de nenhum operador. */
const CREDELEC = 'M-Pesa: Compra de Credelec 500,00MT em 27/09/2026. Ref REF128ABC.'
const RECEIVED = 'M-Pesa: Recebeste 2.000,00MT de NOME em 27/09/2026. Ref REF123ABC.'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-sms-${counter}`),
    now: () => new Date('2026-09-28T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 100000 }],
      categories: [
        { groupName: 'Necessidades', name: 'Alimentação' },
        { groupName: 'Necessidades', name: 'Energia/Água' },
      ],
      assignments: [],
    },
    context,
  )
  await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 300000 }, context)
  return context
}

function renderPaste(context: ServiceContext) {
  const router = createMemoryRouter(
    [
      { path: '/movimentos', element: <TransactionsScreen context={context} /> },
      { path: '/colar-sms', element: <PasteSmsScreen context={context} /> },
      { path: '/adicionar', element: <h1>Novo movimento</h1> },
    ],
    { initialEntries: ['/movimentos', '/colar-sms'], initialIndex: 1 },
  )
  render(<RouterProvider router={router} />)
}

async function paste(text: string) {
  fireEvent.change(await screen.findByLabelText('SMS'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Ler SMS' }))
}

async function expenses(context: ServiceContext) {
  return (await context.database.transactions.toArray()).filter((item) => item.type === 'expense')
}

/** Duas escolhas iguais confirmadas (D61) pelo mesmo caminho da app: preparar → confirmar. */
async function learnTwice(context: ServiceContext, categoryName: string) {
  const [category] = (await context.database.categories.toArray()).filter(
    (item) => item.name === categoryName,
  )
  const [mpesa] = (await context.database.accounts.toArray()).filter(
    (item) => item.type === 'mpesa',
  )
  for (const ref of ['REF901AAA', 'REF902AAA']) {
    const prepared = await prepareSms(CREDELEC.replace('REF128ABC', ref), context)
    await confirmSmsImport(
      {
        kind: 'expense',
        amount: 50000,
        accountId: mpesa?.id ?? '',
        categoryId: category?.id ?? '',
        date: '2026-09-27',
        provider: 'mpesa',
        refHash: prepared.refHash,
        learning: { extraction: prepared.proposal.extraction, answeredKind: false },
      },
      context,
    )
  }
  return category?.id ?? ''
}

describe('Colar SMS (D59)', () => {
  it('interpreta, mostra a proposta e só grava ao confirmar', async () => {
    const context = await setup()
    renderPaste(context)
    await paste(CREDELEC)

    expect(await screen.findByRole('status')).toHaveTextContent(
      /Parece que compraste energia no valor de 500\sMT\./,
    )
    const form = screen.getByRole('form', { name: 'Rever movimento' })
    expect(within(form).getByLabelText(/^Valor/)).toHaveValue('500')
    expect(within(form).getByRole('button', { name: 'Despesa', pressed: true })).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'M-Pesa', pressed: true })).toBeInTheDocument()
    expect(
      within(form).getByRole('button', { name: 'Energia/Água', pressed: true }),
    ).toBeInTheDocument()
    expect(await expenses(context)).toHaveLength(0)

    fireEvent.click(within(form).getByRole('button', { name: 'Confirmar movimento' }))

    expect(await screen.findByRole('heading', { name: 'Movimentos' })).toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Energia\/Água ficou 500\sMT abaixo de zero/,
    )
    const [expense] = await expenses(context)
    expect(expense).toMatchObject({ amount: -50000, date: '2026-09-27', imported: { via: 'sms' } })
  })

  it('dinheiro recebido: a Evi pergunta; "Recebi dinheiro" pede a origem', async () => {
    const context = await setup()
    renderPaste(context)
    await paste(RECEIVED)

    const question = await screen.findByRole('region', { name: 'Pergunta da Evi' })
    expect(question).toHaveTextContent(/Foi entre duas contas tuas ou recebeste dinheiro/)
    fireEvent.click(within(question).getByRole('button', { name: 'Recebi dinheiro' }))

    const form = screen.getByRole('form', { name: 'Rever movimento' })
    expect(within(form).getByText('Falta: a origem.')).toBeInTheDocument()
    fireEvent.change(within(form).getByLabelText('Outra origem'), { target: { value: 'Biscates' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Confirmar movimento' }))

    // Espera pelos Movimentos: antes disso, a frase da Evi do SMS ainda está no ecrã.
    expect(await screen.findByRole('heading', { name: 'Movimentos' })).toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent(/O dinheiro entrou/)
    const incomes = (await context.database.transactions.toArray()).filter(
      (item) => item.type === 'income',
    )
    expect(incomes).toHaveLength(1)
    expect(incomes[0]?.amount).toBe(200000)
  })

  it('rejeitar não grava nada', async () => {
    const context = await setup()
    renderPaste(context)
    await paste(CREDELEC)
    fireEvent.click(await screen.findByRole('button', { name: 'Rejeitar' }))

    expect(await screen.findByRole('heading', { name: 'Movimentos' })).toBeInTheDocument()
    expect(await expenses(context)).toHaveLength(0)
  })

  it('o mesmo SMS outra vez: avisa e não deixa registar', async () => {
    const context = await setup()
    const prepared = await prepareSms(CREDELEC, context)
    await confirmSmsImport(
      {
        kind: 'expense',
        amount: 50000,
        accountId: prepared.proposal.accountId.value ?? '',
        categoryId: prepared.proposal.categoryId.value ?? '',
        date: '2026-09-27',
        provider: 'mpesa',
        refHash: prepared.refHash,
      },
      context,
    )
    renderPaste(context)
    await paste(CREDELEC)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Já registaste este movimento ontem. Não o registo outra vez.',
    )
    expect(screen.queryByRole('button', { name: 'Confirmar movimento' })).not.toBeInTheDocument()
  })

  it('SMS que não é de dinheiro: diz isso e oferece o registo manual', async () => {
    const context = await setup()
    renderPaste(context)
    await paste('O teu codigo de verificacao e 123456.')

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Este SMS não é um movimento de dinheiro.',
    )
    expect(screen.getByRole('link', { name: 'Registar manualmente' })).toHaveAttribute(
      'href',
      '/adicionar',
    )
  })

  it('13: a sugestão aprendida vem escolhida, diz porquê e continua editável', async () => {
    const context = await setup()
    await learnTwice(context, 'Alimentação')
    const before = (await expenses(context)).length
    renderPaste(context)
    await paste(CREDELEC)

    const form = await screen.findByRole('form', { name: 'Rever movimento' })
    expect(
      within(form).getByRole('button', { name: 'Alimentação', pressed: true }),
    ).toBeInTheDocument()
    expect(within(form).getByText('Com base nas tuas escolhas anteriores.')).toBeInTheDocument()
    // Nada gravado só por haver uma preferência.
    expect(await expenses(context)).toHaveLength(before)

    fireEvent.click(within(form).getByRole('button', { name: 'Energia/Água' }))
    expect(
      within(form).getByRole('button', { name: 'Energia/Água', pressed: true }),
    ).toBeInTheDocument()
    expect(within(form).queryByText('Com base nas tuas escolhas anteriores.')).toBeNull()

    fireEvent.click(within(form).getByRole('button', { name: 'Confirmar movimento' }))
    expect(await screen.findByRole('heading', { name: 'Movimentos' })).toBeInTheDocument()
    const energia = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Energia/Água',
    )
    const chosen = (await expenses(context)).filter((item) => item.categoryId === energia?.id)
    expect(chosen).toHaveLength(1)
    expect(await expenses(context)).toHaveLength(before + 1)
  })
})
