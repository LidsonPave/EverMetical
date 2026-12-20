// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createDatabase } from '../../data/db/database'
import type { Centavos } from '../money'
import { createAccount } from './accountService'
import { exportBackup, openBackup, restoreBackup } from './backupService'
import type { ServiceContext } from './context'
import {
  archiveChallenge,
  createChallenge,
  deleteChallenge,
  depositToCell,
  editCustomCells,
  loadSavings,
  replaceChallengePlan,
  reverseDeposit,
  SAVINGS_ACCOUNT_NAME,
  unarchiveChallenge,
  updateChallengeDetails,
} from './savingsService'
import { deleteTransfer, recordTransfer, updateTransfer } from './transferService'
import { summarizeChallenge } from '../savings/savingsSummary'

const mt = (value: number): Centavos => Math.round(value * 100)

let counter = 0
function newContext(): ServiceContext {
  counter += 1
  let id = 0
  return {
    database: createDatabase(`evermetical-poupanca-${counter}`),
    now: () => new Date('2026-12-18T10:00:00'),
    createId: () => {
      id += 1
      return `id-${counter}-${id}`
    },
  }
}

async function setup(openingBalance = mt(2000)) {
  const context = newContext()
  const carteira = await createAccount({ name: 'Carteira', type: 'cash', openingBalance }, context)
  return { context, carteira }
}

const START = '2026-12-18'

const fixed = (target: number, each: number, name = 'Moto') => ({
  name,
  targetAmount: mt(target),
  mode: 'fixed' as const,
  fixedAmount: mt(each),
  startDate: START,
})

async function balances(context: ServiceContext) {
  return (await loadSavings(context)).balances
}

describe('criar desafios', () => {
  it('modo A: soma exacta e cores guardadas', async () => {
    const { context } = await setup()
    const challenge = await createChallenge(
      { name: 'Moto', targetAmount: mt(10000), mode: 'progressive', startDate: START },
      context,
    )
    expect(challenge.cells).toHaveLength(140)
    expect(challenge.cells.reduce((total, cell) => total + cell.amount, 0)).toBe(mt(10000))
    expect(challenge.cells.every((cell) => cell.color >= 0 && cell.color < 6)).toBe(true)
  })

  it('modo B: aceita soma abaixo da meta e recusa acima', async () => {
    const { context } = await setup()
    const challenge = await createChallenge(
      {
        name: 'Livre',
        targetAmount: mt(1000),
        mode: 'custom',
        customAmounts: [mt(100), mt(250)],
        startDate: START,
      },
      context,
    )
    expect(challenge.cells.map((cell) => cell.amount)).toEqual([mt(100), mt(250)])
    await expect(
      createChallenge(
        {
          name: 'Demais',
          targetAmount: mt(300),
          mode: 'custom',
          customAmounts: [mt(200), mt(200)],
          startDate: START,
        },
        context,
      ),
    ).rejects.toThrow(/mais do que a meta/)
  })

  it('modo C: o último quadrado leva o que falta', async () => {
    const { context } = await setup()
    const challenge = await createChallenge(fixed(1000, 300), context)
    expect(challenge.cells.map((cell) => cell.amount)).toEqual([mt(300), mt(300), mt(300), mt(100)])
  })

  it('valida nome, meta e datas', async () => {
    const { context } = await setup()
    await expect(createChallenge({ ...fixed(1000, 100), name: '  ' }, context)).rejects.toThrow()
    await expect(createChallenge(fixed(0, 100), context)).rejects.toThrow()
    await expect(
      createChallenge({ ...fixed(1000, 100), expectedEndDate: '2026-01-01' }, context),
    ).rejects.toThrow(/antes do início/)
  })

  it('cria a conta de poupança uma só vez, mesmo com vários desafios', async () => {
    const { context } = await setup()
    await createChallenge(fixed(1000, 100, 'Um'), context)
    await createChallenge(fixed(500, 100, 'Dois'), context)
    const accounts = (await loadSavings(context)).accounts.filter(
      (account) => account.name === SAVINGS_ACCOUNT_NAME,
    )
    expect(accounts).toHaveLength(1)
  })

  it('criar não mexe em dinheiro', async () => {
    const { context, carteira } = await setup()
    await createChallenge(fixed(1000, 100), context)
    expect((await balances(context)).get(carteira.id)).toBe(mt(2000))
    expect(await context.database.transfers.count()).toBe(0)
  })
})

