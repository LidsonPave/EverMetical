import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatDayLabel, type LocalDate } from '../../domain/dates'
import {
  activeFilterCount,
  buildHistory,
  filterHistory,
  NO_FILTERS,
  type HistoryEntry,
  type HistoryFilters,
} from '../../domain/history/history'
import { formatMoney } from '../../domain/money'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { emptyMessage, recordedFeedback } from '../../domain/evi/guideEngine'
import { EviCard } from '../evi/EviCard'
import type { TransactionNotice } from './AddTransactionScreen'
import { HistoryFiltersBar } from './HistoryFiltersBar'
import { useLedger } from './useLedger'

function entryIcon(entry: HistoryEntry): LucideIcon {
  if (entry.kind === 'transfer') return ArrowLeftRight
  return entry.amount < 0 ? ArrowUpRight : ArrowDownLeft
}

/** Valor com sinal escrito (D43): "+" nas entradas, "−" nas saídas; transferências sem sinal. */
function entryAmount(entry: HistoryEntry): { text: string; className: string } {
  if (entry.kind === 'transfer') return { text: formatMoney(entry.amount), className: 'text-muted' }
  if (entry.amount < 0) return { text: formatMoney(entry.amount), className: 'text-text' }
  return { text: `+${formatMoney(entry.amount)}`, className: 'text-primary' }
}

function EntryRow({ entry, when }: { entry: HistoryEntry; when?: string }) {
  const Icon = entryIcon(entry)
  const amount = entryAmount(entry)
  const content = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background">
        <Icon aria-hidden="true" size={20} className="text-muted" />
      </span>
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate font-semibold">{entry.title}</span>
        <span className="truncate text-sm text-muted">
          {when ? `${when} · ` : ''}
          {entry.detail}
          {entry.note ? ` · ${entry.note}` : ''}
        </span>
      </span>
      <span className={`shrink-0 font-semibold ${amount.className}`}>{amount.text}</span>
    </>
  )
  return (
    <li>
      {entry.editable ? (
        // Tocar num movimento abre-o para corrigir ou apagar (RF09, RF10).
        <Link
          to={`/editar/${entry.id}`}
          className="flex items-center gap-3 rounded-xl py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {content}
        </Link>
      ) : (
        <div className="flex items-center gap-3 py-3">{content}</div>
      )}
    </li>
  )
}

function DaySection({ label, entries }: { label: string; entries: HistoryEntry[] }) {
  return (
    <section className="rounded-2xl border border-border bg-surface px-4 py-1">
      <h2 className="pt-3 text-sm font-semibold text-muted">{label}</h2>
      <ul className="divide-y divide-border">
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </ul>
    </section>
  )
}

export function TransactionsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const location = useLocation()
  const eviEvent = (location.state as Partial<TransactionNotice> | null)?.evi
  // Os Relatórios abrem os movimentos já filtrados (ex.: uma categoria no mês).
  const [filters, setFilters] = useState<HistoryFilters>(() => ({
    ...NO_FILTERS,
    ...(location.state as { filters?: Partial<HistoryFilters> } | null)?.filters,
  }))

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir os movimentos"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }

  const { ledger } = state.status === 'ready' ? state : { ledger: null }
  const fullHistory = ledger
    ? buildHistory({
        today: ledger.snapshot.today,
        transactions: ledger.snapshot.transactions,
        transfers: ledger.snapshot.transfers,
        accounts: ledger.accounts,
        categories: ledger.categories,
        debts: ledger.debts,
      })
    : null
  const today: LocalDate = ledger?.snapshot.today ?? ''
  const filtering = activeFilterCount(filters) > 0
  const history = fullHistory ? filterHistory(fullHistory, filters, today) : null
  const shown = history
    ? history.upcoming.length + history.days.reduce((sum, day) => sum + day.entries.length, 0)
    : 0

  return (
    <>
      <ScreenHeader
        title="Movimentos"
        aside={
          <Link
            to="/colar-sms"
            className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span aria-hidden="true">📩</span>
            Colar SMS
          </Link>
        }
      />
      {ledger && eviEvent ? (
        <div className="mb-4">
          <EviCard key={location.key} message={recordedFeedback(eviEvent, ledger)} />
        </div>
      ) : null}

      {ledger && fullHistory && (fullHistory.days.length > 0 || fullHistory.upcoming.length > 0) ? (
        <HistoryFiltersBar
          filters={filters}
          onChange={setFilters}
          accounts={ledger.accounts.filter((account) => account.status === 'active')}
          categories={ledger.categories.filter((category) => category.status === 'active')}
        />
      ) : null}

      {filtering && history ? (
        <p className="mb-3 text-sm text-muted" aria-live="polite">
          {shown === 0
            ? 'Nenhum movimento com estes filtros.'
            : shown === 1
              ? '1 movimento'
              : `${shown} movimentos`}
        </p>
      ) : null}

      {!filtering && history && history.days.length === 0 && history.upcoming.length === 0 ? (
        <EviCard message={emptyMessage('movements')} />
      ) : null}

      {history ? (
        <div className="flex flex-col gap-4">
          {history.upcoming.length > 0 ? (
            <section className="rounded-2xl border border-dashed border-border bg-surface px-4 py-1">
              <h2 className="flex items-center gap-1.5 pt-3 text-sm font-semibold text-muted">
                <CalendarClock aria-hidden="true" size={16} />
                Agendados — ainda não contam
              </h2>
              <ul className="divide-y divide-border">
                {history.upcoming.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} when={formatDayLabel(entry.date, today)} />
                ))}
              </ul>
            </section>
          ) : null}

          {history.days.map((day) => (
            <DaySection
              key={day.date}
              label={formatDayLabel(day.date, today)}
              entries={day.entries}
            />
          ))}
        </div>
      ) : null}
    </>
  )
}
