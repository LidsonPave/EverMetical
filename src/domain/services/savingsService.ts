import type { EverMeticalDatabase } from '../../data/db/database'
import { calculateAccountBalances } from '../budget/calculateBudget'
import { ValidationError } from '../errors'
import { formatMoney, type Centavos } from '../money'
import { isLocalDate, type LocalDate } from '../dates'
import type { Account } from '../models/account'
import type {
  ChallengeCell,
  ChallengeMode,
  SavingsChallenge,
  SavingsDeposit,
} from '../models/savings'
import { fixedAmounts, progressiveAmounts, validateCustomAmounts } from '../savings/generateCells'
import { colorForPosition } from '../savings/palette'
import { defaultContext, guardStorage, timestampOf, todayOf, type ServiceContext } from './context'
import { recordTransfer } from './transferService'
import { requireDate, requireName, requirePositiveAmount } from './validation'

/** A conta onde o dinheiro dos desafios fica guardado. Criada na primeira vez que é precisa. */
export const SAVINGS_ACCOUNT_NAME = 'Poupança de desafios'

const MAX_NAME_LENGTH = 60
const MAX_DESCRIPTION_LENGTH = 300

/** Como os quadrados são gerados (ou escolhidos, no modo B). */
export interface ChallengePlan {
  targetAmount: Centavos
  mode: ChallengeMode
  /** Modo C: valor de cada quadrado. */
  fixedAmount?: Centavos
  /** Modo B: os valores de cada quadrado. */
  customAmounts?: Centavos[]
}

export interface CreateChallengeInput extends ChallengePlan {
  name: string
  description?: string
  startDate: LocalDate
  expectedEndDate?: LocalDate
}

export interface ChallengeDetailsInput {
  name: string
  description?: string
  startDate: LocalDate
  expectedEndDate?: LocalDate
}

/** Linha da edição dos quadrados (modo B): `id` presente = quadrado que já existe. */
export interface CellEdit {
  id?: string
  amount: Centavos
}

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0
}

function cleanDescription(value: string | undefined): string | undefined {
  const text = value?.trim()
  if (!text) return undefined
  if (text.length > MAX_DESCRIPTION_LENGTH) {
    throw new ValidationError(`A descrição pode ter até ${MAX_DESCRIPTION_LENGTH} caracteres.`)
  }
  return text
}

function cleanName(value: string): string {
  const name = requireName(value, 'O nome do desafio')
  if (name.length > MAX_NAME_LENGTH) {
    throw new ValidationError(`O nome pode ter até ${MAX_NAME_LENGTH} caracteres.`)
  }
  return name
}

function cleanDates(start: LocalDate, end: LocalDate | undefined) {
  const startDate = requireDate(start)
  if (end === undefined || end === '') return { startDate }
  if (!isLocalDate(end)) throw new ValidationError('A data prevista não é válida.')
  if (end < startDate) {
    throw new ValidationError('A data prevista não pode ser antes do início.')
  }
  return { startDate, expectedEndDate: end }
}

/** Os quadrados de um plano. Todas as regras de soma e de limite vivem em `generateCells`. */
function amountsOf(plan: ChallengePlan): Centavos[] {
  const target = requirePositiveAmount(plan.targetAmount)
  switch (plan.mode) {
    case 'progressive':
      return progressiveAmounts(target)
    case 'fixed':
      return fixedAmounts(target, plan.fixedAmount ?? 0)
    case 'custom':
      return validateCustomAmounts(plan.customAmounts ?? [], target)
    default:
      throw new ValidationError('Escolhe um tipo de desafio.')
  }
}

function cellsOf(amounts: readonly Centavos[], createId: () => string): ChallengeCell[] {
  return amounts.map((amount, index) => ({
    id: createId(),
    amount,
    color: colorForPosition(index),
  }))
}