describe('depositar', () => {
  it('passa o dinheiro da carteira para a poupança, sem mudar o total', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')

    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )

    const after = await balances(context)
    expect(after.get(carteira.id)).toBe(mt(1900))
    expect(after.get(challenge.savingsAccountId)).toBe(mt(100))
    expect([...after.values()].reduce((a, b) => a + b, 0)).toBe(mt(2000))

    const transfer = await context.database.transfers.get(deposit.transferId)
    expect(transfer).toMatchObject({
      amount: mt(100),
      sourceAccountId: carteira.id,
      destinationAccountId: challenge.savingsAccountId,
      source: { module: 'savings', refId: challenge.id, cellId: cell.id },
    })
    expect(deposit).toMatchObject({ status: 'active', activeCellId: cell.id, amount: mt(100) })
  })

  it('recusa quando o saldo não chega, sem deixar rasto', async () => {
    const { context, carteira } = await setup(mt(50))
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')

    await expect(
      depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context),
    ).rejects.toThrow(/Saldo insuficiente/)
    expect(await context.database.transfers.count()).toBe(0)
    expect(await context.database.savingsDeposits.count()).toBe(0)
    expect((await balances(context)).get(carteira.id)).toBe(mt(50))
  })

  it('não deixa pagar o mesmo quadrado duas vezes', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)

    await expect(
      depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context),
    ).rejects.toThrow(/já está pago/)
    expect((await balances(context)).get(carteira.id)).toBe(mt(1900))
    expect(await context.database.transfers.count()).toBe(1)
  })

  it('dois depósitos ao mesmo tempo no mesmo quadrado: só um passa', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')

    const results = await Promise.allSettled([
      depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context),
      depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(await context.database.savingsDeposits.count()).toBe(1)
    expect((await balances(context)).get(carteira.id)).toBe(mt(1900))
  })

  it('o índice único impede dois depósitos activos no mesmo quadrado', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )

    await expect(
      context.database.savingsDeposits.add({ ...deposit, id: 'copia' }),
    ).rejects.toThrow()
  })

  it('recusa conta de origem inválida e desafios arquivados', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')

    await expect(
      depositToCell(
        challenge.id,
        cell.id,
        { sourceAccountId: challenge.savingsAccountId },
        context,
      ),
    ).rejects.toThrow()
    await expect(
      depositToCell(challenge.id, cell.id, { sourceAccountId: 'nao-existe' }, context),
    ).rejects.toThrow()

    await archiveChallenge(challenge.id, context)
    await expect(
      depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context),
    ).rejects.toThrow(/arquivado/)
    await unarchiveChallenge(challenge.id, context)
    await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)
  })

  it('várias contas: escolhe-se de onde sai o dinheiro', async () => {
    const { context, carteira } = await setup()
    const mpesa = await createAccount(
      { name: 'M-Pesa', type: 'mpesa', openingBalance: mt(500) },
      context,
    )
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')

    await depositToCell(challenge.id, cell.id, { sourceAccountId: mpesa.id }, context)

    const after = await balances(context)
    expect(after.get(mpesa.id)).toBe(mt(400))
    expect(after.get(carteira.id)).toBe(mt(2000))
  })

  it('conclui o desafio quando todos os quadrados estão pagos', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(300, 100), context)
    for (const cell of challenge.cells) {
      await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)
    }
    const data = await loadSavings(context)
    const summary = summarizeChallenge(
      challenge,
      data.deposits.filter((deposit) => deposit.challengeId === challenge.id),
    )
    expect(summary).toMatchObject({ completed: true, percent: 100, saved: mt(300), remaining: 0 })
    expect(data.balances.get(challenge.savingsAccountId)).toBe(mt(300))
  })

  it('vários desafios ao mesmo tempo têm progressos independentes', async () => {
    const { context, carteira } = await setup()
    const one = await createChallenge(fixed(1000, 100, 'Um'), context)
    const two = await createChallenge(fixed(500, 50, 'Dois'), context)
    const a = one.cells[0]
    const b = two.cells[0]
    const c = two.cells[1]
    if (!a || !b || !c) throw new Error('sem quadrados')
    await depositToCell(one.id, a.id, { sourceAccountId: carteira.id }, context)
    await depositToCell(two.id, b.id, { sourceAccountId: carteira.id }, context)
    await depositToCell(two.id, c.id, { sourceAccountId: carteira.id }, context)

    const data = await loadSavings(context)
    const progress = (id: string, plan: typeof one) =>
      summarizeChallenge(
        plan,
        data.deposits.filter((deposit) => deposit.challengeId === id),
      ).saved
    expect(progress(one.id, one)).toBe(mt(100))
    expect(progress(two.id, two)).toBe(mt(100))
    expect(data.balances.get(one.savingsAccountId)).toBe(mt(200))
  })
})

