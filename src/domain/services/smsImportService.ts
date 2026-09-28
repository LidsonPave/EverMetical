import { calculateAccountBalances } from '../budget/calculateBudget'
import type { LocalDate } from '../dates'
import { ValidationError } from '../errors'
import type { Centavos } from '../money'
import type { ImportedFrom, Transaction } from '../models/transaction'
import { webCrypto } from '../security/encoding'
import { extractSms } from '../sms/extract'
import { observationsFor } from '../sms/learning'
import { buildProposal } from '../sms/proposal'
import type { MovementKind, SmsExtraction, SmsProposal } from '../sms/types'
import { APP_SETTINGS_ID } from '../models/settings'
import { defaultContext, guardStorage, type ServiceContext } from './context'
import { loadLedger } from './ledgerService'
import { isSmsLearningOn, recordObservations } from './smsLearningService'
import { recordExpense, recordIncome } from './transactionService'
import { recordTransfer } from './transferService'

/**
 * Colar SMS → proposta → confirmação (D59, SMS §11). O texto do SMS nunca é guardado: só vive
 * na memória enquanto a pessoa revê. Tudo o que se grava passa pelos serviços de domínio de
 * sempre (D22): recordExpense, recordIncome, recordTransfer.
 */

/** Hash SHA-256 (hex) da referência, com o operador à frente. Nunca se guarda a referência. */
export async function referenceHash(provider: string, reference: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${provider}:${reference.trim().toUpperCase()}`)
  const digest = await webCrypto().digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function findByHash(context: ServiceContext, hash: string): Promise<LocalDate | null> {
  const { database } = context
  const transaction = await database.transactions.where('imported.refHash').equals(hash).first()
  if (transaction) return transaction.date
  const transfer = await database.transfers.where('imported.refHash').equals(hash).first()
  return transfer?.date ?? null
}

export interface PreparedSms {
  proposal: SmsProposal
  refHash: string | null
  /** Data do movimento já registado com a mesma referência (SMS §10). */
  duplicateOf: LocalDate | null
}

/** Lê o SMS e prepara a proposta com o estado real da pessoa. Não grava nada. */
export async function prepareSms(
  text: string,
  context: ServiceContext = defaultContext,
): Promise<PreparedSms> {
  const ledger = await loadLedger(context)
  const settings = await guardStorage(() => context.database.settings.get(APP_SETTINGS_ID))
  const rules = isSmsLearningOn(settings)
    ? await guardStorage(() => context.database.smsRules.toArray())
    : []
  const extraction = extractSms(text)
  const proposal = buildProposal(extraction, {
    today: ledger.snapshot.today,
    accounts: ledger.accounts.filter((account) => account.status === 'active'),
    categories: ledger.categories.filter((category) => category.status === 'active'),
    transactions: ledger.snapshot.transactions,
    transfers: ledger.snapshot.transfers,
    rules,
  })
  const refHash = extraction.reference
    ? await referenceHash(extraction.provider, extraction.reference)
    : null
  const duplicateOf = refHash ? await guardStorage(() => findByHash(context, refHash)) : null
  return { proposal, refHash, duplicateOf }
}

export interface ConfirmSmsInput {
  kind: MovementKind
  amount: Centavos
  accountId: string
  /** Transferência: conta de destino. */
  toAccountId?: string
  /** Despesa: categoria. */
  categoryId?: string
  /** Receita: origem existente ou nova (D47 §4). */
  origin?: { categoryId: string } | { originName: string }
  date: LocalDate
  note?: string
  /** Taxa como despesa separada e opcional (DE7). */
  fee?: { amount: Centavos; categoryId: string }
  provider: string
  refHash: string | null
  /**
   * Para as sugestões personalizadas (D61): o que foi lido (só na memória) e se a pessoa respondeu
   * à pergunta de tipo. Daqui só se guardam chaves curtas (nome/serviço), nunca o SMS.
   */
  learning?: { extraction: SmsExtraction; answeredKind: boolean }
}

/**
 * Grava o movimento confirmado (e a taxa, se escolhida) numa só transacção. Recusa se o mesmo SMS
 * já tiver sido registado.
 */
export async function confirmSmsImport(
  input: ConfirmSmsInput,
  context: ServiceContext = defaultContext,
): Promise<void> {
  const { database } = context
  const imported: ImportedFrom = {
    via: 'sms',
    provider: input.provider,
    ...(input.refHash ? { refHash: input.refHash } : {}),
  }
  const base = {
    amount: input.amount,
    date: input.date,
    ...(input.note ? { note: input.note } : {}),
    imported,
  }

  await guardStorage(() =>
    database.transaction(
      'rw',
      [
        database.accounts,
        database.categories,
        database.transactions,
        database.transfers,
        database.smsRules,
        database.settings,
      ],
      async () => {
        let income: Transaction | null = null
        if (input.refHash && (await findByHash(context, input.refHash))) {
          throw new ValidationError('Já registaste este movimento.')
        }
        if (input.kind === 'transfer') {
          await recordTransfer(
            {
              ...base,
              sourceAccountId: input.accountId,
              destinationAccountId: input.toAccountId ?? '',
            },
            context,
          )
        } else if (input.kind === 'expense') {
          await recordExpense(
            { ...base, accountId: input.accountId, categoryId: input.categoryId ?? '' },
            context,
          )
        } else {
          const origin = input.origin
          if (!origin) throw new ValidationError('Escolhe de onde veio o dinheiro.')
          income = await recordIncome(
            'categoryId' in origin
              ? { ...base, accountId: input.accountId, categoryId: origin.categoryId }
              : { ...base, accountId: input.accountId, originName: origin.originName },
            context,
          )
        }
        // Aprende em silêncio (D61) — só a escolha já confirmada, só com as sugestões ligadas.
        const settings = await database.settings.get(APP_SETTINGS_ID)
        if (input.learning && isSmsLearningOn(settings)) {
          await recordObservations(
            observationsFor(input.learning.extraction, {
              kind: input.kind,
              ...(input.categoryId ? { categoryId: input.categoryId } : {}),
              ...(income?.categoryId ? { originId: income.categoryId } : {}),
              answeredKind: input.learning.answeredKind,
            }),
            context,
          )
        }
        if (input.fee && input.fee.amount > 0) {
          await recordExpense(
            {
              accountId: input.accountId,
              categoryId: input.fee.categoryId,
              amount: input.fee.amount,
              date: input.date,
              note: 'Taxa',
              imported: { via: 'sms', provider: input.provider },
            },
            context,
          )
        }
      },
    ),
  )
}

export interface SmsBalanceCheck {
  accountId: string
  accountName: string
  appBalance: Centavos
  smsBalance: Centavos
}

/**
 * Depois de confirmar (DS4): o saldo que o SMS diz bate com o da app? Só compara quando este SMS é
 * o movimento mais recente dessa conta (senão a diferença pode ser só o que veio depois). Não grava
 * nada: corrigir é outra confirmação, pelo "Corrigir saldo" de sempre (RO-11).
 */
export async function checkSmsBalance(
  input: { accountId: string; smsBalance: Centavos; date: LocalDate },
  context: ServiceContext = defaultContext,
): Promise<SmsBalanceCheck | null> {
  const ledger = await loadLedger(context)
  const account = ledger.accounts.find(
    (item) => item.id === input.accountId && item.status === 'active',
  )
  if (!account) return null
  const { today, transactions, transfers } = ledger.snapshot
  if (input.date > today) return null
  const after = (date: LocalDate) => date > input.date && date <= today
  const later =
    transactions.some((item) => item.accountId === account.id && after(item.date)) ||
    transfers.some(
      (item) =>
        (item.sourceAccountId === account.id || item.destinationAccountId === account.id) &&
        after(item.date),
    )
  if (later) return null
  const appBalance =
    calculateAccountBalances({ today, transactions, transfers, assignments: [] }).get(account.id) ??
    0
  if (appBalance === input.smsBalance) return null
  return {
    accountId: account.id,
    accountName: account.name,
    appBalance,
    smsBalance: input.smsBalance,
  }
}
