import { ArrowLeft, PartyPopper, Settings2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '../../components/ui/Button'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatDayLabel } from '../../domain/dates'
import { formatMoney } from '../../domain/money'
import type { SavingsDeposit } from '../../domain/models/savings'
import {
  countCells,
  filterCells,
  searchCells,
  type CellFilter,
} from '../../domain/savings/cellSearch'
import { activeDeposits } from '../../domain/savings/savingsSummary'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { ChallengeSettings } from './ChallengeSettings'
import { ChallengeSummary } from './ChallengeSummary'
import { ChallengeView, type LoadedChallenge } from './ChallengeView'
import { DepositDetailsSheet, DepositSheet } from './DepositSheet'
import { DepositList, sortDeposits } from './DepositList'
import { GridControls } from './GridControls'
import { SavingsGrid } from './SavingsGrid'

/** Quantos depósitos aparecem no painel; o resto está no histórico completo. */
const RECENT_DEPOSITS = 3
const TOAST_MS = 3500
const FLASH_MS = 700

/** Um desafio: resumo, grelha com pesquisa, depósito numa janela inferior e gestão. */
export function ChallengeScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { id = '' } = useParams()
  return (
    <ChallengeView id={id} context={context}>
      {(loaded) => <ChallengeContent {...loaded} context={context} />}
    </ChallengeView>
  )
}