/** Quanto dinheiro uma conta tem hoje: a mesma conta que o resto da app faz (D26). */
async function balanceOf(
  database: EverMeticalDatabase,
  accountId: string,
  today: LocalDate,
): Promise<Centavos> {
  const balances = calculateAccountBalances({
    today,
    transactions: await database.transactions.where('accountId').equals(accountId).toArray(),
    transfers: [
      ...(await database.transfers.where('sourceAccountId').equals(accountId).toArray()),
      ...(await database.transfers.where('destinationAccountId').equals(accountId).toArray()),
    ].filter(
      (transfer, index, all) => all.findIndex((other) => other.id === transfer.id) === index,
    ),
    assignments: [],
  })
  return balances.get(accountId) ?? 0
}

async function requireChallenge(
  database: EverMeticalDatabase,
  id: string,
): Promise<SavingsChallenge> {
  const challenge = await database.savingsChallenges.get(id)
  if (!challenge) throw new ValidationError('Este desafio já não existe.')
  return challenge
}

async function activeDepositsOf(
  database: EverMeticalDatabase,
  challengeId: string,
): Promise<SavingsDeposit[]> {
  return (await database.savingsDeposits.where('challengeId').equals(challengeId).toArray()).filter(
    (deposit) => deposit.status === 'active',
  )
}

async function ensureSavingsAccount(
  database: EverMeticalDatabase,
  context: ServiceContext,
  stamp: string,
): Promise<Account> {
  const accounts = await database.accounts.toArray()
  const existing = accounts.find(
    (account) =>
      account.status === 'active' &&
      account.type === 'other' &&
      sameName(account.name, SAVINGS_ACCOUNT_NAME),
  )
  if (existing) return existing
  const account: Account = {
    id: context.createId(),
    name: SAVINGS_ACCOUNT_NAME,
    type: 'other',
    status: 'active',
    sortOrder: accounts.length,
    createdAt: stamp,
    updatedAt: stamp,
  }
  await database.accounts.add(account)
  return account
}

/**
 * Cria um desafio com os quadrados já gerados. Criar não mexe em dinheiro: só o primeiro depósito
 * o faz. A conta de poupança é criada aqui, se ainda não existir.
 */
export async function createChallenge(
  input: CreateChallengeInput,
  context: ServiceContext = defaultContext,
): Promise<SavingsChallenge> {
  const name = cleanName(input.name)
  const description = cleanDescription(input.description)
  const dates = cleanDates(input.startDate, input.expectedEndDate)
  const amounts = amountsOf(input)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.accounts, database.savingsChallenges], async () => {
      const savings = await ensureSavingsAccount(database, context, stamp)
      const challenge: SavingsChallenge = {
        id: context.createId(),
        name,
        ...(description ? { description } : {}),
        targetAmount: input.targetAmount,
        mode: input.mode,
        ...(input.mode === 'fixed' ? { fixedAmount: input.fixedAmount } : {}),
        ...dates,
        savingsAccountId: savings.id,
        cells: cellsOf(amounts, context.createId),
        status: 'active',
        createdAt: stamp,
        updatedAt: stamp,
      }
      await database.savingsChallenges.add(challenge)
      return challenge
    }),
  )
}

/** Nome, descrição e datas: podem mudar sempre, mesmo com depósitos. */
export async function updateChallengeDetails(
  id: string,
  input: ChallengeDetailsInput,
  context: ServiceContext = defaultContext,
): Promise<SavingsChallenge> {
  const name = cleanName(input.name)
  const description = cleanDescription(input.description)
  const dates = cleanDates(input.startDate, input.expectedEndDate)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', database.savingsChallenges, async () => {
      const current = await requireChallenge(database, id)
      const next: SavingsChallenge = {
        ...current,
        name,
        ...dates,
        updatedAt: stamp,
      }
      if (description) next.description = description
      else delete next.description
      if (!('expectedEndDate' in dates)) delete next.expectedEndDate
      await database.savingsChallenges.put(next)
      return next
    }),
  )
}

