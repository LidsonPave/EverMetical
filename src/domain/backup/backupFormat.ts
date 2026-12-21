import { isLocalDate, isMonth } from '../dates'
import { isPaletteIndex } from '../savings/palette'
import { ValidationError } from '../errors'
import type { Account } from '../models/account'
import type { Category, CategoryGroup } from '../models/category'
import type { Debt } from '../models/debt'
import type { MonthlyAssignment } from '../models/monthlyAssignment'
import type { AppSettings } from '../models/settings'
import type { Transaction, Transfer } from '../models/transaction'
import type { SavingsChallenge, SavingsDeposit } from '../models/savings'
import type { SmsRule } from '../models/smsRule'
import type { XitiqueGroup } from '../models/xitique'
import { isValidRule } from '../sms/learning'

/**
 * Cópia de segurança (D56, docs/SECURITY.md §4–5): um ficheiro JSON com todas as tabelas.
 * Ao importar, tudo é validado (tipo, versão, campos, relações e valores) e nada é executado.
 */
export const BACKUP_APP = 'EverMetical'
export const BACKUP_FORMAT = 1
/** Tamanho máximo aceite ao importar (texto do ficheiro). */
export const BACKUP_MAX_LENGTH = 25_000_000

export interface BackupData {
  accounts: Account[]
  categoryGroups: CategoryGroup[]
  categories: Category[]
  transactions: Transaction[]
  transfers: Transfer[]
  monthlyAssignments: MonthlyAssignment[]
  debts: Debt[]
  xitiqueGroups: XitiqueGroup[]
  /**
   * Preferências aprendidas do Colar SMS (D61, DE10). Opcional: cópias antigas não as têm.
   * Regras inválidas são ignoradas sem estragar o resto da cópia.
   */
  smsRules?: SmsRule[]
  /**
   * Desafios de Poupança. Opcionais: cópias anteriores a esta funcionalidade não os têm.
   * Um desafio ou depósito estragado é ignorado sem estragar o resto da cópia.
   */
  savingsChallenges?: SavingsChallenge[]
  savingsDeposits?: SavingsDeposit[]
  /** Perfil e preferências; o PIN e a impressão digital nunca vão na cópia. */
  settings: AppSettings
}

export interface BackupFile {
  app: typeof BACKUP_APP
  format: typeof BACKUP_FORMAT
  schemaVersion: number
  exportedAt: string
  data: BackupData
}

export const BACKUP_TABLES = [
  'accounts',
  'categoryGroups',
  'categories',
  'transactions',
  'transfers',
  'monthlyAssignments',
  'debts',
  'xitiqueGroups',
] as const

type TableName = (typeof BACKUP_TABLES)[number]

const TABLE_LABELS: Record<TableName, string> = {
  accounts: 'contas',
  categoryGroups: 'grupos',
  categories: 'categorias',
  transactions: 'movimentos',
  transfers: 'transferências',
  monthlyAssignments: 'distribuições',
  debts: 'dívidas',
  xitiqueGroups: 'grupos de Xitique',
}

type Row = Record<string, unknown>

function damaged(detail: string): ValidationError {
  return new ValidationError(`Esta cópia está danificada ou não é do EverMetical (${detail}).`)
}

