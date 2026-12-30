// Corre DENTRO da página (page.evaluate): usa os serviços reais da app, via servidor de
// desenvolvimento do Vite, para criar dados de exemplo (inventados) na base "evermetical".
export async function semearNaPagina() {
  const registo = []
  const passo = async (nome, accao) => {
    try {
      const valor = await accao()
      registo.push(`ok    ${nome}`)
      return valor
    } catch (erro) {
      registo.push(`FALHA ${nome}: ${erro instanceof Error ? erro.message : String(erro)}`)
      return undefined
    }
  }
  const importar = (caminho) => import(/* @vite-ignore */ caminho)

  const { createDatabase } = await importar('/src/data/db/database.ts')
  const catalogo = await importar('/src/domain/onboarding/catalog.ts')
  const onboarding = await importar('/src/domain/services/onboardingService.ts')
  const transaccoes = await importar('/src/domain/services/transactionService.ts')
  const transferencias = await importar('/src/domain/services/transferService.ts')
  const dividas = await importar('/src/domain/services/debtService.ts')
  const xitique = await importar('/src/domain/services/xitiqueService.ts')
  const poupanca = await importar('/src/domain/services/savingsService.ts')
  const orcamento = await importar('/src/domain/services/budgetService.ts')

  const database = createDatabase('evermetical')
  await database.open()
  const contexto = { database, now: () => new Date(), createId: () => crypto.randomUUID() }

  const dia = (deslocamento) => {
    const data = new Date()
    data.setDate(data.getDate() + deslocamento)
    const dois = (n) => String(n).padStart(2, '0')
    return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`
  }
  const mes = dia(0).slice(0, 7)
  const MT = (valor) => Math.round(valor * 100)

  // Primeiro acesso: contas, categorias e distribuição.
  const grupos = catalogo.SUGGESTED_GROUPS
  const escolhidas = grupos.flatMap((grupo) =>
    grupo.categories.slice(0, 4).map((nome) => ({ groupName: grupo.name, name: nome })),
  )
  const valores = [4000, 1500, 6000, 1200, 800, 1000, 700, 500]
  await passo('Primeiro acesso', () =>
    onboarding.completeOnboarding(
      {
        displayName: 'Lidson',
        accounts: [
          { name: 'Carteira', type: 'cash', openingBalance: MT(3500) },
          { name: 'M-Pesa', type: 'mpesa', openingBalance: MT(12800) },
          { name: 'Banco', type: 'bank', openingBalance: MT(45000) },
        ],
        categories: escolhidas,
        assignments: escolhidas.map((categoria, indice) => ({
          categoryName: categoria.name,
          amount: MT(valores[indice % valores.length]),
        })),
      },
      contexto,
    ),
  )

  const contas = await database.accounts.toArray()
  const conta = (nome) => contas.find((item) => item.name === nome) ?? contas[0]
  const categorias = (await database.categories.toArray()).filter((c) => c.type === 'expense')
  const categoria = (nome) => categorias.find((c) => c.name === nome) ?? categorias[0]

  // Receitas e despesas dos últimos dias.
  await passo('Receita: salário', () =>
    transaccoes.recordIncome(
      { accountId: conta('Banco').id, originName: 'Salário', amount: MT(35000), date: dia(-12) },
      contexto,
    ),
  )
  await passo('Receita: biscates', () =>
    transaccoes.recordIncome(
      { accountId: conta('M-Pesa').id, originName: 'Biscates', amount: MT(6000), date: dia(-5) },
      contexto,
    ),
  )
  const despesas = [
    ['Alimentação', 'Carteira', 850, -1, 'Mercado central'],
    ['Transporte', 'Carteira', 120, -1, 'Chapa'],
    ['Alimentação', 'M-Pesa', 1450, -2, 'Compras da semana'],
    ['Comunicação', 'M-Pesa', 300, -3, 'Pacote de dados'],
    ['Energia/Água', 'M-Pesa', 900, -4, 'Credelec'],
    ['Habitação', 'Banco', 6000, -6, 'Renda'],
    ['Saúde', 'Carteira', 450, -7, 'Farmácia'],
    ['Alimentação', 'Carteira', 600, -8, undefined],
    ['Transporte', 'M-Pesa', 700, -9, 'Combustível'],
    ['Educação', 'Banco', 1500, -10, 'Propinas'],
    ['Alimentação', 'Carteira', 380, -11, undefined],
    ['Comunicação', 'Carteira', 100, -13, 'Crédito'],
    ['Transporte', 'Carteira', 150, -15, undefined],
    ['Alimentação', 'M-Pesa', 1100, -18, 'Festa de família'],
  ]
  for (const [nomeCategoria, nomeConta, valor, deslocamento, nota] of despesas) {
    await passo(`Despesa ${nomeCategoria} ${valor}`, () =>
      transaccoes.recordExpense(
        {
          accountId: conta(nomeConta).id,
          categoryId: categoria(nomeCategoria).id,
          amount: MT(valor),
          date: dia(deslocamento),
          ...(nota ? { note: nota } : {}),
        },
        contexto,
      ),
    )
  }
  await passo('Transferência', () =>
    transferencias.recordTransfer(
      {
        sourceAccountId: conta('Banco').id,
        destinationAccountId: conta('Carteira').id,
        amount: MT(2000),
        date: dia(-3),
        note: 'Levantamento',
      },
      contexto,
    ),
  )

  // Ajuste do mês actual (envelope com mais do que o planeado).
  await passo('Distribuição extra', () =>
    orcamento.setAssigned(
      { categoryId: categoria('Alimentação').id, month: mes, amount: MT(5000) },
      contexto,
    ),
  )

  // Dívidas, Xitique e Poupança.
  await passo('Dívida que devo', () =>
    dividas.createDebt(
      {
        direction: 'payable',
        personName: 'Tio Amade',
        amount: MT(5000),
        dueDate: dia(30),
        received: { accountId: conta('M-Pesa').id, date: dia(-9) },
      },
      contexto,
    ),
  )
  await passo('Dívida que me devem', () =>
    dividas.createDebt(
      {
        direction: 'receivable',
        personName: 'Cláudio',
        amount: MT(1500),
        dueDate: dia(15),
        accountId: conta('Carteira').id,
        date: dia(-4),
        note: 'Empréstimo para transporte',
      },
      contexto,
    ),
  )
  await passo('Xitique', () =>
    xitique.createXitique(
      {
        name: 'Xitique da família',
        contributionAmount: MT(1000),
        frequency: 'monthly',
        memberCount: 8,
        startDate: dia(-60),
        myTurn: 3,
      },
      contexto,
    ),
  )
  const desafio = await passo('Desafio de poupança', () =>
    poupanca.createChallenge(
      {
        name: 'Férias em Tofo',
        description: 'Poupar para uma semana de praia.',
        startDate: dia(-20),
        expectedEndDate: dia(100),
        targetAmount: MT(30000),
        mode: 'fixed',
        fixedAmount: MT(500),
      },
      contexto,
    ),
  )
  if (desafio) {
    for (const celula of desafio.cells.slice(0, 7)) {
      await passo(`Depósito ${celula.id.slice(0, 4)}`, () =>
        poupanca.depositToCell(desafio.id, celula.id, { sourceAccountId: conta('Banco').id }, contexto),
      )
    }
  }

  database.close()
  return registo
}
