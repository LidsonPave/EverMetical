import { addDays, daysBetween, isFutureDate, type LocalDate } from '../dates'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import type { SmsRule } from '../models/smsRule'
import type { Transaction, Transfer } from '../models/transaction'
import { findEstablished, nameKey } from './learning'
import { fold } from './normalize'
import { providerById } from './providers'
import type {
  Ambiguity,
  CategoryIntent,
  Confidence,
  Field,
  MovementKind,
  SmsExtraction,
  SmsOperation,
  SmsProposal,
  SmsService,
} from './types'

/** O estado da pessoa que o parser precisa (etapas 9–11). Nunca lê a base de dados sozinho. */
export interface ProposalContext {
  today: LocalDate
  accounts: readonly Account[]
  categories: readonly Category[]
  transactions: readonly Transaction[]
  transfers: readonly Transfer[]
  /** Preferências aprendidas (D61). Vazio quando as sugestões personalizadas estão desligadas. */
  rules?: readonly SmsRule[]
}

const OLD_DAYS = 60

const EXPENSE: ReadonlySet<SmsOperation> = new Set([
  'payment',
  'merchant_payment',
  'utility_electricity',
  'utility_water',
  'airtime',
  'data',
])

const INTENT_BY_SERVICE: Record<SmsService, CategoryIntent> = {
  electricity: 'utilities',
  water: 'utilities',
  airtime: 'communication',
  data: 'communication',
  health: 'health',
  education: 'education',
  transport: 'transport',
  food: 'food',
}

/** Nomes de categoria que cada intenção procura (catálogo da D47 e parecidos). */
const INTENT_NAMES: Record<CategoryIntent, readonly string[]> = {
  utilities: ['energia/agua', 'energia e agua', 'energia', 'agua', 'luz'],
  communication: ['comunicacao', 'comunicacoes', 'telefone', 'internet', 'credito'],
  health: ['saude', 'farmacia'],
  education: ['educacao', 'escola', 'propinas', 'estudos'],
  transport: ['transporte', 'transportes', 'chapa'],
  food: ['alimentacao', 'comida', 'rancho', 'mercado'],
}

/** O nome que a Evi usa quando a pessoa não tem a categoria (SMS §8). */
export const INTENT_LABEL: Record<CategoryIntent, string> = {
  utilities: 'Energia/Água',
  communication: 'Comunicação',
  health: 'Saúde',
  education: 'Educação',
  transport: 'Transporte',
  food: 'Alimentação',
}

const SERVICE_DESCRIPTION: Partial<Record<SmsService, string>> = {
  electricity: 'Energia',
  water: 'Água',
  airtime: 'Crédito',
  data: 'Dados/Internet',
}

function field<T>(
  value: T | null,
  source: Field<T>['source'],
  certainty: Field<T>['certainty'],
): Field<T> {
  return { value, source, certainty }
}

const empty = <T>(): Field<T> => field<T>(null, 'default', 'guess')

function resolveCategory(
  intent: CategoryIntent | null,
  categories: readonly Category[],
): Category | undefined {
  if (!intent) return undefined
  const candidates = categories.filter(
    (category) => category.type === 'expense' && category.status === 'active' && !category.isSystem,
  )
  for (const name of INTENT_NAMES[intent]) {
    const exact = candidates.find((category) => fold(category.name) === name)
    if (exact) return exact
  }
  return candidates.find((category) =>
    INTENT_NAMES[intent].some((name) => fold(category.name).includes(name)),
  )
}

function uniqueAccount(accounts: readonly Account[], type: Account['type']): Account | undefined {
  const matches = accounts.filter((account) => account.status === 'active' && account.type === type)
  return matches.length === 1 ? matches[0] : undefined
}

/** Movimento parecido já registado: mesma conta, mesmo valor, mesmo dia (±1 dia nas transferências). */
function findSimilar(
  context: ProposalContext,
  accountId: string | null,
  amount: number | null,
  date: LocalDate | null,
): { date: LocalDate } | null {
  if (accountId === null || amount === null || date === null) return null
  const transaction = context.transactions.find(
    (item) =>
      item.accountId === accountId && Math.abs(item.amount) === amount && item.date === date,
  )
  if (transaction) return { date: transaction.date }
  const near = new Set([addDays(date, -1), date, addDays(date, 1)])
  const transfer = context.transfers.find(
    (item) =>
      item.amount === amount &&
      near.has(item.date) &&
      (item.sourceAccountId === accountId || item.destinationAccountId === accountId),
  )
  return transfer ? { date: transfer.date } : null
}

/**
 * Etapas 9–12 (SMS §4): liga o que foi extraído às contas e categorias da pessoa, marca o que é
 * incerto, lista as perguntas e calcula a confiança. O parser genérico nunca chega a `high`.
 */
