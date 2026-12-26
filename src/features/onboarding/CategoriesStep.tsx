import { Check, CircleHelp, Plus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { SUGGESTED_GROUPS } from '../../domain/onboarding/catalog'
import { StepLayout } from './StepLayout'

interface CategoriesStepProps {
  selected: readonly string[]
  /** Depois de "Ajuda-me a escolher", o ecrã mostra as sugestões (D47 §2). */
  fromSuggestions: boolean
  onToggle: (name: string) => void
  onHelp: () => void
  onBack: () => void
  onNext: () => void
  /** Sem categorias escolhidas, conclui logo: as categorias podem ser criadas depois (D68). */
  onFinishWithout: () => void
  saving?: boolean
  error?: string | null
}

function countLabel(count: number): string {
  if (count === 0) return 'Nenhuma categoria escolhida'
  if (count === 1) return '1 categoria escolhida'
  return `${count} categorias escolhidas`
}

export function CategoriesStep({
  selected,
  fromSuggestions,
  onToggle,
  onHelp,
  onBack,
  onNext,
  onFinishWithout,
  saving = false,
  error = null,
}: CategoriesStepProps) {
  const count = selected.length

  return (
    <StepLayout
      label="Passo 3 de 4"
      progress={0.75}
      title={
        fromSuggestions
          ? 'Estas são as categorias que parecem fazer sentido para ti'
          : 'Para que serve o teu dinheiro?'
      }
      description={
        fromSuggestions
          ? 'Marcámos estas com base nas tuas respostas. Podes desmarcar ou escolher outras.'
          : 'Se quiseres, escolhe as categorias que fazem sentido para ti. Podes saltar este passo e criá-las depois.'
      }
      onBack={onBack}
      footer={
        <>
          <p className="text-center text-sm text-muted" aria-live="polite">
            {countLabel(count)}
          </p>
          {error ? (
            <p role="alert" className="text-center text-sm text-danger">
              {error}
            </p>
          ) : null}
          <Button onClick={count === 0 ? onFinishWithout : onNext} disabled={saving}>
            {count === 0 ? 'Concluir sem categorias' : 'Continuar'}
          </Button>
        </>
      }
    >
      {fromSuggestions ? null : (
        <button
          type="button"
          onClick={onHelp}
          className="flex min-h-13 items-center gap-2.5 rounded-2xl border border-primary bg-surface px-4 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <CircleHelp aria-hidden="true" size={22} />
          <span className="grow text-left">Ajuda-me a escolher</span>
          <span className="text-sm font-medium text-muted">3 perguntas</span>
        </button>
      )}

      {SUGGESTED_GROUPS.map((group) => (
        <section key={group.name} className="mt-3 flex flex-col gap-3">
          <h2 className="text-lg font-bold">{group.name}</h2>
          <div className="flex flex-wrap gap-2">
            {group.categories.map((name) => {
              const isSelected = selected.includes(name)
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggle(name)}
                  className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isSelected
                      ? 'border-2 border-primary bg-primary/10 font-semibold'
                      : 'border border-border bg-surface font-medium text-muted'
                  }`}
                >
                  {isSelected ? (
                    <Check aria-hidden="true" size={16} strokeWidth={3} className="text-primary" />
                  ) : (
                    <Plus aria-hidden="true" size={16} />
                  )}
                  {name}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </StepLayout>
  )
}