describe('estornar', () => {
  it('devolve o dinheiro, guarda o histórico e liberta o quadrado', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )

    const reversed = await reverseDeposit(deposit.id, {}, context)

    expect(reversed.status).toBe('reversed')
    expect(reversed.activeCellId).toBeUndefined()
    const after = await balances(context)
    expect(after.get(carteira.id)).toBe(mt(2000))
    expect(after.get(challenge.savingsAccountId)).toBe(0)
    expect(await context.database.transfers.count()).toBe(2)
    expect(await context.database.savingsDeposits.count()).toBe(1)
    const back = await context.database.transfers.get(reversed.reversalTransferId ?? '')
    expect(back?.source).toMatchObject({ module: 'savings', reversal: true })

    // O quadrado volta a poder ser pago, e conta uma só vez.
    await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)
    const data = await loadSavings(context)
    expect(
      summarizeChallenge(
        challenge,
        data.deposits.filter((item) => item.challengeId === challenge.id),
      ).saved,
    ).toBe(mt(100))
  })

  it('não estorna duas vezes', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )
    await reverseDeposit(deposit.id, {}, context)
    await expect(reverseDeposit(deposit.id, {}, context)).rejects.toThrow(/já foi estornado/)
    expect((await balances(context)).get(carteira.id)).toBe(mt(2000))
  })

  it('não deixa a poupança ficar negativa', async () => {
    const { context, carteira } = await setup()
    const mpesa = await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 0 }, context)
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )
    // Alguém tirou o dinheiro da poupança por outro caminho.
    await recordTransfer(
      {
        sourceAccountId: challenge.savingsAccountId,
        destinationAccountId: mpesa.id,
        amount: mt(100),
        date: START,
      },
      context,
    )

    await expect(reverseDeposit(deposit.id, {}, context)).rejects.toThrow(/faltam/)
    expect((await context.database.savingsDeposits.get(deposit.id))?.status).toBe('active')
  })

  it('as transferências do desafio não se editam nem apagam fora do módulo', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )

    await expect(deleteTransfer(deposit.transferId, context)).rejects.toThrow(/Desafio de Poupança/)
    await expect(
      updateTransfer(
        deposit.transferId,
        {
          sourceAccountId: carteira.id,
          destinationAccountId: challenge.savingsAccountId,
          amount: mt(1),
          date: START,
        },
        context,
      ),
    ).rejects.toThrow(/Desafio de Poupança/)
    expect(await context.database.transfers.count()).toBe(1)
  })
})

