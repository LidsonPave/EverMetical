import { addMonths, isFutureDate, monthOf, type LocalDate } from '../dates'
import type { Centavos } from '../money'
import type { Account } from '../models/account'
import type { Category } from '../models/category'
import type { Debt } from '../models/debt'
import type { Transaction, TransactionType, Transfer } from '../models/transaction'

export type HistoryKind = TransactionType | 'transfer'

/** Uma linha da lista de movimentos (RF08), já com nomes em vez de ids. */
export interface HistoryEntry {
  id: string
  kind: HistoryKind
  /** Categoria, origem ou tipo do movimento ("Saldo inicial", "Transferência"…). */
  title: string
  /** Conta, ou "origem → destino" nas transferências. */
  detail: string
  note?: string
  /** Com sinal: entradas positivas, saídas negativas; transferências positivas (não mudam o total). */
  amount: Centavos
  date: LocalDate
  /** Data futura: ainda não conta nos saldos nem no orçamento (DN3). */
  future: boolean
  /** Pode ser corrigido ou apagado aqui (despesas, receitas e transferências — RF09, RF10). */
  editable: boolean
  /** Contas envolvidas (uma, ou origem e destino nas transferências) — para os filtros. */
  accountIds: string[]
  /** Categoria ou origem, quando existe — para os filtros. */
  categoryId: string | null
}

export interface HistoryDay {
  date: LocalDate
  entries: HistoryEntry[]
}

export interface History {
  /** Movimentos com data futura, do mais próximo para o mais distante. */
  upcoming: HistoryEntry[]
  /** Dias com movimentos, do mais recente para o mais antigo. */
  days: HistoryDay[]
}

export interface HistoryInput {
  today: LocalDate
  transactions: readonly Transaction[]
  transfers: readonly Transfer[]
  accounts: readonly Account[]
  categories: readonly Category[]
  /** Para dar nome às entradas de dívidas ("Empréstimo: Tio João", "Devolução: Ana"). */
  debts?: readonly Debt[]
}

const TYPE_TITLES: Record<Exclude<TransactionType, 'income' | 'expense'>, string> = {
  opening_balance: 'Saldo inicial',
  adjustment: 'Ajuste de saldo',
  xitique_payout: 'Recebimento do Xitique',
  debt_in: 'Dívida',
}

interface Sortable {
  entry: HistoryEntry
  createdAt: string
}

/** Constrói a lista de movimentos: futuros à parte e os restantes agrupados por dia. */
export function buildHistory(input: HistoryInput): History {
  const accountNames = new Map(input.accounts.map((account) => [account.id, account.name]))
  const categoryNames = new Map(input.categories.map((category) => [category.id, category.name]))
  const accountName = (id: string) => accountNames.get(id) ?? 'Conta removida'
  const debts = new Map((input.debts ?? []).map((debt) => [debt.id, debt]))
  const debtTitle = (transaction: Transaction): string => {
    const debt = transaction.source ? debts.get(transaction.source.refId) : undefined
    if (!debt) return TYPE_TITLES.debt_in
    return debt.direction === 'payable'
      ? `Empréstimo: ${debt.personName}`
      : `Devolução: ${debt.personName}`
  }

  const items: Sortable[] = [
    ...input.transactions.map((transaction) => ({
      createdAt: transaction.createdAt,
      entry: {
        id: transaction.id,
        kind: transaction.type,
        title:
          transaction.type === 'income' || transaction.type === 'expense'
            ? (categoryNames.get(transaction.categoryId ?? '') ?? 'Sem categoria')
            : transaction.type === 'debt_in'
              ? debtTitle(transaction)
              : TYPE_TITLES[transaction.type],
        detail: accountName(transaction.accountId),
        ...(transaction.note ? { note: transaction.note } : {}),
        amount: transaction.amount,
        date: transaction.date,
        future: isFutureDate(transaction.date, input.today),
        editable:
          !transaction.source && (transaction.type === 'income' || transaction.type === 'expense'),
        accountIds: [transaction.accountId],
        categoryId: transaction.categoryId,
      },
    })),
    ...input.transfers.map((transfer) => ({
      createdAt: transfer.createdAt,
      entry: {
        id: transfer.id,
        kind: 'transfer' as const,
        title: transfer.source ? 'Desafio de poupança' : 'Transferência',
        detail: `${accountName(transfer.sourceAccountId)} → ${accountName(transfer.destinationAccountId)}`,
        ...(transfer.note ? { note: transfer.note } : {}),
        amount: transfer.amount,
        date: transfer.date,
        future: isFutureDate(transfer.date, input.today),
        editable: !transfer.source,
        accountIds: [transfer.sourceAccountId, transfer.destinationAccountId],
        categoryId: null,
      },
    })),
  ]

  const newestFirst = (a: Sortable, b: Sortable) =>
    b.entry.date.localeCompare(a.entry.date) || b.createdAt.localeCompare(a.createdAt)

  const upcoming = items
    .filter((item) => item.entry.future)
    .sort(
      (a, b) => a.entry.date.localeCompare(b.entry.date) || a.createdAt.localeCompare(b.createdAt),
    )
    .map((item) => item.entry)

  const days: HistoryDay[] = []
  for (const { entry } of items.filter((item) => !item.entry.future).sort(newestFirst)) {
    const last = days.at(-1)
    if (last?.date === entry.date) {
      last.entries.push(entry)
    } else {
      days.push({ date: entry.date, entries: [entry] })
    }
  }

  return { upcoming, days }
}

/** Filtros da lista de movimentos (RF08). `null` = sem filtro. */
export interface HistoryFilters {
  /** Texto a procurar no nome, na conta ou na nota (sem ligar a maiúsculas nem acentos). */
  search: string
  kind: 'expense' | 'income' | 'transfer' | null
  accountId: string | null
  categoryId: string | null
  period: 'thisMonth' | 'lastMonth' | null
}

export const NO_FILTERS: HistoryFilters = {
  search: '',
  kind: null,
  accountId: null,
  categoryId: null,
  period: null,
}

/** Quantos filtros estão activos (a pesquisa conta como um). */
export function activeFilterCount(filters: HistoryFilters): number {
  return (
    (filters.search.trim() !== '' ? 1 : 0) +
    (filters.kind ? 1 : 0) +
    (filters.accountId ? 1 : 0) +
    (filters.categoryId ? 1 : 0) +
    (filters.period ? 1 : 0)
  )
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** Aplica os filtros à lista (os agendados também são filtrados). */
export function filterHistory(
  history: History,
  filters: HistoryFilters,
  today: LocalDate,
): History {
  const search = normalize(filters.search.trim())
  const thisMonth = monthOf(today)
  const periodMonth =
    filters.period === 'thisMonth'
      ? thisMonth
      : filters.period === 'lastMonth'
        ? addMonths(thisMonth, -1)
        : null

  const keep = (entry: HistoryEntry): boolean =>
    (filters.kind === null || entry.kind === filters.kind) &&
    (filters.accountId === null || entry.accountIds.includes(filters.accountId)) &&
    (filters.categoryId === null || entry.categoryId === filters.categoryId) &&
    (periodMonth === null || monthOf(entry.date) === periodMonth) &&
    (search === '' ||
      normalize(`${entry.title} ${entry.detail} ${entry.note ?? ''}`).includes(search))

  return {
    upcoming: history.upcoming.filter(keep),
    days: history.days
      .map((day) => ({ date: day.date, entries: day.entries.filter(keep) }))
      .filter((day) => day.entries.length > 0),
  }
}
