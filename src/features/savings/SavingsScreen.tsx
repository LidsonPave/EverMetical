import { PartyPopper, PiggyBank, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Chip } from '../../components/ui/Chip'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatMoney } from '../../domain/money'
import { summarizeChallenge } from '../../domain/savings/savingsSummary'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { NewChallengeForm } from './NewChallengeForm'
import { ProgressBar } from './ProgressBar'
import { useSavings } from './useSavings'

type Tab = 'active' | 'completed' | 'archived'

const TAB_LABELS: Record<Tab, string> = {
  active: 'Activos',
  completed: 'Concluídos',
  archived: 'Arquivados',
}

const EMPTY_TEXT: Record<Tab, string> = {
  active: 'Ainda não tens desafios activos. Cria um e vai enchendo os quadrados.',
  completed: 'Ainda não concluíste nenhum desafio.',
  archived: 'Não tens desafios arquivados.',
}

/** Desafios de Poupança: a lista, por estado, e a criação de um novo. */
export function SavingsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useSavings(context)
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('active')
  const [adding, setAdding] = useState(false)

  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir os desafios"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  if (state.status === 'loading') return <ScreenHeader title="Poupança" />

  const { data } = state
  const items = data.challenges.map((challenge) => ({
    challenge,
    summary: summarizeChallenge(
      challenge,
      data.deposits.filter((deposit) => deposit.challengeId === challenge.id),
    ),
  }))
  const tabOf = (item: (typeof items)[number]): Tab =>
    item.challenge.status === 'archived'
      ? 'archived'
      : item.summary.completed
        ? 'completed'
        : 'active'
  const visible = items.filter((item) => tabOf(item) === tab)

  return (
    <>
      <ScreenHeader
        title="Poupança"
        description="Desafios com quadrados: cada quadrado que enches passa dinheiro para a poupança."
      />

      <div className="flex flex-col gap-4">
        <div role="group" aria-label="Estado dos desafios" className="flex flex-wrap gap-2">
          {(Object.keys(TAB_LABELS) as Tab[]).map((value) => (
            <Chip key={value} selected={tab === value} onClick={() => setTab(value)}>
              {TAB_LABELS[value]}
              {` (${items.filter((item) => tabOf(item) === value).length})`}
            </Chip>
          ))}
        </div>

        {visible.length === 0 && !adding ? (
          <p className="rounded-2xl border border-border bg-surface p-4 text-muted">
            {EMPTY_TEXT[tab]}
          </p>
        ) : null}

        {visible.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {visible.map(({ challenge, summary }) => (
              <li key={challenge.id}>
                <Link
                  to={`/mais/poupanca/${challenge.id}`}
                  className="flex flex-col gap-2 rounded-2xl border border-border bg-surface px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="flex items-center gap-2">
                    {summary.completed ? (
                      <PartyPopper aria-hidden="true" size={20} className="shrink-0 text-primary" />
                    ) : (
                      <PiggyBank aria-hidden="true" size={20} className="shrink-0 text-primary" />
                    )}
                    <span className="grow truncate font-semibold">{challenge.name}</span>
                    <span className="text-sm font-semibold">{summary.percent}%</span>
                  </span>
                  <ProgressBar percent={summary.percent} label={`Progresso de ${challenge.name}`} />
                  <span className="text-sm text-muted">
                    {formatMoney(summary.saved)} de {formatMoney(summary.target)} ·{' '}
                    {summary.paidCount} de {summary.totalCount} quadrados
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        {adding ? (
          <NewChallengeForm
            today={data.today}
            context={context}
            onCancel={() => setAdding(false)}
            onSaved={(id) => void navigate(`/mais/poupanca/${id}`)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" size={20} />
            Novo desafio
          </button>
        )}
      </div>
    </>
  )
}