describe('gerir', () => {
  it('nome, descrição e datas mudam sempre', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)

    const updated = await updateChallengeDetails(
      challenge.id,
      {
        name: 'Moto nova',
        description: 'Para o trabalho',
        startDate: START,
        expectedEndDate: '2027-06-01',
      },
      context,
    )
    expect(updated).toMatchObject({ name: 'Moto nova', description: 'Para o trabalho' })
    expect(updated.cells).toEqual(challenge.cells)
  })

  it('a meta só muda enquanto não houver quadrados pagos', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const changed = await replaceChallengePlan(
      challenge.id,
      { targetAmount: mt(600), mode: 'progressive' },
      context,
    )
    expect(changed.cells.reduce((total, cell) => total + cell.amount, 0)).toBe(mt(600))

    const cell = changed.cells[0]
    if (!cell) throw new Error('sem quadrado')
    await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)
    await expect(
      replaceChallengePlan(challenge.id, { targetAmount: mt(900), mode: 'progressive' }, context),
    ).rejects.toThrow(/Estorna/)
  })

  it('modo B: edita os pendentes mas protege os pagos', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(
      {
        name: 'Livre',
        targetAmount: mt(1000),
        mode: 'custom',
        customAmounts: [mt(100), mt(200), mt(300)],
        startDate: START,
      },
      context,
    )
    const [first, second, third] = challenge.cells
    if (!first || !second || !third) throw new Error('sem quadrados')
    await depositToCell(challenge.id, first.id, { sourceAccountId: carteira.id }, context)

    const edited = await editCustomCells(
      challenge.id,
      [{ id: first.id, amount: mt(100) }, { id: second.id, amount: mt(250) }, { amount: mt(400) }],
      context,
    )
    expect(edited.cells.map((cell) => cell.amount)).toEqual([mt(100), mt(250), mt(400)])
    expect(edited.cells[0]?.color).toBe(first.color)

    await expect(
      editCustomCells(
        challenge.id,
        [
          { id: first.id, amount: mt(150) },
          { id: second.id, amount: mt(250) },
        ],
        context,
      ),
    ).rejects.toThrow(/já está pago/)
    await expect(
      editCustomCells(challenge.id, [{ id: second.id, amount: mt(250) }], context),
    ).rejects.toThrow(/já está pago/)
    await expect(
      editCustomCells(
        challenge.id,
        [{ id: first.id, amount: mt(100) }, { amount: mt(950) }],
        context,
      ),
    ).rejects.toThrow(/mais do que a meta/)
  })

  it('só o modo B deixa editar quadrados', async () => {
    const { context } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    await expect(editCustomCells(challenge.id, [{ amount: mt(100) }], context)).rejects.toThrow(
      /valores à escolha/,
    )
  })

  it('apagar: só sem depósitos; com depósitos (mesmo estornados) arquiva-se', async () => {
    const { context, carteira } = await setup()
    const empty = await createChallenge(fixed(1000, 100, 'Engano'), context)
    await deleteChallenge(empty.id, context)
    expect(await context.database.savingsChallenges.count()).toBe(0)

    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[0]
    if (!cell) throw new Error('sem quadrado')
    const deposit = await depositToCell(
      challenge.id,
      cell.id,
      { sourceAccountId: carteira.id },
      context,
    )
    await expect(deleteChallenge(challenge.id, context)).rejects.toThrow(/arquivá-lo/)
    await reverseDeposit(deposit.id, {}, context)
    await expect(deleteChallenge(challenge.id, context)).rejects.toThrow(/arquivá-lo/)

    const archived = await archiveChallenge(challenge.id, context)
    expect(archived.status).toBe('archived')
  })
})

describe('persistência e cópia de segurança', () => {
  it('as cores e os depósitos sobrevivem a fechar e reabrir a base de dados', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const cell = challenge.cells[2]
    if (!cell) throw new Error('sem quadrado')
    await depositToCell(challenge.id, cell.id, { sourceAccountId: carteira.id }, context)
    const name = context.database.name
    context.database.close()

    const reopened: ServiceContext = { ...context, database: createDatabase(name) }
    const data = await loadSavings(reopened)
    expect(data.challenges[0]?.cells.map((item) => item.color)).toEqual(
      challenge.cells.map((item) => item.color),
    )
    expect(data.deposits).toHaveLength(1)
    expect(data.deposits[0]).toMatchObject({ cellId: cell.id, status: 'active' })
    expect(data.balances.get(carteira.id)).toBe(mt(1900))
  })

  it('a cópia de segurança leva e restaura desafios, depósitos e estornos', async () => {
    const { context, carteira } = await setup()
    const challenge = await createChallenge(fixed(1000, 100), context)
    const [first, second] = challenge.cells
    if (!first || !second) throw new Error('sem quadrados')
    await depositToCell(challenge.id, first.id, { sourceAccountId: carteira.id }, context)
    const toReverse = await depositToCell(
      challenge.id,
      second.id,
      { sourceAccountId: carteira.id },
      context,
    )
    await reverseDeposit(toReverse.id, {}, context)

    const exported = await exportBackup({}, context)
    const other = newContext()
    const opened = await openBackup(exported.text, null, other)
    if (opened.status !== 'ready') throw new Error('devia abrir')
    await restoreBackup(opened.backup, other)

    const restored = await loadSavings(other)
    expect(restored.challenges).toEqual([challenge])
    expect(restored.deposits.map((deposit) => deposit.status).sort()).toEqual([
      'active',
      'reversed',
    ])
    expect(restored.balances.get(carteira.id)).toBe(mt(1900))
    expect(restored.balances.get(challenge.savingsAccountId)).toBe(mt(100))
  })
})