/**
 * Muda a meta, o tipo ou o valor dos quadrados: gera os quadrados de novo. Só é possível enquanto
 * não houver nenhum depósito activo (os valores pagos nunca mudam sem estorno).
 */
export async function replaceChallengePlan(
  id: string,
  plan: ChallengePlan,
  context: ServiceContext = defaultContext,
): Promise<SavingsChallenge> {
  const amounts = amountsOf(plan)
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.savingsChallenges, database.savingsDeposits], async () => {
      const current = await requireChallenge(database, id)
      if ((await activeDepositsOf(database, id)).length > 0) {
        throw new ValidationError(
          'Já há quadrados pagos. Estorna os depósitos antes de mudar a meta ou o tipo.',
        )
      }
      const next: SavingsChallenge = {
        ...current,
        targetAmount: plan.targetAmount,
        mode: plan.mode,
        cells: cellsOf(amounts, context.createId),
        updatedAt: stamp,
      }
      delete next.fixedAmount
      if (plan.mode === 'fixed') next.fixedAmount = plan.fixedAmount
      await database.savingsChallenges.put(next)
      return next
    }),
  )
}

/**
 * Edita os quadrados do modo B: mudar o valor dos pendentes, acrescentar e remover. Os quadrados
 * pagos têm de continuar na lista, com o mesmo valor. A soma nunca passa a meta.
 */
export async function editCustomCells(
  id: string,
  edits: readonly CellEdit[],
  context: ServiceContext = defaultContext,
): Promise<SavingsChallenge> {
  const { database } = context
  const stamp = timestampOf(context)

  return guardStorage(() =>
    database.transaction('rw', [database.savingsChallenges, database.savingsDeposits], async () => {
      const current = await requireChallenge(database, id)
      if (current.mode !== 'custom') {
        throw new ValidationError('Só os desafios com valores à escolha deixam editar quadrados.')
      }
      validateCustomAmounts(
        edits.map((edit) => edit.amount),
        current.targetAmount,
      )
      const known = new Map(current.cells.map((cell) => [cell.id, cell]))
      const kept = new Set<string>()
      const cells: ChallengeCell[] = edits.map((edit, index) => {
        if (edit.id === undefined) {
          return { id: context.createId(), amount: edit.amount, color: colorForPosition(index) }
        }
        const existing = known.get(edit.id)
        if (!existing || kept.has(edit.id)) {
          throw new ValidationError('Um dos quadrados já não existe. Volta a abrir o desafio.')
        }
        kept.add(edit.id)
        return { ...existing, amount: edit.amount }
      })
      for (const deposit of await activeDepositsOf(database, id)) {
        const cell = cells.find((item) => item.id === deposit.cellId)
        if (!cell) {
          throw new ValidationError('Não dá para remover um quadrado que já está pago.')
        }
        if (cell.amount !== deposit.amount) {
          throw new ValidationError('Não dá para mudar o valor de um quadrado que já está pago.')
        }
      }
      const next: SavingsChallenge = { ...current, cells, updatedAt: stamp }
      await database.savingsChallenges.put(next)
      return next
    }),
  )
}

export interface DepositInput {
  /** Conta de onde sai o dinheiro. */
  sourceAccountId: string
}

/**
 * Deposita num quadrado: tira o dinheiro da carteira e põe-no na poupança como uma transferência
 * normal. Tudo numa só transacção — ou acontece tudo ou não acontece nada.
 */
