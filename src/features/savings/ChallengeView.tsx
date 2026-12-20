import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import type { SavingsChallenge, SavingsDeposit } from '../../domain/models/savings'
import { summarizeChallenge, type ChallengeSummary } from '../../domain/savings/savingsSummary'
import type { ServiceContext } from '../../domain/services/context'
import type { SavingsData } from '../../domain/services/savingsService'
import { useSavings } from './useSavings'

/** Um desafio já lido, com os seus depósitos e o resumo calculado. */
export interface LoadedChallenge {
  data: SavingsData
  challenge: SavingsChallenge
  deposits: SavingsDeposit[]
  summary: ChallengeSummary
  reload: () => void
}

interface ChallengeViewProps {
  id: string
  context: ServiceContext
  children: (loaded: LoadedChallenge) => ReactNode
}

/**
 * Lê um desafio e trata dos estados de "a carregar", "erro" e "já não existe", para os ecrãs do
 * desafio (painel e histórico) só terem de desenhar o caso normal.
 */
export function ChallengeView({ id, context, children }: ChallengeViewProps) {
  const { state, reload } = useSavings(context)
  const navigate = useNavigate()
  const data = state.status === 'ready' ? state.data : null
  const loaded = useMemo(() => {
    const challenge = data?.challenges.find((item) => item.id === id)
    if (!data || !challenge) return null
    const deposits = data.deposits.filter((deposit) => deposit.challengeId === id)
    return { data, challenge, deposits, summary: summarizeChallenge(challenge, deposits) }
  }, [data, id])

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
  if (!loaded) {
    return (
      <ErrorState
        title="Este desafio já não existe"
        message="Pode ter sido apagado. Volta à lista de desafios."
        onRetry={() => void navigate('/mais/poupanca')}
      />
    )
  }
  return <>{children({ ...loaded, reload })}</>
}
