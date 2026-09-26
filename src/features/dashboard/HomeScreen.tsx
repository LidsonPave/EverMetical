import { Check, Circle, Clock } from 'lucide-react'
import { Link } from 'react-router'
import { useOptionalSettings } from '../../app/providers/SettingsContext'
import { ScreenHeader } from '../../components/ui/ScreenHeader'
import { formatMoney } from '../../domain/money'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import { firstSteps } from './firstSteps'
import { useHomeSummary } from './useHomeSummary'

export function HomeScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const name = useOptionalSettings()?.settings.displayName
  const summary = useHomeSummary(context)
  const steps = summary ? firstSteps(summary) : []
  const nextIndex = steps.findIndex((step) => !step.done)

  return (
    <>
      <ScreenHeader
        title="Início"
        description={name ? `Olá, ${name}` : 'Cada metical com um propósito.'}
      />

      {summary ? (
        <div className="flex flex-col gap-4">
          <section
            aria-label="Por distribuir"
            className="flex flex-col gap-1 rounded-2xl bg-brand-petrol p-4.5 text-surface"
          >
            <span className="text-sm font-medium text-surface/80">Por distribuir</span>
            <span className="text-3xl font-bold text-highlight">
              {formatMoney(summary.readyToAssign)}
            </span>
            <span className="text-sm text-surface/90">
              {summary.readyToAssign > 0
                ? 'Ainda sem missão'
                : summary.readyToAssign === 0
                  ? 'Cada metical tem um propósito'
                  : 'Distribuíste mais do que tens'}
            </span>
          </section>

          {nextIndex === -1 ? null : (
            <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
              <div className="flex items-baseline justify-between">
                <h2 className="font-bold">Primeiros passos</h2>
                <span className="text-sm font-medium text-muted">
                  {steps.filter((step) => step.done).length} de {steps.length}
                </span>
              </div>
              <ol className="flex flex-col gap-2.5">
                {steps.map((step, index) =>
                  index === nextIndex ? (
                    <li key={step.label} className="flex gap-2.5 rounded-xl bg-primary/10 p-3">
                      <Clock aria-hidden="true" size={22} className="shrink-0 text-primary" />
                      <span className="flex flex-col gap-0.5">
                        <span className="font-bold">Próximo passo: {step.label.toLowerCase()}</span>
                        {step.hint ? <span className="text-sm">{step.hint}</span> : null}
                        {step.action ? (
                          <Link
                            to={step.action.to}
                            className="mt-1.5 flex min-h-11 w-fit items-center rounded-xl bg-primary px-4 text-sm font-semibold text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            {step.action.label}
                          </Link>
                        ) : null}
                      </span>
                    </li>
                  ) : (
                    <li key={step.label} className="flex items-center gap-2.5 text-muted">
                      {step.done ? (
                        <Check aria-hidden="true" size={22} className="text-primary" />
                      ) : (
                        <Circle aria-hidden="true" size={22} />
                      )}
                      <span className={step.done ? 'line-through' : ''}>{step.label}</span>
                      {step.done ? <span className="sr-only">(feito)</span> : null}
                    </li>
                  ),
                )}
              </ol>
            </section>
          )}
        </div>
      ) : null}
    </>
  )
}