export async function depositToCell(
  challengeId: string,
  cellId: string,
  input: DepositInput,
  context: ServiceContext = defaultContext,
): Promise<SavingsDeposit> {
  const { database } = context
  const stamp = timestampOf(context)
  const today = todayOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [
        database.accounts,
        database.transactions,
        database.transfers,
        database.savingsChallenges,
        database.savingsDeposits,
      ],
      async () => {
        const challenge = await requireChallenge(database, challengeId)
        if (challenge.status !== 'active') {
          throw new ValidationError('Este desafio está arquivado. Desarquiva-o para depositar.')
        }
        const cell = challenge.cells.find((item) => item.id === cellId)
        if (!cell) throw new ValidationError('Este quadrado já não existe.')
        if (await database.savingsDeposits.where('activeCellId').equals(cellId).first()) {
          throw new ValidationError('Este quadrado já está pago.')
        }
        const saved = (await activeDepositsOf(database, challengeId)).reduce(
          (total, deposit) => total + deposit.amount,
          0,
        )
        if (saved + cell.amount > challenge.targetAmount) {
          throw new ValidationError('Este depósito passava a meta do desafio.')
        }
        if (input.sourceAccountId === challenge.savingsAccountId) {
          throw new ValidationError('Escolhe uma conta de onde tirar o dinheiro.')
        }
        const source = await database.accounts.get(input.sourceAccountId)
        if (!source || source.status !== 'active') {
          throw new ValidationError('Escolhe uma conta de onde tirar o dinheiro.')
        }
        const balance = await balanceOf(database, source.id, today)
        if (balance < cell.amount) {
          throw new ValidationError(
            `Saldo insuficiente em ${source.name}: tens ${formatMoney(balance)} e o quadrado é de ${formatMoney(cell.amount)}.`,
          )
        }
        const number = challenge.cells.indexOf(cell) + 1
        const transfer = await recordTransfer(
          {
            sourceAccountId: source.id,
            destinationAccountId: challenge.savingsAccountId,
            amount: cell.amount,
            date: today,
            note: `${challenge.name} · quadrado ${number}`,
            source: { module: 'savings', refId: challenge.id, cellId: cell.id },
          },
          context,
        )
        const deposit: SavingsDeposit = {
          id: context.createId(),
          challengeId: challenge.id,
          cellId: cell.id,
          amount: cell.amount,
          sourceAccountId: source.id,
          transferId: transfer.id,
          date: today,
          status: 'active',
          activeCellId: cell.id,
          createdAt: stamp,
          updatedAt: stamp,
        }
        await database.savingsDeposits.add(deposit)
        return deposit
      },
    ),
  )
}

export interface ReverseInput {
  /** Para onde devolver o dinheiro. Por defeito, a conta de onde saiu. */
  toAccountId?: string
}

/**
 * Estorna um depósito: devolve o dinheiro com uma transferência no sentido contrário. Nada se
 * apaga — o depósito e as duas transferências ficam no histórico.
 */
export async function reverseDeposit(
  depositId: string,
  input: ReverseInput = {},
  context: ServiceContext = defaultContext,
): Promise<SavingsDeposit> {
  const { database } = context
  const stamp = timestampOf(context)
  const today = todayOf(context)

  return guardStorage(() =>
    database.transaction(
      'rw',
      [
        database.accounts,
        database.transactions,
        database.transfers,
        database.savingsChallenges,
        database.savingsDeposits,
      ],
      async () => {
        const deposit = await database.savingsDeposits.get(depositId)
        if (!deposit) throw new ValidationError('Este depósito já não existe.')
        if (deposit.status !== 'active')
          throw new ValidationError('Este depósito já foi estornado.')
        const challenge = await requireChallenge(database, deposit.challengeId)
        const savings = await database.accounts.get(challenge.savingsAccountId)
        if (!savings || savings.status !== 'active') {
          throw new ValidationError('A conta de poupança deste desafio já não está activa.')
        }
        const destination = await database.accounts.get(
          input.toAccountId ?? deposit.sourceAccountId,
        )
        if (!destination || destination.status !== 'active') {
          throw new ValidationError('Escolhe a conta para onde devolver o dinheiro.')
        }
        const balance = await balanceOf(database, savings.id, today)
        if (balance < deposit.amount) {
          throw new ValidationError(
            `A conta ${savings.name} só tem ${formatMoney(balance)} e faltam ${formatMoney(deposit.amount - balance)} para estornar este depósito.`,
          )
        }
        const number = challenge.cells.findIndex((cell) => cell.id === deposit.cellId) + 1
        const transfer = await recordTransfer(
          {
            sourceAccountId: savings.id,
            destinationAccountId: destination.id,
            amount: deposit.amount,
            date: today,
            note: `${challenge.name} · estorno${number > 0 ? ` do quadrado ${number}` : ''}`,
            source: {
              module: 'savings',
              refId: challenge.id,
              cellId: deposit.cellId,
              reversal: true,
            },
          },
          context,
        )
        const reversed: SavingsDeposit = {
          ...deposit,
          status: 'reversed',
          reversalTransferId: transfer.id,
          reversedAt: stamp,
          updatedAt: stamp,
        }
        // Sem `activeCellId`: liberta o quadrado para voltar a ser pago.
        delete reversed.activeCellId
        await database.savingsDeposits.put(reversed)
        return reversed
      },
    ),
  )
}