function isRecord(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Verificações de campos de um registo, com mensagens que dizem onde está o problema. */
function fields(row: Row, where: string) {
  const fail = (key: string) => damaged(`${where}, campo ${key}`)
  const check = (key: string, canBeMissing: boolean, valid: (value: unknown) => boolean) => {
    const value = row[key]
    if (canBeMissing && value === undefined) return
    if (!valid(value)) throw fail(key)
  }
  const isText = (value: unknown): value is string => typeof value === 'string'
  return {
    text(key: string, canBeMissing = false) {
      check(key, canBeMissing, isText)
    },
    nullableText(key: string) {
      check(key, false, (value) => value === null || isText(value))
    },
    integer(key: string, canBeMissing = false) {
      check(key, canBeMissing, (value) => typeof value === 'number' && Number.isSafeInteger(value))
    },
    bool(key: string) {
      check(key, false, (value) => typeof value === 'boolean')
    },
    oneOf(key: string, values: readonly string[], canBeMissing = false) {
      check(key, canBeMissing, (value) => isText(value) && values.includes(value))
    },
    date(key: string, canBeMissing = false) {
      check(key, canBeMissing, (value) => isText(value) && isLocalDate(value))
    },
    month(key: string, canBeMissing = false) {
      check(key, canBeMissing, (value) => isText(value) && isMonth(value))
    },
  }
}

/** Movimento vindo de um SMS (D59): só operador e hash da referência. */
function checkImported(row: Row, label: string): void {
  if (row.imported === undefined) return
  const imported = row.imported
  if (!isRecord(imported)) throw damaged(`${label}, campo imported`)
  const f = fields(imported, `${label}, origem SMS`)
  f.oneOf('via', ['sms'])
  f.text('provider')
  f.text('refHash', true)
}

const STATUS = ['active', 'archived'] as const

const CHECKS: Record<TableName, (f: ReturnType<typeof fields>, row: Row) => void> = {
  accounts(f) {
    f.text('name')
    f.oneOf('type', ['cash', 'mpesa', 'emola', 'mkesh', 'bank', 'other'])
    f.oneOf('status', STATUS)
    f.integer('sortOrder')
  },
  categoryGroups(f) {
    f.text('name')
    f.text('icon')
    f.integer('sortOrder')
    f.bool('isSystem')
    f.oneOf('status', STATUS)
  },
  categories(f, row) {
    f.nullableText('groupId')
    f.text('name')
    f.oneOf('type', ['expense', 'income'])
    f.text('icon')
    f.oneOf('status', STATUS)
    f.bool('isSystem')
    f.integer('sortOrder')
    f.oneOf('targetType', ['monthly', 'by_date'], true)
    f.integer('targetAmount', true)
    f.month('targetMonth', true)
    f.text('goalRealizedAt', true)
    if (
      row.goalRealizedAt !== undefined &&
      (row.targetType !== 'by_date' ||
        typeof row.goalRealizedAt !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(row.goalRealizedAt) ||
        Number.isNaN(Date.parse(row.goalRealizedAt)))
    )
      throw damaged('categoria, data do objectivo realizado')
  },
  transactions(f, row) {
    f.oneOf('type', [
      'income',
      'expense',
      'opening_balance',
      'adjustment',
      'xitique_payout',
      'debt_in',
    ])
    f.integer('amount')
    f.text('accountId')
    f.nullableText('categoryId')
    f.date('date')
    f.text('note', true)
    if (row.source !== undefined) {
      const source = row.source
      if (!isRecord(source)) throw damaged('movimentos, campo source')
      const s = fields(source, 'movimentos, origem')
      s.oneOf('module', ['debt', 'xitique'])
      s.text('refId')
      s.integer('round', true)
    }
    checkImported(row, 'movimentos')
  },
  transfers(f, row) {
    f.text('sourceAccountId')
    f.text('destinationAccountId')
    f.integer('amount')
    f.date('date')
    f.text('note', true)
    checkImported(row, 'transferências')
    if (row.source !== undefined) {
      const source = row.source
      if (!isRecord(source)) throw damaged('transferências, campo source')
      const s = fields(source, 'transferências, origem')
      s.oneOf('module', ['savings'])
      s.text('refId')
      s.text('cellId')
      if (source.reversal !== undefined && typeof source.reversal !== 'boolean') {
        throw damaged('transferências, origem, campo reversal')
      }
    }
  },
  monthlyAssignments(f) {
    f.text('categoryId')
    f.month('month')
    f.integer('amount')
  },
  debts(f) {
    f.oneOf('direction', ['payable', 'receivable'])
    f.text('personName')
    f.integer('originalAmount')
    f.date('dueDate', true)
    f.text('categoryId')
    f.oneOf('status', ['open', 'settled', 'archived'])
    f.text('note', true)
  },
  xitiqueGroups(f, row) {
    f.text('name')
    f.integer('contributionAmount')
    f.oneOf('frequency', ['weekly', 'biweekly', 'monthly'])
    f.integer('memberCount')
    f.date('startDate')
    if (row.myTurn !== null) f.integer('myTurn')
    f.text('categoryId')
    f.oneOf('status', STATUS)
    f.text('note', true)
  },
}

function checkTable(name: TableName, value: unknown): Row[] {
  const label = TABLE_LABELS[name]
  if (!Array.isArray(value)) throw damaged(label)
  const ids = new Set<string>()
  value.forEach((row: unknown, index) => {
    const where = `${label}, registo ${index + 1}`
    if (!isRecord(row)) throw damaged(where)
    const f = fields(row, where)
    f.text('id')
    f.text('createdAt')
    if (name !== 'transfers') f.text('updatedAt')
    CHECKS[name](f, row)
    const id = row.id as string
    if (ids.has(id)) throw damaged(`${where}, id repetido`)
    ids.add(id)
  })
  return value as Row[]
}

function checkRelations(data: BackupData): void {
  const accounts = new Set(data.accounts.map((item) => item.id))
  const groups = new Set(data.categoryGroups.map((item) => item.id))
  const categories = new Set(data.categories.map((item) => item.id))
  const broken = (what: string) => damaged(`${what} aponta para algo que não existe`)

  for (const category of data.categories) {
    if (category.groupId !== null && !groups.has(category.groupId)) throw broken('uma categoria')
  }
  for (const transaction of data.transactions) {
    if (!accounts.has(transaction.accountId)) throw broken('um movimento')
    if (transaction.categoryId !== null && !categories.has(transaction.categoryId)) {
      throw broken('um movimento')
    }
  }
  for (const transfer of data.transfers) {
    if (!accounts.has(transfer.sourceAccountId) || !accounts.has(transfer.destinationAccountId)) {
      throw broken('uma transferência')
    }
  }
  for (const assignment of data.monthlyAssignments) {
    if (!categories.has(assignment.categoryId)) throw broken('uma distribuição')
  }
  for (const debt of data.debts) {
    if (!categories.has(debt.categoryId)) throw broken('uma dívida')
  }
  for (const group of data.xitiqueGroups) {
    if (!categories.has(group.categoryId)) throw broken('um grupo de Xitique')
  }
}

/** Tira da cópia o que é só deste telemóvel: PIN, impressão digital e tentativas. */
export function portableSettings(settings: AppSettings): AppSettings {
  const next: AppSettings = { ...settings, pinEnabled: false }
  delete next.pin
  delete next.biometricCredentialId
  delete next.pinFailures
  delete next.pinLockedUntil
  delete next.lockAfterSeconds
  return next
}

function checkSettings(value: unknown): AppSettings {
  if (!isRecord(value) || value.id !== 'app') throw damaged('configurações')
  const f = fields(value, 'configurações')
  f.oneOf('theme', ['system', 'light', 'dark'])
  f.bool('onboardingCompleted')
  f.text('displayName', true)
  f.text('avatar', true)
  if (typeof value.avatar === 'string' && !value.avatar.startsWith('data:image/')) {
    throw damaged('configurações, campo avatar')
  }
  if (value.evi !== undefined && !isEviState(value.evi)) {
    throw damaged('configurações, campo evi')
  }
  const settings = { ...(value as unknown as AppSettings), pinEnabled: false }
  // Um interruptor estragado não estraga a cópia: volta ao valor por defeito.
  if (typeof value.smsLearning !== 'boolean') delete settings.smsLearning
  return portableSettings(settings)
}

/**
 * Preferências aprendidas: fica só o que é válido e aponta para categorias que existem na cópia;
 * uma por chave (a mais recente). Nunca faz falhar a cópia inteira (D61).
 */
export function sanitizeSmsRules(value: unknown, categories: readonly Category[]): SmsRule[] {
  if (!Array.isArray(value)) return []
  const categoryIds = new Set(categories.map((category) => category.id))
  const byKey = new Map<string, SmsRule>()
  for (const item of value as unknown[]) {
    if (!isValidRule(item)) continue
    if (item.kind !== 'movement' && !categoryIds.has(item.value)) continue
    const key = `${item.kind}|${item.keyType}|${item.key}`
    const previous = byKey.get(key)
    if (!previous || previous.updatedAt <= item.updatedAt) byKey.set(key, item)
  }
  const ids = new Set<string>()
  return [...byKey.values()].filter((rule) => !ids.has(rule.id) && ids.add(rule.id))
}

const CHALLENGE_MODES = ['progressive', 'custom', 'fixed'] as const

function isChallenge(value: unknown): value is SavingsChallenge {
  if (!isRecord(value)) return false
  const isText = (item: unknown): item is string => typeof item === 'string' && item.length > 0
  const isAmount = (item: unknown) =>
    typeof item === 'number' && Number.isSafeInteger(item) && item > 0
  const isDate = (item: unknown) => typeof item === 'string' && isLocalDate(item)
  if (
    !isText(value.id) ||
    !isText(value.name) ||
    !isText(value.savingsAccountId) ||
    !isText(value.createdAt) ||
    !isText(value.updatedAt) ||
    !isAmount(value.targetAmount) ||
    !CHALLENGE_MODES.some((mode) => mode === value.mode) ||
    (value.status !== 'active' && value.status !== 'archived') ||
    !isDate(value.startDate) ||
    (value.expectedEndDate !== undefined && !isDate(value.expectedEndDate)) ||
    (value.description !== undefined && typeof value.description !== 'string') ||
    (value.fixedAmount !== undefined && !isAmount(value.fixedAmount)) ||
    !Array.isArray(value.cells)
  ) {
    return false
  }
  const ids = new Set<string>()
  return (value.cells as unknown[]).every(
    (cell) =>
      isRecord(cell) &&
      isText(cell.id) &&
      !ids.has(cell.id) &&
      ids.add(cell.id) !== undefined &&
      isAmount(cell.amount) &&
      isPaletteIndex(cell.color),
  )
}

function isDeposit(value: unknown): value is SavingsDeposit {
  if (!isRecord(value)) return false
  const isText = (item: unknown): item is string => typeof item === 'string' && item.length > 0
  return (
    isText(value.id) &&
    isText(value.challengeId) &&
    isText(value.cellId) &&
    isText(value.sourceAccountId) &&
    isText(value.transferId) &&
    isText(value.createdAt) &&
    isText(value.updatedAt) &&
    typeof value.amount === 'number' &&
    Number.isSafeInteger(value.amount) &&
    value.amount > 0 &&
    typeof value.date === 'string' &&
    isLocalDate(value.date) &&
    (value.reversalTransferId === undefined || isText(value.reversalTransferId)) &&
    (value.reversedAt === undefined || isText(value.reversedAt)) &&
    ((value.status === 'active' && value.activeCellId === value.cellId) ||
      (value.status === 'reversed' && value.activeCellId === undefined))
  )
}

/**
 * Desafios e depósitos: ficam só os válidos e que se ligam bem entre si (conta, transferência e
 * desafio existem; no máximo um depósito activo por quadrado). Nunca faz falhar a cópia inteira.
 */
export function sanitizeSavings(
  rawChallenges: unknown,
  rawDeposits: unknown,
  accounts: readonly Account[],
  transfers: readonly Transfer[],
): { savingsChallenges: SavingsChallenge[]; savingsDeposits: SavingsDeposit[] } {
  const accountIds = new Set(accounts.map((account) => account.id))
  const transferIds = new Set(transfers.map((transfer) => transfer.id))
  const challengeIds = new Set<string>()
  const savingsChallenges = (Array.isArray(rawChallenges) ? (rawChallenges as unknown[]) : [])
    .filter(isChallenge)
    .filter(
      (challenge) =>
        accountIds.has(challenge.savingsAccountId) &&
        !challengeIds.has(challenge.id) &&
        challengeIds.add(challenge.id) !== undefined,
    )
  const depositIds = new Set<string>()
  const activeCells = new Set<string>()
  const savingsDeposits = (Array.isArray(rawDeposits) ? (rawDeposits as unknown[]) : [])
    .filter(isDeposit)
    .filter((deposit) => {
      if (
        !challengeIds.has(deposit.challengeId) ||
        !accountIds.has(deposit.sourceAccountId) ||
        !transferIds.has(deposit.transferId) ||
        depositIds.has(deposit.id)
      ) {
        return false
      }
      if (deposit.status === 'reversed') {
        if (!deposit.reversalTransferId || !transferIds.has(deposit.reversalTransferId))
          return false
      } else if (activeCells.has(deposit.cellId)) {
        return false
      } else {
        activeCells.add(deposit.cellId)
      }
      depositIds.add(deposit.id)
      return true
    })
  return { savingsChallenges, savingsDeposits }
}

/** Estado da Evi (D58): só mapas de texto e o interruptor das dicas. */
function isEviState(value: unknown): boolean {
  const isTextMap = (map: unknown) =>
    isRecord(map) && Object.values(map).every((item) => typeof item === 'string')
  return (
    isRecord(value) &&
    isTextMap(value.seen) &&
    isTextMap(value.dismissed) &&
    typeof value.tips === 'boolean'
  )
}

/**
 * Lê e valida o conteúdo (já decifrado) de uma cópia. Lança ValidationError com uma explicação
 * simples se algo não estiver certo.
 */
export function parseBackup(value: unknown, currentSchemaVersion: number): BackupFile {
  if (!isRecord(value) || value.app !== BACKUP_APP) {
    throw new ValidationError('Este ficheiro não é uma cópia de segurança do EverMetical.')
  }
  if (value.format !== BACKUP_FORMAT) {
    throw new ValidationError('Esta cópia foi feita por outra versão da app e não dá para abrir.')
  }
  if (typeof value.schemaVersion !== 'number' || value.schemaVersion > currentSchemaVersion) {
    throw new ValidationError(
      'Esta cópia é de uma versão mais nova da app. Actualiza a app primeiro.',
    )
  }
  if (typeof value.exportedAt !== 'string') throw damaged('data da cópia')
  const raw = value.data
  if (!isRecord(raw)) throw damaged('dados')
  for (const name of BACKUP_TABLES) checkTable(name, raw[name])
  const base = raw as unknown as BackupData
  const data: BackupData = {
    ...base,
    settings: checkSettings(raw.settings),
    smsRules: sanitizeSmsRules(raw.smsRules, base.categories),
    ...sanitizeSavings(raw.savingsChallenges, raw.savingsDeposits, base.accounts, base.transfers),
  }
  checkRelations(data)
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schemaVersion: value.schemaVersion,
    exportedAt: value.exportedAt,
    data,
  }
}

export interface BackupSummary {
  exportedAt: string
  accounts: number
  transactions: number
  categories: number
  debts: number
  xitiqueGroups: number
}

export function summarizeBackup(file: BackupFile): BackupSummary {
  const { data } = file
  return {
    exportedAt: file.exportedAt,
    accounts: data.accounts.length,
    transactions: data.transactions.length + data.transfers.length,
    categories: data.categories.filter((category) => !category.isSystem).length,
    debts: data.debts.length,
    xitiqueGroups: data.xitiqueGroups.length,
  }
}
