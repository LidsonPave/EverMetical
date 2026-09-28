import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { calculateBudgetMonth } from '../../domain/budget/calculateBudget'
import { monthOf } from '../../domain/dates'
import { guidedItemsForBudget } from '../../domain/evi/guidedDistribution'
import type { Centavos } from '../../domain/money'
import { applyDistribution } from '../../domain/services/budgetService'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { useLedger } from '../transactions/useLedger'
import { EviCard } from './EviCard'
import { GuidedDistribution } from './GuidedDistribution'

/**
 * "Guiar-me" (D58, EVI §7.1): distribuir o Por distribuir deste mês com a Evi, categoria a
 * categoria. Ecrã inteiro, como Adicionar. Grava tudo de uma vez no fim (applyDistribution).
 */
export function GuidedDistributionScreen({
  context = defaultContext,
}: {
  context?: ServiceContext
}) {
  const { state, reload } = useLedger(context)
  const navigate = useNavigate()
  const location = useLocation()
  const [done, setDone] = useState<{ amount: Centavos; left: Centavos; count: number } | null>(null)

  const close = () => {
    if (location.key === 'default') void navigate('/orcamentos')
    else void navigate(-1)
  }

  if (state.status === 'loading') return null
  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }

  const { ledger } = state
  const month = monthOf(ledger.snapshot.today)
  const readyToAssign = calculateBudgetMonth(ledger.snapshot, month).readyToAssign
  const items = guidedItemsForBudget(ledger, month)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 pt-4 pb-10">
      <header className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Fechar"
          onClick={close}
          className="flex size-11 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ChevronLeft aria-hidden="true" size={24} />
        </button>
        <h1 className="text-xl font-bold">Dar uma missão ao dinheiro</h1>
      </header>

      {done ? (
        <EviCard
          message={{
            id: 'guided.done',
            kind: 'feedback',
            tone: 'positive',
            text:
              done.left > 0
                ? [
                    'Pronto. Distribuíste ',
                    { money: done.amount },
                    ` por ${done.count} ${done.count === 1 ? 'categoria' : 'categorias'}. Ficam `,
                    { money: done.left },
                    ' por distribuir.',
                  ]
                : [
                    'Pronto. Distribuíste ',
                    { money: done.amount },
                    ': cada metical tem uma missão.',
                  ],
            emoji: '🎉',
            actions: [{ label: 'Ver Orçamentos', intent: { type: 'navigate', to: '/orcamentos' } }],
            repeat: 'always',
          }}
        />
      ) : readyToAssign <= 0 || items.length === 0 ? (
        <EviCard
          message={{
            id: 'guided.nothing',
            kind: 'feedback',
            tone: 'neutral',
            text:
              items.length === 0
                ? ['Ainda não tens categorias. Cria-as nos Orçamentos e depois volto a ajudar-te.']
                : [
                    'Agora não há dinheiro por distribuir. Quando entrar dinheiro novo, eu ajudo-te a dar-lhe uma missão.',
                  ],
            actions: [{ label: 'Ver Orçamentos', intent: { type: 'navigate', to: '/orcamentos' } }],
            repeat: 'always',
          }}
        />
      ) : (
        <GuidedDistribution
          total={readyToAssign}
          items={items}
          onCancel={close}
          onConfirm={async (plan) => {
            await applyDistribution(
              {
                month,
                entries: plan.map((entry) => ({ categoryId: entry.key, amount: entry.amount })),
              },
              context,
            )
            const amount = plan.reduce((sum, entry) => sum + entry.amount, 0)
            setDone({ amount, left: readyToAssign - amount, count: plan.length })
            reload()
          }}
        />
      )}
    </div>
  )
}
