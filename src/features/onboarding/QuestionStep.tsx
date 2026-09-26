import { Check } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import type { Question } from '../../domain/onboarding/catalog'
import { StepLayout } from './StepLayout'

interface QuestionStepProps {
  question: Question
  index: number
  total: number
  selected: readonly string[]
  onToggle: (optionId: string) => void
  onBack: () => void
  onNext: () => void
  onSkip: () => void
}

/** Uma pergunta de "Ajuda-me a escolher" por ecrã, escolha múltipla (D47 §2). */
export function QuestionStep({
  question,
  index,
  total,
  selected,
  onToggle,
  onBack,
  onNext,
  onSkip,
}: QuestionStepProps) {
  const last = index === total - 1
  return (
    <StepLayout
      label="Ajuda-me a escolher"
      counter={`${index + 1} de ${total}`}
      title={question.title}
      description={question.hint}
      onBack={onBack}
      footer={
        <>
          <Button onClick={onNext}>{last ? 'Ver sugestões' : 'Continuar'}</Button>
          <Button variant="text" onClick={onSkip}>
            Saltar pergunta
          </Button>
        </>
      }
    >
      {question.options.map((option) => {
        const isSelected = selected.includes(option.id)
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onToggle(option.id)}
            className={`flex min-h-14 items-center gap-3 rounded-2xl px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isSelected
                ? 'border-2 border-primary bg-primary/10 font-semibold'
                : 'border border-border bg-surface font-medium'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex size-6 shrink-0 items-center justify-center rounded-md ${
                isSelected ? 'bg-primary text-on-accent' : 'border-2 border-muted'
              }`}
            >
              {isSelected ? <Check size={16} strokeWidth={3} /> : null}
            </span>
            {option.label}
          </button>
        )
      })}
    </StepLayout>
  )
}
