import { ArrowLeft, PartyPopper, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatDayLabel } from '../../domain/dates'
import { formatMoney } from '../../domain/money'
import { activeDeposits, summarizeChallenge } from '../../domain/savings/savingsSummary'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { ChallengeSettings } from './ChallengeSettings'
import { DepositPanel } from './DepositPanel'
import { ProgressBar } from './ProgressBar'
import { SavingsGrid } from './SavingsGrid'
import { useSavings } from './useSavings'

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-background p-3">
      <dt className="text-caption text-muted">{label}</dt>
      <dd className="mt-0.5 font-bold">{value}</dd>
    </div>
  )
}

/** Um desafio: painel, grelha de quadrados, depósito, histórico e gestão. */
export function ChallengeScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { state, reload } = useSavings(context)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [managing, setManaging] = useState(false)

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir o desafio"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') return <ScreenHeader title="Desafio" />

  const { data } = state
  const challenge = data.challenges.find((item) => item.id === id)
  if (!challenge) {
    return (
      <ErrorState
        title="Este desafio já não existe"
        message="Pode ter sido apagado. Volta à lista de desafios."
        onRetry={() => void navigate('/mais/poupanca')}
      />
    )
  }

  const deposits = data.deposits.filter((deposit) => deposit.challengeId === challenge.id)
  const summary = summarizeChallenge(challenge, deposits)
  const selected = summary.cells.find((state) => state.cell.id === selectedId) ?? null
  const sources = data.accounts.filter(
    (account) => account.status === 'active' && account.id !== challenge.savingsAccountId,
  )
  const history = [...deposits].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const paidCellIds = new Set(activeDeposits(deposits).map((deposit) => deposit.cellId))
  const afterChange = () => {
    setSelectedId(null)
    reload()
  }
  const accountName = (accountId: string) =>
    data.accounts.find((account) => account.id === accountId)?.name ?? 'conta removida'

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

        <section
          aria-label="Resumo"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
        >
          <dl className="grid grid-cols-2 gap-2">
            <Stat label="Meta" value={formatMoney(summary.target)} />
            <Stat label="Poupado" value={formatMoney(summary.saved)} />
            <Stat label="Falta" value={formatMoney(summary.remaining)} />
            <Stat label="Progresso" value={`${summary.percent}%`} />
          </dl>
          <ProgressBar percent={summary.percent} label="Progresso do desafio" />
          <p className="text-sm text-muted">
            {summary.paidCount} {summary.paidCount === 1 ? 'quadrado pago' : 'quadrados pagos'} ·{' '}
            {summary.pendingCount} {summary.pendingCount === 1 ? 'pendente' : 'pendentes'}
          </p>
          {summary.unallocated > 0 ? (
            <p className="text-sm text-warning">
              Ainda faltam {formatMoney(summary.unallocated)} da meta por distribuir em quadrados.
              Acrescenta quadrados em “Gerir”.
            </p>
          ) : null}
        </section>

        <SavingsGrid
          cells={summary.cells}
          selectedId={selected?.cell.id ?? null}
          onSelect={(cellId) => setSelectedId(cellId === selectedId ? null : cellId)}
        />

        {selected ? (
          <DepositPanel
            key={`${selected.cell.id}-${selected.paid ? 'pago' : 'pendente'}`}
            challenge={challenge}
            state={selected}
            sources={challenge.status === 'active' ? sources : []}
            accounts={data.accounts}
            balances={data.balances}
            today={data.today}
            context={context}
            onDone={afterChange}
            onClose={() => setSelectedId(null)}
          />
        ) : null}

        <section aria-label="Histórico de depósitos" className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Histórico</h2>
          {history.length === 0 ? (
            <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
              Ainda não depositaste. Toca num quadrado para começar.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {history.map((deposit) => {
                const number = challenge.cells.findIndex((cell) => cell.id === deposit.cellId) + 1
                const reversed = deposit.status === 'reversed'
                return (
                  <li
                    key={deposit.id}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2"
                  >
                    <div className="min-w-0 grow">
                      <p className={`font-semibold ${reversed ? 'text-muted line-through' : ''}`}>
                        {number > 0 ? `Quadrado ${number}` : 'Quadrado removido'} ·{' '}
                        {formatMoney(deposit.amount)}
                      </p>
                      <p className="text-sm text-muted">
                        {formatDayLabel(deposit.date, data.today)} ·{' '}
                        {accountName(deposit.sourceAccountId)}
                        {reversed ? ' · estornado' : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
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
            onChanged={afterChange}
            onDeleted={() => void navigate('/mais/poupanca')}
          />
        ) : null}
      </div>
    </>
  )
}