export function buildProposal(extraction: SmsExtraction, context: ProposalContext): SmsProposal {
  const { operation, amounts } = extraction
  const ambiguities: Ambiguity[] = []
  const generic = extraction.templateId === null
  const known: Field<number>['certainty'] = generic ? 'likely' : 'certain'
  const source: Field<number>['source'] = generic ? 'sms' : 'template'

  // Valor principal, taxa e saldo.
  const mains = amounts.filter((item) => item.role === 'main')
  const main = mains[0]
  const amountAmbiguous = mains.length > 1 || main?.ambiguous === true
  if (main && amountAmbiguous) ambiguities.push({ kind: 'amount' })
  const amount = main
    ? field(main.value, source, amountAmbiguous ? 'guess' : known)
    : empty<number>()
  const feeCandidate = amounts.find((item) => item.role === 'fee')
  const balanceCandidate = amounts.find((item) => item.role === 'balance')

  // Tipo de movimento: na dúvida, pergunta (P3).
  let kind: Field<MovementKind> = empty()
  if (EXPENSE.has(operation)) kind = field<MovementKind>('expense', source, known)
  else if (operation === 'own_transfer' || operation === 'withdrawal') {
    kind = field<MovementKind>('transfer', source, 'likely')
  } else if (operation === 'received') ambiguities.push({ kind: 'receivedFrom' })
  else if (operation === 'sent') ambiguities.push({ kind: 'sentTo' })
  else if (operation === 'deposit') ambiguities.push({ kind: 'depositBy' })

  // Contas.
  const provider = providerById(extraction.provider)
  const providerAccount = provider
    ? uniqueAccount(context.accounts, provider.accountType)
    : undefined
  const accountId = providerAccount ? field(providerAccount.id, 'sms', 'likely') : empty<string>()
  if (!providerAccount) ambiguities.push({ kind: 'account' })

  let toAccountId: Field<string> = empty()
  if (operation === 'withdrawal') {
    const cash = uniqueAccount(context.accounts, 'cash')
    if (cash) toAccountId = field(cash.id, 'default', 'likely')
    else ambiguities.push({ kind: 'toAccount' })
  } else if (operation === 'own_transfer') {
    const bank = uniqueAccount(context.accounts, 'bank')
    if (bank && bank.id !== providerAccount?.id) toAccountId = field(bank.id, 'sms', 'guess')
    else ambiguities.push({ kind: 'toAccount' })
  }

  // Categoria (despesas) — a origem das receitas é sempre perguntada (DE8).
  const intent = extraction.service ? INTENT_BY_SERVICE[extraction.service] : null
  const rules = context.rules ?? []
  const counterpartyKey = extraction.counterpartyName ? nameKey(extraction.counterpartyName) : null
  const active = (id: string | undefined, type: Category['type']) =>
    id !== undefined &&
    context.categories.some(
      (category) => category.id === id && category.type === type && category.status === 'active',
    )
  let categoryId: Field<string> = empty()
  if (EXPENSE.has(operation)) {
    // Preferência aprendida primeiro (comerciante, depois serviço); é só uma sugestão (D61).
    const learned =
      findEstablished(rules, 'category', 'counterparty', counterpartyKey) ??
      findEstablished(rules, 'category', 'service', extraction.service)
    const category = resolveCategory(intent, context.categories)
    if (learned && active(learned.value, 'expense')) {
      categoryId = field(learned.value, 'learned', 'likely')
    } else if (category) categoryId = field(category.id, 'service', 'likely')
    else ambiguities.push({ kind: 'category', missingIntent: intent })
  }
  const learnedOrigin = findEstablished(rules, 'origin', 'counterparty', counterpartyKey)
  const originId =
    learnedOrigin && active(learnedOrigin.value, 'income')
      ? field(learnedOrigin.value, 'learned', 'likely')
      : empty<string>()
  const learnedKind = ambiguities.some((item) =>
    ['receivedFrom', 'sentTo', 'depositBy'].includes(item.kind),
  )
    ? findEstablished(rules, 'movement', 'counterparty', counterpartyKey)
    : undefined
  const suggestedKind =
    learnedKind && ['expense', 'income', 'transfer'].includes(learnedKind.value)
      ? (learnedKind.value as MovementKind)
      : null

  // Data.
  let date: Field<LocalDate>
  if (extraction.date === null) {
    date = field(context.today, 'default', 'guess')
    ambiguities.push({ kind: 'date', reason: 'missing' })
  } else {
    date = field(extraction.date, source, known)
    if (isFutureDate(extraction.date, context.today)) {
      ambiguities.push({ kind: 'date', reason: 'future' })
    } else if (daysBetween(extraction.date, context.today) > OLD_DAYS) {
      ambiguities.push({ kind: 'date', reason: 'old' })
    }
  }

  const describe =
    (extraction.service ? SERVICE_DESCRIPTION[extraction.service] : undefined) ??
    extraction.counterpartyName
  const description = describe ? field(describe, 'sms', 'likely') : empty<string>()

  let confidence: Confidence
  if (operation === 'non_financial' || !main) confidence = 'none'
  else if (amountAmbiguous || operation === 'unknown') confidence = 'low'
  else if (
    !generic &&
    kind.value !== null &&
    accountId.value !== null &&
    ambiguities.length === 0
  ) {
    confidence = 'high'
  } else confidence = 'medium'
  // Data no futuro: no máximo média (SMS §6.2).
  if (confidence === 'high' && ambiguities.some((item) => item.kind === 'date'))
    confidence = 'medium'

  return {
    extraction,
    kind,
    amount,
    fee: feeCandidate ? field(feeCandidate.value, source, known) : empty(),
    balance: balanceCandidate ? field(balanceCandidate.value, source, known) : empty(),
    date,
    accountId,
    toAccountId,
    categoryId,
    categoryIntent: intent,
    originId,
    suggestedKind,
    description,
    confidence,
    ambiguities,
    similar: findSimilar(context, accountId.value, amount.value, extraction.date ?? context.today),
  }
}
