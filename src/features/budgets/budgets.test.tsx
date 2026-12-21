import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { completeOnboarding } from '../../domain/services/onboardingService'
import { setCategoryTarget } from '../../domain/services/categoryService'
import { recordExpense } from '../../domain/services/transactionService'
import { BudgetsScreen } from './BudgetsScreen'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-orcamentos-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => {
      id += 1
      return `id-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 500000 }],
      categories: [
        { groupName: 'Necessidades', name: 'Alimentação' },
        { groupName: 'Necessidades', name: 'Transporte' },
        { groupName: 'Lazer', name: 'Passeios' },
      ],
      assignments: [
        { categoryName: 'Alimentação', amount: 180000 },
        { categoryName: 'Passeios', amount: 50000 },
      ],
    },
    context,
  )
  return context
}

/** Gasta 2 000 MT em Alimentação (tinha 1 800 MT): fica com −200 MT. */
async function overspendFood(context: ServiceContext) {
  const [carteira] = await context.database.accounts.toArray()
  const alimentacao = (await context.database.categories.toArray()).find(
    (category) => category.name === 'Alimentação',
  )
  await recordExpense(
    {
      accountId: carteira?.id ?? '',
      categoryId: alimentacao?.id ?? '',
      amount: 200000,
      date: '2026-09-26',
    },
    context,
  )
}

function readyToAssign() {
  return within(screen.getByRole('region', { name: 'Por distribuir' }))
}

function row(name: string) {
  return screen.getByRole('button', { name: new RegExp(`^${name}`) })
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

describe('Orçamentos (RF13, D22)', () => {
  it('mostra o Por distribuir e, em cada categoria, só o disponível e o estado', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)

    expect(await screen.findByText('Setembro de 2026')).toBeInTheDocument()
    expect(readyToAssign().getByText('2 700 MT')).toBeInTheDocument()
    expect(row('Alimentação')).toHaveTextContent('1 800 MT')
    expect(row('Alimentação')).toHaveTextContent('Gasto: 0 MT de 1 800 MT')
    expect(row('Transporte')).toHaveTextContent('Ainda sem dinheiro reservado')
    expect(row('Alimentação')).toHaveTextContent('0%')
  })

  it('dar dinheiro a uma categoria tira do Por distribuir', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.change(screen.getByLabelText('Quanto queres reservar para Transporte?'), {
      target: { value: '700' },
    })
    click('Reservar dinheiro')

    expect(await readyToAssign().findByText('2 000 MT')).toBeInTheDocument()
    expect(row('Transporte')).toHaveTextContent('700 MT')
  })

  it('tirar dinheiro devolve-o ao Por distribuir, até ao que a categoria tem', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Passeios/ }))
    click('Retirar')

    const input = screen.getByLabelText('Quanto queres retirar de Passeios?')
    fireEvent.change(input, { target: { value: '600' } })
    expect(screen.getByRole('alert')).toHaveTextContent('Só tens 500 MT em Passeios.')
    expect(screen.getByRole('button', { name: 'Retirar dinheiro' })).toBeDisabled()

    fireEvent.change(input, { target: { value: '500' } })
    click('Retirar dinheiro')

    expect(await readyToAssign().findByText('3 200 MT')).toBeInTheDocument()
    expect(row('Passeios')).toHaveTextContent('Ainda sem dinheiro reservado')
  })

  it('cobre um gasto a mais com o Por distribuir', async () => {
    const context = await setup()
    await overspendFood(context)
    render(<BudgetsScreen context={context} />)

    const alimentacao = await screen.findByRole('button', { name: /^Alimentação/ })
    expect(alimentacao).toHaveTextContent('Faltam 200 MT — gastaste a mais')
    fireEvent.click(alimentacao)
    expect(screen.getByRole('button', { name: 'Cobrir' })).toHaveAttribute('aria-pressed', 'true')

    click(/^Por distribuir/)
    click(/^Cobrir 200\sMT$/)

    expect(await readyToAssign().findByText('2 500 MT')).toBeInTheDocument()
    expect(row('Alimentação')).toHaveTextContent('Gasto:')
  })

  it('cobre um gasto a mais com dinheiro de outra categoria', async () => {
    const context = await setup()
    await overspendFood(context)
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Alimentação/ }))

    click(/^Passeios\s*·/)
    click(/^Cobrir 200\sMT$/)

    expect(await screen.findByText('300 MT')).toBeInTheDocument()
    expect(row('Alimentação')).toHaveTextContent('Gasto:')
    expect(readyToAssign().getByText('2 700 MT')).toBeInTheDocument()
  })

  it('não aceita texto que não é número', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.change(screen.getByLabelText('Quanto queres reservar para Transporte?'), {
      target: { value: 'abc' },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Escreve um valor maior do que zero')
    expect(screen.getByRole('button', { name: 'Reservar dinheiro' })).toBeDisabled()
  })
})

describe('gerir categorias nos Orçamentos', () => {
  it('cria uma categoria nova num grupo, a começar sem dinheiro', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    await screen.findByText('Setembro de 2026')

    click('Novo envelope')
    fireEvent.change(screen.getByPlaceholderText('Ex.: Alimentação'), {
      target: { value: 'Futebol' },
    })
    fireEvent.click(screen.getByText(/Grupo: Necessidades/))
    fireEvent.change(screen.getByLabelText('Escolher grupo'), {
      target: {
        value: (await context.database.categoryGroups.toArray()).find((g) => g.name === 'Lazer')
          ?.id,
      },
    })
    click('Criar envelope')

    expect(await screen.findByRole('button', { name: /^Futebol/ })).toHaveTextContent(
      'Ainda sem dinheiro reservado',
    )
  })

  it('muda o nome de uma categoria', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    click('Mudar nome, ícone ou arquivar')
    fireEvent.change(screen.getByLabelText('Nome da categoria'), {
      target: { value: 'Chapa e táxi' },
    })
    click('Guardar')

    expect(await screen.findByRole('button', { name: /^Chapa e táxi/ })).toBeInTheDocument()
  })

  it('arquiva só uma categoria a 0, com confirmação', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)

    fireEvent.click(await screen.findByRole('button', { name: /^Passeios/ }))
    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    click('Mudar nome, ícone ou arquivar')
    expect(screen.getByText(/Para arquivar, a categoria tem de ficar a 0/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Arquivar categoria' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Transporte/ }))
    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    click('Mudar nome, ícone ou arquivar')
    click('Arquivar categoria')
    click('Sim, arquivar')

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Transporte/ })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('button', { name: /^Passeios/ })).toBeInTheDocument()
  })
})

describe('metas nos Orçamentos', () => {
  it('define uma meta mensal e dá o que falta com um toque', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    expect(screen.getByText(/Sem meta/)).toBeInTheDocument()
    click('Definir meta')
    fireEvent.change(screen.getByLabelText('Quanto precisa por mês?'), {
      target: { value: '600' },
    })
    click('Guardar meta')

    await waitFor(() => expect(row('Transporte')).toHaveTextContent('Faltam 600 MT para a meta'))
    fireEvent.click(row('Transporte'))
    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    expect(screen.getByText('Meta: 600 MT por mês')).toBeInTheDocument()
    click(/^Reservar o que falta para a meta/)
    expect(screen.getByLabelText('Quanto queres reservar para Transporte?')).toHaveValue('600')
    click('Reservar dinheiro')

    expect(await readyToAssign().findByText('2 100 MT')).toBeInTheDocument()
    expect(row('Transporte')).toHaveTextContent('Reservado este mês: 600 MT de 600 MT')
  })

  it('meta até uma data escolhe o mês numa lista e pode ser removida', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Passeios/ }))

    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    click('Definir meta')
    click('Juntar até uma data')
    fireEvent.change(screen.getByLabelText('Quanto queres juntar?'), { target: { value: '3 000' } })
    fireEvent.change(screen.getByLabelText('Até quando?'), { target: { value: '2026-12' } })
    click('Guardar meta')
    await waitFor(() => expect(row('Passeios')).toHaveTextContent('Poupado:'))

    fireEvent.click(await screen.findByRole('button', { name: /^Passeios/ }))
    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    expect(screen.getByText('Meta: 3 000 MT até Dezembro de 2026')).toBeInTheDocument()
    click('Mudar meta')
    click('Remover meta')

    await waitFor(() => expect(row('Passeios')).toHaveTextContent('Gasto:'))
    fireEvent.click(row('Passeios'))
    fireEvent.click(screen.getByText('Meta e definições do envelope'))
    expect(screen.getByText(/Sem meta/)).toBeInTheDocument()
  })
})

describe('novo grupo nos Orçamentos', () => {
  it('cria um grupo com a primeira categoria', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    await screen.findByText('Setembro de 2026')

    fireEvent.click(screen.getByText('Mais opções de organização'))
    click('Novo grupo')
    fireEvent.change(screen.getByLabelText('Nome do grupo'), { target: { value: 'Poupança' } })
    fireEvent.change(screen.getByLabelText('Primeira categoria do grupo'), {
      target: { value: 'Viagem' },
    })
    click('Criar grupo')

    const novoGrupo = await screen.findByText(/^Poupança$/)
    fireEvent.click(novoGrupo)
    expect(row('Viagem')).toHaveTextContent('Ainda sem dinheiro reservado')
    expect(screen.getByRole('button', { name: 'Novo envelope' })).toBeInTheDocument()
  })
})

describe('poupança com meta até uma data', () => {
  async function withSavingGoal() {
    const context = await setup()
    const passeios = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Passeios',
    )
    await setCategoryTarget(
      passeios?.id ?? '',
      { type: 'by_date', amount: 300000, month: '2026-12' },
      context,
    )
    return context
  }

  it('mostra a barra de progresso com quanto já está junto', async () => {
    const context = await withSavingGoal()
    render(<BudgetsScreen context={context} />)

    expect(await screen.findByRole('button', { name: /^Passeios/ })).toHaveTextContent(
      'Poupado: 500 MT de 3 000 MT · 17%',
    )
  })

  it('tirar avisa que a meta fica mais longe e pede confirmação no botão', async () => {
    const context = await withSavingGoal()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Passeios/ }))

    click('Retirar')
    fireEvent.change(screen.getByLabelText('Quanto queres retirar de Passeios?'), {
      target: { value: '100' },
    })
    expect(screen.getByRole('status')).toHaveTextContent('Se retirares, ficas com 400 MT.')
    click('Retirar mesmo assim')

    expect(await readyToAssign().findByText('2 800 MT')).toBeInTheDocument()
  })
})

describe('dar só o que existe (D51)', () => {
  it('não deixa dar mais do que está por distribuir', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Transporte/ }))

    fireEvent.change(screen.getByLabelText('Quanto queres reservar para Transporte?'), {
      target: { value: '3 000' },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Só tens 2 700 MT por distribuir.')
    expect(screen.getByRole('button', { name: 'Reservar dinheiro' })).toBeDisabled()
  })
})

describe('mudar de mês (D53)', () => {
  it('planear o mês seguinte: o dinheiro fica guardado para esse mês', async () => {
    const context = await setup()
    render(<BudgetsScreen context={context} />)
    await screen.findByText('Setembro de 2026')
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeDisabled()

    click('Mês seguinte')
    expect(screen.getByText('Outubro de 2026')).toBeInTheDocument()
    expect(screen.getByText(/Estás a planear Outubro/)).toBeInTheDocument()
    expect(row('Alimentação')).toHaveTextContent('1 800 MT')

    fireEvent.click(row('Transporte'))
    fireEvent.change(screen.getByLabelText('Quanto queres reservar para Transporte?'), {
      target: { value: '100' },
    })
    click('Reservar dinheiro')
    expect(await readyToAssign().findByText('2 600 MT')).toBeInTheDocument()
    expect(row('Transporte')).toHaveTextContent('100 MT')

    click('Voltar a Setembro')
    expect(screen.getByText('Setembro de 2026')).toBeInTheDocument()
    expect(row('Transporte')).toHaveTextContent('0 MT')
    const assignments = await context.database.monthlyAssignments.toArray()
    expect(assignments.map((item) => [item.month, item.amount])).toContainEqual(['2026-10', 10000])
  })

  it('um mês que já passou é só para consultar', async () => {
    const context = await setup()
    const [carteira] = await context.database.accounts.toArray()
    const alimentacao = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Alimentação',
    )
    await recordExpense(
      {
        accountId: carteira?.id ?? '',
        categoryId: alimentacao?.id ?? '',
        amount: 5000,
        date: '2026-08-20',
      },
      context,
    )
    render(<BudgetsScreen context={context} />)
    await screen.findByText('Setembro de 2026')

    click('Mês anterior')
    expect(screen.getByText('Agosto de 2026')).toBeInTheDocument()
    expect(screen.getByText(/já passou: é só para consultar/)).toBeInTheDocument()
    fireEvent.click(row('Alimentação'))
    expect(screen.queryByRole('button', { name: 'Reservar dinheiro' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeDisabled()
  })
})
