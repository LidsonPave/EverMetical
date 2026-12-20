import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatMoney } from '../../domain/money'
import type { SavingsDeposit } from '../../domain/models/savings'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { ChallengeView, type LoadedChallenge } from './ChallengeView'
import { DepositList, sortDeposits } from './DepositList'
import { DepositDetailsSheet } from './DepositSheet'

/** O histórico completo de um desafio. Nada é escondido ou apagado: só está numa vista própria. */
export function ChallengeHistoryScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { id = '' } = useParams()
  return (
    <ChallengeView id={id} context={context}>
      {(loaded) => <HistoryContent {...loaded} context={context} />}
    </ChallengeView>
  )
}

const TOAST_MS = 3500

function HistoryContent({
  data,
  challenge,
  deposits,
  reload,
  context,
}: LoadedChallenge & { context: ServiceContext }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (toast === null) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const history = sortDeposits(deposits)
  const open = deposits.find((deposit) => deposit.id === openId) ?? null
  const reversedCount = deposits.filter((deposit) => deposit.status === 'reversed').length
  const reversed = (deposit: SavingsDeposit) => {
    setOpenId(null)
    setToast(`Depósito de ${formatMoney(deposit.amount)} estornado`)
    reload()
  }

  return (
    <>
      <Link
        to={`/mais/poupanca/${challenge.id}`}
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        {challenge.name}
      </Link>
      <ScreenHeader
        title="Histórico"
        description={`${deposits.length} ${deposits.length === 1 ? 'depósito' : 'depósitos'}${
          reversedCount > 0 ? `, ${reversedCount} estornado${reversedCount === 1 ? '' : 's'}` : ''
        }. Toca num para ver os detalhes ou estornar.`}
      />
      {history.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
          Ainda não há depósitos neste desafio.
        </p>
      ) : (
        <DepositList
          challenge={challenge}
          deposits={history}
          accounts={data.accounts}
          today={data.today}
          onSelect={(deposit) => setOpenId(deposit.id)}
        />
      )}

      {open ? (
        <DepositDetailsSheet
          challenge={challenge}
          deposit={open}
          number={challenge.cells.findIndex((cell) => cell.id === open.cellId) + 1}
          accounts={data.accounts}
          today={data.today}
          context={context}
          onReversed={reversed}
          onClose={() => setOpenId(null)}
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