/** Arquiva (esconde) um desafio. Não mexe em dinheiro nem apaga o histórico. */
export async function archiveChallenge(
  id: string,
  context: ServiceContext = defaultContext,
): Promise<SavingsChallenge> {
  return setStatus(id, 'archived', context)
}

export async function unarchiveChallenge(
  id: string,
  context: ServiceContext = defaultContext,
): Promise<SavingsChallenge> {
  return setStatus(id, 'active', context)
}

async function setStatus(
  id: string,
  status: SavingsChallenge['status'],
  context: ServiceContext,
): Promise<SavingsChallenge> {
  const { database } = context
  const stamp = timestampOf(context)
  return guardStorage(() =>
    database.transaction('rw', database.savingsChallenges, async () => {
      const current = await requireChallenge(database, id)
      const next: SavingsChallenge = { ...current, status, updatedAt: stamp }
      await database.savingsChallenges.put(next)
      return next
    }),
  )
}

/**
 * Apaga um desafio que nunca recebeu dinheiro. Com depósitos (mesmo estornados) só se arquiva,
 * para o histórico financeiro continuar a ter explicação.
 */
export async function deleteChallenge(
  id: string,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const { database } = context
  await guardStorage(() =>
    database.transaction('rw', [database.savingsChallenges, database.savingsDeposits], async () => {
      await requireChallenge(database, id)
      if ((await database.savingsDeposits.where('challengeId').equals(id).count()) > 0) {
        throw new ValidationError(
          'Este desafio já tem depósitos e não pode ser apagado. Podes arquivá-lo.',
        )
      }
      await database.savingsChallenges.delete(id)
    }),
  )
}

/** Tudo o que os ecrãs de poupança precisam, lido de uma só vez. */
export interface SavingsData {
  today: LocalDate
  challenges: SavingsChallenge[]
  deposits: SavingsDeposit[]
  accounts: Account[]
  /** Saldo de cada conta (movimentos e transferências até hoje). */
  balances: Map<string, Centavos>
}

export async function loadSavings(context: ServiceContext = defaultContext): Promise<SavingsData> {
  const { database } = context
  return guardStorage(() =>
    database.transaction(
      'r',
      [
        database.accounts,
        database.transactions,
        database.transfers,
        database.savingsChallenges,
        database.savingsDeposits,
      ],
      async () => {
        const today = todayOf(context)
        return {
          today,
          challenges: (await database.savingsChallenges.toArray()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          ),
          deposits: await database.savingsDeposits.toArray(),
          accounts: await database.accounts.orderBy('sortOrder').toArray(),
          balances: calculateAccountBalances({
            today,
            transactions: await database.transactions.toArray(),
            transfers: await database.transfers.toArray(),
            assignments: [],
          }),
        }
      },
    ),
  )
}