function ChallengeContent({
  data,
  challenge,
  deposits,
  summary,
  reload,
  context,
}: LoadedChallenge & { context: ServiceContext }) {
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [openDepositId, setOpenDepositId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<CellFilter>('all')
  const [managing, setManaging] = useState(false)
  const [flashId, setFlashId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (toast === null) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    if (flashId === null) return
    const timer = setTimeout(() => setFlashId(null), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flashId])

  const counts = useMemo(() => countCells(summary.cells), [summary.cells])
  const visibleCells = useMemo(
    () => filterCells(searchCells(summary.cells, query), filter),
    [summary.cells, query, filter],
  )
  const searching = query.trim() !== ''
  const selected = summary.cells.find((state) => state.cell.id === selectedId) ?? null
  const openDeposit = deposits.find((deposit) => deposit.id === openDepositId) ?? null
  const sources = data.accounts.filter(
    (account) => account.status === 'active' && account.id !== challenge.savingsAccountId,
  )
  const history = sortDeposits(deposits)
  const paidCellIds = new Set(activeDeposits(deposits).map((deposit) => deposit.cellId))
  const numberOf = (cellId: string) => challenge.cells.findIndex((cell) => cell.id === cellId) + 1

  const selectCell = (cellId: string) => {
    const state = summary.cells.find((item) => item.cell.id === cellId)
    if (!state) return
    // Quadrado pago: abre o depósito (consulta e estorno). Pendente: abre o depósito novo.
    if (state.deposit) setOpenDepositId(state.deposit.id)
    else setSelectedId(cellId)
  }

  const deposited = (deposit: SavingsDeposit) => {
    setSelectedId(null)
    setFlashId(deposit.cellId)
    setToast(`Quadrado ${numberOf(deposit.cellId)} pago · ${formatMoney(deposit.amount)}`)
    reload()
  }
  const reversed = (deposit: SavingsDeposit) => {
    setOpenDepositId(null)
    setToast(`Depósito de ${formatMoney(deposit.amount)} estornado`)
    reload()
  }

  const resultText = (() => {
    if (!searching) return null
    if (visibleCells.length === 0) {
      return 'Nenhum quadrado encontrado. Só podes depositar nos quadrados do desafio.'
    }
    const found = countCells(visibleCells)
    const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
    return `${plural(found.all, 'quadrado encontrado', 'quadrados encontrados')}: ${plural(found.pending, 'pendente', 'pendentes')} e ${plural(found.paid, 'pago', 'pagos')}.`
  })()

  return (
    <>
      <Link
        to="/mais/poupanca"
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Poupança
      </Link>
      <ScreenHeader
        title={challenge.name}
        description={
          challenge.description ??
          `Desde ${formatDayLabel(challenge.startDate, data.today)}${
            challenge.expectedEndDate
              ? ` · previsto até ${formatDayLabel(challenge.expectedEndDate, data.today)}`
              : ''
          }`
        }
      />

      <div className="flex flex-col gap-4">
        {summary.completed ? (
          <p
            role="status"
            className="flex items-center gap-2 rounded-2xl bg-primary/10 p-3 text-sm font-medium"
          >
            <PartyPopper aria-hidden="true" size={20} className="shrink-0 text-primary" />
            Desafio concluído! Juntaste {formatMoney(summary.saved)}. Parabéns.
          </p>
        ) : null}
        {challenge.status === 'archived' ? (
          <p className="rounded-2xl border border-border bg-surface p-3 text-sm text-muted">
            Desafio arquivado. Desarquiva-o em “Gerir” para voltar a depositar.
          </p>
        ) : null}

        <ChallengeSummary summary={summary} />

        <section aria-label="Quadrados" className="flex flex-col gap-3">
          <GridControls
            query={query}
            onQueryChange={setQuery}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
          />
          {resultText ? (
            <p className="text-sm text-muted" aria-live="polite">
              {resultText}
            </p>
          ) : null}
          {visibleCells.length === 0 && !searching ? (
            <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
              {filter === 'paid'
                ? 'Ainda não pagaste nenhum quadrado.'
                : 'Já pagaste todos os quadrados.'}
            </p>
          ) : (
            <SavingsGrid
              cells={visibleCells}
              selectedId={selected?.cell.id ?? openDeposit?.cellId ?? null}
              flashId={flashId}
              onSelect={selectCell}
            />
          )}
        </section>

        <section aria-label="Histórico de depósitos" className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Últimos depósitos</h2>
          {history.length === 0 ? (
            <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
              Ainda não depositaste. Toca num quadrado para começar.
            </p>
          ) : (
            <>
              <DepositList
                challenge={challenge}
                deposits={history.slice(0, RECENT_DEPOSITS)}
                accounts={data.accounts}
                today={data.today}
                onSelect={(deposit) => setOpenDepositId(deposit.id)}
              />
              <Link
                to={`/mais/poupanca/${challenge.id}/historico`}
                className="flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                Ver todo o histórico ({history.length})
              </Link>
            </>
          )}
        </section>

        <Button variant="text" onClick={() => setManaging(!managing)} aria-expanded={managing}>
          <span className="inline-flex items-center justify-center gap-2">
            <Settings2 aria-hidden="true" size={18} />
            Gerir
          </span>
        </Button>
        {managing ? (
          <ChallengeSettings
            key={challenge.updatedAt}
            challenge={challenge}
            paidCellIds={paidCellIds}
            hasDeposits={deposits.length > 0}
            context={context}
            onChanged={reload}
            onDeleted={() => void navigate('/mais/poupanca')}
          />
        ) : null}
      </div>

      {selected && !selected.paid ? (
        <DepositSheet
          challenge={challenge}
          state={selected}
          sources={challenge.status === 'active' ? sources : []}
          balances={data.balances}
          context={context}
          onDeposited={deposited}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
      {openDeposit ? (
        <DepositDetailsSheet
          challenge={challenge}
          deposit={openDeposit}
          number={numberOf(openDeposit.cellId)}
          accounts={data.accounts}
          today={data.today}
          context={context}
          onReversed={reversed}
          onClose={() => setOpenDepositId(null)}
        />
      ) : null}

      {toast ? (
        <p
          role="status"
          className="fixed inset-x-4 z-30 mx-auto max-w-sm rounded-xl bg-brand-petrol px-4 py-3 text-center text-sm font-semibold text-on-petrol shadow-lg bottom-above-nav"
        >
          {toast}
        </p>
      ) : null}
    </>
  )
}
